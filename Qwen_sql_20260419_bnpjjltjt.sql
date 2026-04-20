-- Tabela de Usuários (Autenticação e RBAC)
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT gen_random_uuid(), -- Identificador universal
    nome_completo VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    senha_hash VARCHAR(255) NOT NULL, -- SEMPRE HASHEADA
    nivel_acesso VARCHAR(20) DEFAULT 'operador' CHECK (nivel_acesso IN ('operador', 'supervisor', 'gerente', 'admin')),
    ativo BOOLEAN DEFAULT TRUE,
    data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de Categorias (Hierárquica)
CREATE TABLE categorias (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT gen_random_uuid(),
    nome VARCHAR(255) NOT NULL,
    descricao TEXT,
    id_categoria_pai INT REFERENCES categorias(id), -- Para subcategorias
    codigo_categoria VARCHAR(100) UNIQUE -- Código interno
);

-- Tabela de Fornecedores
CREATE TABLE fornecedores (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT gen_random_uuid(),
    nome_fantasia VARCHAR(255) NOT NULL,
    razao_social VARCHAR(255),
    cnpj VARCHAR(18) UNIQUE, -- Validação de CNPJ pode ser feita no backend
    endereco TEXT,
    telefone VARCHAR(20),
    email VARCHAR(255),
    contato_principal VARCHAR(255),
    ativo BOOLEAN DEFAULT TRUE,
    data_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de Unidades de Medida
CREATE TABLE unidades_medida (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(50) NOT NULL, -- Ex: "Unidade", "Caixa", "Litro", "Kg"
    sigla VARCHAR(10) UNIQUE NOT NULL -- Ex: "UN", "CX", "L", "KG"
);

-- Tabela de Locais (Armazém, Rua, Prateleira, Caixa)
CREATE TABLE locais (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT gen_random_uuid(),
    nome VARCHAR(255) NOT NULL, -- Ex: "Rua A", "Prateleira 01", "Caixa 101"
    descricao TEXT,
    codigo_local VARCHAR(100) UNIQUE, -- Código único para identificação
    id_local_pai INT REFERENCES locais(id), -- Para hierarquia de locais
    capacidade_maxima INT DEFAULT NULL, -- Capacidade em unidades
    ativo BOOLEAN DEFAULT TRUE
);

-- Tabela de Itens (Produtos)
CREATE TABLE itens (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT gen_random_uuid(),
    nome VARCHAR(255) NOT NULL,
    descricao TEXT,
    id_categoria INT REFERENCES categorias(id),
    id_unidade_medida INT REFERENCES unidades_medida(id), -- Ex: "KG", "UN"
    id_fornecedor_padrao INT REFERENCES fornecedores(id),
    preco_unitario_medio DECIMAL(10, 2) DEFAULT 0.00, -- Calculado automaticamente
    estoque_minimo INTEGER DEFAULT 0,
    estoque_maximo INTEGER DEFAULT NULL, -- Opcional
    codigo_barras VARCHAR(100) UNIQUE, -- Pode ser opcional
    codigo_interno VARCHAR(100) UNIQUE, -- Código do cliente
    data_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_atualizacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de Lotes (para rastreabilidade e validade)
CREATE TABLE lotes (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT gen_random_uuid(),
    id_item INT NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
    numero_lote VARCHAR(255) NOT NULL, -- Ex: "LOTE_001_2023"
    quantidade_inicial INTEGER NOT NULL,
    quantidade_atual INTEGER NOT NULL DEFAULT 0,
    data_fabricacao DATE,
    data_validade DATE,
    observacoes TEXT,
    data_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de Movimentações (Entrada, Saída, Transferência, Ajuste)
CREATE TABLE movimentacoes (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT gen_random_uuid(),
    id_item INT NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
    id_lote INT REFERENCES lotes(id), -- Referência opcional ao lote movimentado
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('entrada', 'saida', 'transferencia', 'ajuste_positivo', 'ajuste_negativo')),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    saldo_anterior INTEGER NOT NULL,
    saldo_novo INTEGER NOT NULL,
    id_usuario_responsavel INT NOT NULL REFERENCES usuarios(id),
    id_local_origem INT REFERENCES locais(id), -- Para transferências
    id_local_destino INT REFERENCES locais(id), -- Para entradas/transferências/saídas
    documento_referencia VARCHAR(255), -- Ex: NF-e, Ordem de Produção
    motivo TEXT, -- Descrição do motivo da movimentação
    data_movimentacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de Histórico de Preços (Opcional, para análise de custos)
CREATE TABLE historico_precos (
    id SERIAL PRIMARY KEY,
    id_item INT NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
    preco_antigo DECIMAL(10, 2),
    preco_novo DECIMAL(10, 2),
    id_usuario_responsavel INT NOT NULL REFERENCES usuarios(id),
    data_alteracao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger para atualizar 'data_atualizacao' em 'itens'
CREATE OR REPLACE FUNCTION atualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.data_atualizacao = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_atualizar_itens BEFORE UPDATE ON itens
    FOR EACH ROW EXECUTE PROCEDURE atualizar_timestamp();

-- Trigger para impedir saldo inconsistente em movimentações
-- (Exemplo simplificado, regras mais complexas podem ser aplicadas)
CREATE OR REPLACE FUNCTION validar_movimentacao_saida()
RETURNS TRIGGER AS $$
DECLARE
    estoque_atual INT;
BEGIN
    IF NEW.tipo = 'saida' THEN
        -- Obtém o estoque atual baseado na última movimentação
        -- (Lógica real exigiria uma view ou função mais complexa ou trigger AFTER)
        -- Exemplo simplificado: verifica o estoque *antes* da transação
        SELECT COALESCE(SUM(
            CASE WHEN tipo IN ('entrada', 'ajuste_positivo', 'transferencia') THEN quantidade
                 WHEN tipo IN ('saida', 'ajuste_negativo') THEN -quantidade
                 ELSE 0 END), 0)
        INTO estoque_atual
        FROM movimentacoes
        WHERE id_item = NEW.id_item AND id_lote = NEW.id_lote;

        IF estoque_atual - NEW.quantidade < 0 THEN
            RAISE EXCEPTION 'Quantidade insuficiente para saída do lote % do item %', NEW.id_lote, NEW.id_item;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- CREATE TRIGGER trigger_validar_saida BEFORE INSERT OR UPDATE ON movimentacoes
--     FOR EACH ROW EXECUTE PROCEDURE validar_movimentacao_saida();
