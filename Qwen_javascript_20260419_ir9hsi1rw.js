const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const jwt = require('jsonwebtoken'); // Para autenticação
const bcrypt = require('bcrypt'); // Para hash de senhas

const app = express();
const port = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'seu_segredo_jwt_muito_seguro_aqui'; // Use variável de ambiente!

// Configuração do banco
const dbConfig = {
    user: 'seu_usuario_db',
    host: 'localhost',
    database: 'seu_banco_almoxarifado_v2',
    password: 'sua_senha_db',
    port: 5432,
};
const db = require('pg-promise')(dbConfig);

app.use(cors());
app.use(express.json());

// Middleware de Autenticação Básico
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ error: 'Acesso negado. Token ausente.' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Token inválido.' });
        }
        req.user = user; // Anexa os dados do usuário decodificados ao req
        next();
    });
};

// --- Endpoints Públicos ---
// Login
app.post('/api/auth/login', async (req, res) => {
    const { email, senha } = req.body;

    // Buscar usuário
    const userQuery = 'SELECT * FROM usuarios WHERE email = $1 AND ativo = TRUE';
    const userResult = await db.oneOrNone(userQuery, [email]);

    if (!userResult) {
        return res.status(401).json({ error: 'Credenciais inválidas.' });
    }

    // Comparar senha
    const isPasswordValid = await bcrypt.compare(senha, userResult.senha_hash);
    if (!isPasswordValid) {
        return res.status(401).json({ error: 'Credenciais inválidas.' });
    }

    // Gerar token JWT
    const token = jwt.sign(
        { id: userResult.id, uuid: userResult.uuid, nivel_acesso: userResult.nivel_acesso },
        JWT_SECRET,
        { expiresIn: '12h' } // Token expira em 12 horas
    );

    res.json({ token, usuario: { id: userResult.id, nome: userResult.nome_completo, nivel_acesso: userResult.nivel_acesso } });
});

