/**
 * server.js
 * Ponto de entrada do backend da clínica.
 * Sobe o Express, configura CORS, registra as rotas e roda as migrations
 * automaticamente antes de iniciar o servidor.
 */

const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { runMigrations } = require('./db');

const authRoutes = require('./routes/auth');
const pacientesRoutes = require('./routes/pacientes');
const profissionaisRoutes = require('./routes/profissionais');
const consultasRoutes = require('./routes/consultas');
const administradoresRoutes = require('./routes/administradores');
const disponibilidadeRoutes = require('./routes/disponibilidade');
const profDisponibilidadeRoutes = require('./routes/prof-disponibilidade');

const app = express();
const PORT = process.env.PORT || 3000;

// --- CORS ---
// Permite que o front (rodando em outra porta/origem) acesse a API.
// FRONTEND_ORIGIN pode ter várias origens separadas por vírgula no .env
const origensPermitidas = (process.env.FRONTEND_ORIGIN || '*')
  .split(',')
  .map((origem) => origem.trim());

app.use(
  cors({
    origin: origensPermitidas.includes('*') ? '*' : origensPermitidas,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json());

// --- Rota de saúde / teste rápido ---
app.get('/', (req, res) => {
  res.json({ mensagem: 'API da Clínica rodando com sucesso 🚀' });
});

// --- Rotas de cada entidade ---
app.use('/auth', authRoutes);
app.use('/pacientes', pacientesRoutes);
app.use('/profissionais', profissionaisRoutes);
app.use('/consultas', consultasRoutes);
app.use('/administradores', administradoresRoutes);
app.use('/disponibilidade', disponibilidadeRoutes);
app.use('/prof-disponibilidade', profDisponibilidadeRoutes);

// --- 404 para qualquer rota não mapeada ---
app.use((req, res) => {
  res.status(404).json({ erro: `Rota não encontrada: ${req.method} ${req.originalUrl}` });
});

// --- Inicialização: roda as migrations e só depois sobe o servidor ---
async function start() {
  try {
    console.log('Verificando/criando banco de dados e tabelas...\n');
    await runMigrations();

    app.listen(PORT, () => {
      console.log(`✓ Servidor rodando em http://localhost:${PORT}`);
      console.log(`✓ CORS liberado para: ${origensPermitidas.join(', ')}`);
    });
  } catch (err) {
    console.error('Erro ao iniciar o servidor:', err);
    process.exit(1);
  }
}

start();
