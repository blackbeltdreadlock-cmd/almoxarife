const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { sequelize, Usuario, Item, Movimentacao, Lote, Local } = require('./models'); // Importa modelos Sequelize
const { authenticateToken, authorizeRole } = require('./middleware/auth'); // Middleware personalizado
const itemRoutes = require('./routes/itemRoutes'); // Rotas modularizadas
const authRoutes = require('./routes/authRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares de Segurança e Utilitários
app.use(helmet()); // Define cabeçalhos de segurança
app.use(cors()); // Habilita CORS
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100 // limite de 100 requisições por janela
});
app.use(limiter); // Limita requisições por IP
app.use(express.json()); // Parseia JSON no body

// Conectar ao banco de dados
sequelize.sync(/* { force: true } */ ) // Use { force: true } com CUIDADO! Apaga dados existentes!
  .then(() => console.log('Conectado ao banco de dados PostgreSQL via Sequelize'))
  .catch(err => console.error('Erro ao conectar ao banco de dados:', err));

// Rotas
app.use('/api/auth', authRoutes);
app.use('/api/itens', authenticateToken, itemRoutes); // Rotas protegidas
// Outras rotas (movimentacoes, relatorios, usuarios, etc.)

// Middleware de tratamento de erros global
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Algo deu errado!' });
});

app.listen(PORT, () => {
  console.log(`Servidor backend v3 rodando em http://localhost:${PORT}`);
});