// --- Endpoints Protegidos ---
// Listar itens com filtros e paginação (Melhorado)
app.get('/api/itens', authenticateToken, async (req, res) => {
    const { page = 1, limit = 20, search, categoria, local, low_stock } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE i.ativo = TRUE'; // Considera apenas itens ativos
    const params = [];
    let paramIndex = 1;

    if (search) {
        whereClause += ` AND (i.nome ILIKE $${paramIndex} OR i.codigo_interno ILIKE $${paramIndex} OR i.codigo_barras ILIKE $${paramIndex})`;
        params.push(`%${search}%`);
        paramIndex++;
    }
    if (categoria) {
        whereClause += ` AND i.id_categoria = $${paramIndex}`;
        params.push(categoria);
        paramIndex++;
    }
    if (local) {
        whereClause += ` AND i.id_local = $${paramIndex}`;
        params.push(local);
        paramIndex++;
    }
    if (low_stock === 'true') {
        whereClause += ` AND i.quantidade_atual <= i.estoque_minimo`;
    }

    try {
        const query = `
            SELECT i.*, c.nome AS categoria_nome, u.sigla AS unidade_sigla, l.nome AS local_nome
            FROM itens i
            LEFT JOIN categorias c ON i.id_categoria = c.id
            LEFT JOIN unidades_medida u ON i.id_unidade_medida = u.id
            LEFT JOIN locais l ON i.id_local = l.id
            ${whereClause}
            ORDER BY i.nome ASC
            LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
        `;
        params.push(parseInt(limit), parseInt(offset));
        const items = await db.any(query, params);

        // Total para paginação
        const countQuery = `SELECT COUNT(*) FROM itens i ${whereClause.replace('ORDER BY i.nome ASC LIMIT $' + paramIndex + ' OFFSET $' + (paramIndex+1), '')}`;
        const totalItems = await db.one(countQuery, params.slice(0, -2), a => +a.count); // Remove limit e offset dos params de contagem

        res.json({ items, pagination: { page: parseInt(page), limit: parseInt(limit), total: totalItems, pages: Math.ceil(totalItems / limit) } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Erro ao buscar itens.' });
    }
});

// Obter um item com histórico de movimentações
app.get('/api/itens/:uuid', authenticateToken, async (req, res) => {
    const itemUuid = req.params.uuid;
    try {
        // Obter detalhes do item
        const itemQuery = `
            SELECT i.*, c.nome AS categoria_nome, u.sigla AS unidade_sigla, l.nome AS local_nome
            FROM itens i
            LEFT JOIN categorias c ON i.id_categoria = c.id
            LEFT JOIN unidades_medida u ON i.id_unidade_medida = u.id
            LEFT JOIN locais l ON i.id_local = l.id
            WHERE i.uuid = $1
        `;
        const item = await db.oneOrNone(itemQuery, [itemUuid]);
        if (!item) {
            return res.status(404).json({ error: 'Item não encontrado.' });
        }

        // Obter movimentações recentes
        const movQuery = `
            SELECT m.*, usr.nome_completo AS responsavel_nome
            FROM movimentacoes m
            JOIN usuarios usr ON m.id_usuario_responsavel = usr.id
            WHERE m.id_item = $1
            ORDER BY m.data_movimentacao DESC
            LIMIT 50 -- Limitar histórico
        `;
        // Aqui, id_item deve ser o ID numérico, não o UUID
        // Primeiro, obtenha o ID numérico com base no UUID
        const itemId = await db.oneOrNone('SELECT id FROM itens WHERE uuid = $1', [itemUuid]);
        if (!itemId) return res.status(404).json({ error: 'Item não encontrado.' });

        const movimentacoes = await db.any(movQuery, [itemId.id]);

        res.json({ item, movimentacoes });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Erro ao buscar item.' });
    }
});

// Registrar Movimentação (Entrada/Saída)
app.post('/api/movimentacoes', authenticateToken, async (req, res) => {
    const { id_item, id_lote, tipo, quantidade, id_local_destino, documento_referencia, motivo } = req.body;
    const userId = req.user.id; // ID do usuário autenticado

    if (!['entrada', 'saida', 'transferencia', 'ajuste_positivo', 'ajuste_negativo'].includes(tipo)) {
        return res.status(400).json({ error: "Tipo de movimentação inválido." });
    }
    if (typeof quantidade !== 'number' || quantidade <= 0) {
        return res.status(400).json({ error: "Quantidade inválida." });
    }

    // Obter saldo anterior (simplificado - uma transação real faria tudo de uma vez)
    // Lógica de validação e atualização deve ser feita dentro de uma transação SQL
    try {
        await db.tx(async t => {
            // 1. Obter o saldo atual (baseado na última movimentação ou tabela de estoque)
            // (Implementação real: Consulta complexa ou tabela de estoque atualizada em tempo real)
            // Por simplicidade, simularemos a leitura de um estoque fictício.
            // A lógica correta deve ser implementada com triggers ou dentro da transação.
            let saldo_anterior = 0; // Deve vir do banco
            // Suponha que consultamos e encontramos o saldo_anterior
            // saldo_anterior = await t.oneOrNone(...);

            let saldo_novo;
            if (tipo === 'entrada' || tipo === 'ajuste_positivo' || tipo === 'transferencia') { // Assume transferência para cá
                saldo_novo = saldo_anterior + quantidade;
            } else { // saida ou ajuste_negativo
                if (saldo_anterior - quantidade < 0) {
                     throw new Error('Quantidade insuficiente para saída.');
                }
                saldo_novo = saldo_anterior - quantidade;
            }

            // 2. Inserir movimentação
            const insertMovQuery = `
                INSERT INTO movimentacoes (id_item, id_lote, tipo, quantidade, saldo_anterior, saldo_novo, id_usuario_responsavel, id_local_destino, documento_referencia, motivo)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            `;
            await t.none(insertMovQuery, [id_item, id_lote, tipo, quantidade, saldo_anterior, saldo_novo, userId, id_local_destino, documento_referencia, motivo]);

            // 3. Atualizar estoque (opcional, se houver uma tabela de estoque agregado)
            // UPDATE estoque_atual SET quantidade = $1 WHERE id_item = $2 AND id_lote = $3
            // await t.none(updateEstoqueQuery, [saldo_novo, id_item, id_lote]);
        }); // Fim da transação

        res.json({ status: 'movimentacao_registrada', msg: 'Movimentação registrada com sucesso.' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: `Erro ao registrar movimentação: ${err.message}` });
    }
});

// Listar Locais Hierárquicos
app.get('/api/locais/hierarquia', authenticateToken, async (req, res) => {
    try {
        // Consulta recursiva (CTE) para obter locais aninhados
        const query = `
            WITH RECURSIVE local_hierarquia AS (
              SELECT id, uuid, nome, descricao, codigo_local, id_local_pai, 0 AS nivel
              FROM locais
              WHERE id_local_pai IS NULL AND ativo = TRUE

              UNION ALL

              SELECT l.id, l.uuid, l.nome, l.descricao, l.codigo_local, l.id_local_pai, lh.nivel + 1
              FROM locais l
              INNER JOIN local_hierarquia lh ON l.id_local_pai = lh.id
              WHERE l.ativo = TRUE
            )
            SELECT * FROM local_hierarquia
            ORDER BY nivel, nome;
        `;
        const locais = await db.any(query);
        res.json(locais);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Erro ao buscar hierarquia de locais.' });
    }
});

// Outros endpoints importantes...
// - CRUD para Categorias, Fornecedores, Unidades de Medida, Lotes
// - Endpoints para Inventário
// - Endpoints para Relatórios (com filtros e geração de PDF/Excel)
// - Endpoints para Gerenciamento de Usuários e Perfis

app.listen(port, () => {
    console.log(`Servidor backend v2 rodando em http://localhost:${port}`);
});