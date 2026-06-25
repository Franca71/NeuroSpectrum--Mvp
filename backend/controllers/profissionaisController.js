const createCrudController = require('./crudFactory');
const bcrypt = require('bcryptjs');
const { db } = require('../db');

const profissionaisController = createCrudController('profissional', 'profissional_id');

// Sobrescreve o getAll genérico para nunca devolver a senha (nem o hash).
profissionaisController.getAll = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT profissional_id, nome, data_nascimento, cpf, crm_crp, tipo, especialidade, formacao_academica, ano_conclusao, telefone, email, atende_online, email_acesso, ativo, criado_em FROM profissional ORDER BY profissional_id DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Erro ao listar profissional:', err);
    res.status(500).json({ erro: 'Erro ao listar profissional', detalhes: err.message });
  }
};

// Sobrescreve o getById genérico pelo mesmo motivo.
profissionaisController.getById = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT profissional_id, nome, data_nascimento, cpf, crm_crp, tipo, especialidade, formacao_academica, ano_conclusao, telefone, email, atende_online, email_acesso, ativo, criado_em FROM profissional WHERE profissional_id = ?',
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ erro: 'Profissional não encontrado' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error('Erro ao buscar profissional:', err);
    res.status(500).json({ erro: 'Erro ao buscar profissional', detalhes: err.message });
  }
};

// Sobrescreve o create genérico só para fazer hash da senha antes de salvar,
// já que o ADM digita a senha em texto puro no formulário de cadastro.
profissionaisController.create = async (req, res) => {
  try {
    const dados = { ...req.body };

    if (dados.senha) {
      dados.senha = await bcrypt.hash(dados.senha, 10);
    }

    const colunas = Object.keys(dados);
    const valores = Object.values(dados);

    if (colunas.length === 0) {
      return res.status(400).json({ erro: 'Nenhum dado enviado para criação' });
    }

    const placeholders = colunas.map(() => '?').join(', ');
    const sql = `INSERT INTO profissional (${colunas.join(', ')}) VALUES (${placeholders})`;

    const [resultado] = await db.query(sql, valores);
    const [novoRegistro] = await db.query(
      'SELECT * FROM profissional WHERE profissional_id = ?',
      [resultado.insertId]
    );

    // Nunca devolve a senha (nem o hash) na resposta
    const { senha, ...semSenha } = novoRegistro[0];
    res.status(201).json(semSenha);
  } catch (err) {
    console.error('Erro ao criar profissional:', err);
    res.status(500).json({ erro: 'Erro ao criar profissional', detalhes: err.message });
  }
};

// Mesma lógica no update: se vier uma nova senha, faz o hash antes de salvar.
profissionaisController.update = async (req, res) => {
  try {
    const dados = { ...req.body };

    if (dados.senha) {
      dados.senha = await bcrypt.hash(dados.senha, 10);
    }

    const colunas = Object.keys(dados);
    const valores = Object.values(dados);

    if (colunas.length === 0) {
      return res.status(400).json({ erro: 'Nenhum dado enviado para atualização' });
    }

    const setClause = colunas.map((col) => `${col} = ?`).join(', ');
    const sql = `UPDATE profissional SET ${setClause} WHERE profissional_id = ?`;

    const [resultado] = await db.query(sql, [...valores, req.params.id]);

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ erro: 'Profissional não encontrado' });
    }

    const [registroAtualizado] = await db.query(
      'SELECT * FROM profissional WHERE profissional_id = ?',
      [req.params.id]
    );
    const { senha, ...semSenha } = registroAtualizado[0];
    res.json(semSenha);
  } catch (err) {
    console.error('Erro ao atualizar profissional:', err);
    res.status(500).json({ erro: 'Erro ao atualizar profissional', detalhes: err.message });
  }
};

module.exports = profissionaisController;
