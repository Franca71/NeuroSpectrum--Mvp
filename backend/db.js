/**
 * db.js
 * Conexão com o MySQL (pool) + migrations automáticas
 * (cria o banco e as tabelas ao iniciar, se não existirem)
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = process.env.DB_PORT || 3306;
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'clinica_db';

// Pool de conexões: reaproveita conexões em vez de abrir uma nova a cada query
const db = mysql.createPool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true // retorna DATE/DATETIME como string em vez de objeto Date (mais fácil pro front)
});

// Ordem importa: tabelas com FOREIGN KEY precisam ser criadas depois das tabelas que referenciam
const TABLES = [
  {
    name: 'administrador',
    sql: `
      CREATE TABLE IF NOT EXISTS administrador (
        administrador_id INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(100) NOT NULL,
        cpf VARCHAR(14) NOT NULL UNIQUE,
        email VARCHAR(100) NOT NULL UNIQUE,
        senha VARCHAR(255) NOT NULL,
        telefone VARCHAR(20),
        perfil ENUM('ADMIN', 'SECRETARIA') NOT NULL DEFAULT 'ADMIN',
        ativo TINYINT DEFAULT 1,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `
  },
  {
    name: 'profissional',
    sql: `
      CREATE TABLE IF NOT EXISTS profissional (
        profissional_id INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(100) NOT NULL,
        data_nascimento DATE,
        cpf VARCHAR(14) NOT NULL UNIQUE,
        crm_crp VARCHAR(30) NOT NULL UNIQUE,
        tipo VARCHAR(50) NOT NULL,
        especialidade VARCHAR(100),
        formacao_academica VARCHAR(150),
        ano_conclusao INT,
        telefone VARCHAR(20),
        email VARCHAR(100),
        atende_online TINYINT NOT NULL DEFAULT 0,
        email_acesso VARCHAR(100) UNIQUE,
        senha VARCHAR(255),
        ativo TINYINT DEFAULT 1,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `
  },
  {
    name: 'paciente',
    sql: `
      CREATE TABLE IF NOT EXISTS paciente (
        paciente_id INT AUTO_INCREMENT PRIMARY KEY,
        nome VARCHAR(100) NOT NULL,
        data_nascimento DATE NOT NULL,
        cpf VARCHAR(14) NOT NULL UNIQUE,
        telefone VARCHAR(20),
        email VARCHAR(100),
        endereco VARCHAR(200),
        convenio VARCHAR(100),
        num_convenio VARCHAR(50),
        status ENUM('Ativo', 'Inativo') NOT NULL DEFAULT 'Ativo',
        data_cadastro DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `
  },
  {
    name: 'disponibilidade',
    sql: `
      CREATE TABLE IF NOT EXISTS disponibilidade (
        disponibilidade_id INT AUTO_INCREMENT PRIMARY KEY,
        dia_semana VARCHAR(50) NOT NULL,
        periodo VARCHAR(50) NOT NULL,
        hora_inicio TIME NOT NULL,
        hora_fim TIME NOT NULL,
        ativo TINYINT NOT NULL DEFAULT 1,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `
  },
  {
    name: 'prof_disponibilidade',
    sql: `
      CREATE TABLE IF NOT EXISTS prof_disponibilidade (
        prof_disponibilidade_id INT AUTO_INCREMENT PRIMARY KEY,
        profissional_id INT NOT NULL,
        disponibilidade_id INT NOT NULL,
        FOREIGN KEY (profissional_id) REFERENCES profissional (profissional_id),
        FOREIGN KEY (disponibilidade_id) REFERENCES disponibilidade (disponibilidade_id)
      )
    `
  },
  {
    name: 'consulta',
    sql: `
      CREATE TABLE IF NOT EXISTS consulta (
        consulta_id INT AUTO_INCREMENT PRIMARY KEY,
        paciente_id INT,
        profissional_id INT,
        administrador_id INT,
        data_hora DATETIME,
        duracao_min INT,
        status ENUM('Agendada', 'Cancelada', 'Realizada', 'Concluido', 'Em Andamento'),
        modalidade VARCHAR(50),
        comparecimento VARCHAR(20) DEFAULT 'Pendente',
        observacoes TEXT,
        criado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (paciente_id) REFERENCES paciente (paciente_id),
        FOREIGN KEY (profissional_id) REFERENCES profissional (profissional_id),
        FOREIGN KEY (administrador_id) REFERENCES administrador (administrador_id)
      )
    `
  }
];

async function runMigrations() {
  // 1. Tenta criar o banco se ele não existir (funciona no XAMPP/MySQL local,
  // onde o usuário "root" tem permissão de CREATE DATABASE).
  // Em hospedagens gratuitas remotas (ex: FreeDB, Hostinger, etc.) o banco já
  // vem criado e essa permissão normalmente NÃO é concedida — nesse caso o
  // erro é só avisado no log, sem derrubar o servidor, e seguimos direto
  // para o passo 2 usando o banco que a hospedagem já forneceu.
  try {
    const rootConnection = await mysql.createConnection({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD
    });
    await rootConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await rootConnection.end();
  } catch (err) {
    console.warn(
      `Aviso: não foi possível criar/verificar o banco automaticamente (${err.message}). ` +
        `Isso é esperado em hospedagens compartilhadas onde o banco já vem criado. Continuando...`
    );
  }

  // 2. Conecta já no database certo para criar as tabelas
  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME
  });

  for (const table of TABLES) {
    await connection.query(table.sql);
    console.log(`✓ Tabela "${table.name}" verificada/criada.`);
  }

  // Ajustes em tabelas que já existiam antes desta coluna ser criada
  // (CREATE TABLE IF NOT EXISTS não altera tabelas já existentes)
  await adicionarColunaSeNaoExistir(connection, 'paciente', 'status', `
    ALTER TABLE paciente ADD COLUMN status ENUM('Ativo', 'Inativo') NOT NULL DEFAULT 'Ativo'
  `);
  await adicionarColunaSeNaoExistir(connection, 'profissional', 'data_nascimento', `
    ALTER TABLE profissional ADD COLUMN data_nascimento DATE
  `);
  await adicionarColunaSeNaoExistir(connection, 'profissional', 'formacao_academica', `
    ALTER TABLE profissional ADD COLUMN formacao_academica VARCHAR(150)
  `);
  await adicionarColunaSeNaoExistir(connection, 'profissional', 'ano_conclusao', `
    ALTER TABLE profissional ADD COLUMN ano_conclusao INT
  `);
  await adicionarColunaSeNaoExistir(connection, 'profissional', 'atende_online', `
    ALTER TABLE profissional ADD COLUMN atende_online TINYINT NOT NULL DEFAULT 0
  `);
  await adicionarColunaSeNaoExistir(connection, 'profissional', 'email_acesso', `
    ALTER TABLE profissional ADD COLUMN email_acesso VARCHAR(100) UNIQUE
  `);
  await adicionarColunaSeNaoExistir(connection, 'profissional', 'senha', `
    ALTER TABLE profissional ADD COLUMN senha VARCHAR(255)
  `);
  // Perfil de acesso do usuário interno (separa ADMIN de SECRETARIA na mesma tabela)
  await adicionarColunaSeNaoExistir(connection, 'administrador', 'perfil', `
    ALTER TABLE administrador ADD COLUMN perfil ENUM('ADMIN', 'SECRETARIA') NOT NULL DEFAULT 'ADMIN'
  `);

  await connection.end();
  console.log('✓ Migrations concluídas com sucesso.\n');

  await seedAdminPadrao();
}

// Verifica se uma coluna já existe numa tabela antes de tentar criá-la.
// Isso permite rodar o servidor várias vezes sem dar erro de "coluna duplicada".
async function adicionarColunaSeNaoExistir(connection, tabela, coluna, alterSql) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS total FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
    [tabela, coluna]
  );
  if (rows[0].total > 0) return; // coluna já existe, não faz nada

  await connection.query(alterSql);
  console.log(`✓ Coluna "${coluna}" adicionada à tabela "${tabela}".`);
}

// Cria um administrador padrão se a tabela estiver vazia, só para
// você conseguir logar na primeira vez sem precisar inserir nada na mão.
async function seedAdminPadrao() {
  const bcrypt = require('bcryptjs');

  const [rows] = await db.query('SELECT COUNT(*) AS total FROM administrador');
  if (rows[0].total > 0) return;

  const senhaHash = await bcrypt.hash('admin123', 10);

  await db.query(
    `INSERT INTO administrador (nome, cpf, email, senha, telefone) VALUES (?, ?, ?, ?, ?)`,
    ['Administrador Padrão', '000.000.000-00', 'admin@clinica.com', senhaHash, '(00) 00000-0000']
  );

  console.log('✓ Administrador padrão criado para login de teste:');
  console.log('   email: admin@clinica.com');
  console.log('   senha: admin123\n');
}

module.exports = { db, runMigrations };
