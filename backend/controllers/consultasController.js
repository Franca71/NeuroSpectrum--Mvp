/**
 * controllers/consultasController.js
 * Consulta envolve 3 relacionamentos (paciente, profissional, administrador).
 * O JOIN evita que o front precise fazer 3 chamadas extras só pra mostrar nomes na tela.
 */

const { db } = require('../db');

const SELECT_COM_JOIN = `
  SELECT
    c.consulta_id,
    c.paciente_id,
    c.profissional_id,
    c.administrador_id,
    c.data_hora,
    c.duracao_min,
    c.status,
    c.modalidade,
    c.comparecimento,
    c.observacoes,
    c.criado_em,
    pac.nome AS paciente_nome,
    pac.data_nascimento AS paciente_data_nascimento,
    prof.nome AS profissional_nome,
    prof.tipo AS profissional_tipo,
    adm.nome AS administrador_nome
  FROM consulta c
  LEFT JOIN paciente pac ON pac.paciente_id = c.paciente_id
  LEFT JOIN profissional prof ON prof.profissional_id = c.profissional_id
  LEFT JOIN administrador adm ON adm.administrador_id = c.administrador_id
`;

// Campos aceitos no INSERT/UPDATE, na ordem em que serão usados
const CAMPOS = [
  'paciente_id',
  'profissional_id',
  'administrador_id',
  'data_hora',
  'duracao_min',
  'status',
  'modalidade',
  'comparecimento',
  'observacoes'
];

function extrairCampos(body) {
  const dados = {};
  for (const campo of CAMPOS) {
    if (body[campo] !== undefined) {
      dados[campo] = body[campo];
    }
  }
  return dados;
}

module.exports = {
  // GET /consultas
  async getAll(req, res) {
    try {
      // PROFISSIONAL enxerga apenas as próprias consultas (regra "só as minhas").
      // ADMIN e SECRETARIA enxergam todas.
      let filtro = '';
      const params = [];
      if (req.usuario && req.usuario.perfil === 'PROFISSIONAL') {
        filtro = 'WHERE c.profissional_id = ?';
        params.push(req.usuario.profissional_id);
      }

      const [rows] = await db.query(
        `${SELECT_COM_JOIN} ${filtro} ORDER BY c.data_hora DESC`,
        params
      );
      res.json(rows);
    } catch (err) {
      console.error('Erro ao listar consultas:', err);
      res.status(500).json({ erro: 'Erro ao listar consultas', detalhes: err.message });
    }
  },

  // GET /consultas/:id
  async getById(req, res) {
    try {
      const [rows] = await db.query(
        `${SELECT_COM_JOIN} WHERE c.consulta_id = ?`,
        [req.params.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ erro: 'Consulta não encontrada' });
      }
      res.json(rows[0]);
    } catch (err) {
      console.error('Erro ao buscar consulta:', err);
      res.status(500).json({ erro: 'Erro ao buscar consulta', detalhes: err.message });
    }
  },

  // GET /consultas/paciente/:paciente_id
  async getByPaciente(req, res) {
    try {
      const [rows] = await db.query(
        `${SELECT_COM_JOIN} WHERE c.paciente_id = ? ORDER BY c.data_hora DESC`,
        [req.params.paciente_id]
      );
      res.json(rows);
    } catch (err) {
      console.error('Erro ao buscar consultas do paciente:', err);
      res.status(500).json({ erro: 'Erro ao buscar consultas do paciente', detalhes: err.message });
    }
  },

  // GET /consultas/profissional/:profissional_id
  async getByProfissional(req, res) {
    try {
      const [rows] = await db.query(
        `${SELECT_COM_JOIN} WHERE c.profissional_id = ? ORDER BY c.data_hora DESC`,
        [req.params.profissional_id]
      );
      res.json(rows);
    } catch (err) {
      console.error('Erro ao buscar consultas do profissional:', err);
      res.status(500).json({ erro: 'Erro ao buscar consultas do profissional', detalhes: err.message });
    }
  },

  // POST /consultas
  async create(req, res) {
    try {
      const dados = extrairCampos(req.body);
      const colunas = Object.keys(dados);
      const valores = Object.values(dados);

      if (colunas.length === 0) {
        return res.status(400).json({ erro: 'Nenhum dado válido enviado para criação da consulta' });
      }

      const placeholders = colunas.map(() => '?').join(', ');
      const sql = `INSERT INTO consulta (${colunas.join(', ')}) VALUES (${placeholders})`;

      const [resultado] = await db.query(sql, valores);
      const [novaConsulta] = await db.query(
        `${SELECT_COM_JOIN} WHERE c.consulta_id = ?`,
        [resultado.insertId]
      );

      res.status(201).json(novaConsulta[0]);
    } catch (err) {
      console.error('Erro ao criar consulta:', err);
      res.status(500).json({ erro: 'Erro ao criar consulta', detalhes: err.message });
    }
  },

  // PUT /consultas/:id
  async update(req, res) {
    try {
      const dados = extrairCampos(req.body);
      const colunas = Object.keys(dados);
      const valores = Object.values(dados);

      if (colunas.length === 0) {
        return res.status(400).json({ erro: 'Nenhum dado válido enviado para atualização' });
      }

      const setClause = colunas.map((col) => `${col} = ?`).join(', ');
      const sql = `UPDATE consulta SET ${setClause} WHERE consulta_id = ?`;

      const [resultado] = await db.query(sql, [...valores, req.params.id]);

      if (resultado.affectedRows === 0) {
        return res.status(404).json({ erro: 'Consulta não encontrada' });
      }

      const [consultaAtualizada] = await db.query(
        `${SELECT_COM_JOIN} WHERE c.consulta_id = ?`,
        [req.params.id]
      );
      res.json(consultaAtualizada[0]);
    } catch (err) {
      console.error('Erro ao atualizar consulta:', err);
      res.status(500).json({ erro: 'Erro ao atualizar consulta', detalhes: err.message });
    }
  },

  // PATCH /consultas/:id/status — atalho prático pra mudar só o status (ex: marcar como "Realizada")
  async updateStatus(req, res) {
    try {
      const { status } = req.body;
      const statusValidos = ['Agendada', 'Cancelada', 'Realizada', 'Concluido', 'Em Andamento'];

      if (!status || !statusValidos.includes(status)) {
        return res.status(400).json({
          erro: `Status inválido. Use um dos seguintes: ${statusValidos.join(', ')}`
        });
      }

      const [resultado] = await db.query(
        `UPDATE consulta SET status = ? WHERE consulta_id = ?`,
        [status, req.params.id]
      );

      if (resultado.affectedRows === 0) {
        return res.status(404).json({ erro: 'Consulta não encontrada' });
      }

      const [consultaAtualizada] = await db.query(
        `${SELECT_COM_JOIN} WHERE c.consulta_id = ?`,
        [req.params.id]
      );
      res.json(consultaAtualizada[0]);
    } catch (err) {
      console.error('Erro ao atualizar status da consulta:', err);
      res.status(500).json({ erro: 'Erro ao atualizar status da consulta', detalhes: err.message });
    }
  },

  // DELETE /consultas/:id
  async remove(req, res) {
    try {
      const [resultado] = await db.query(
        `DELETE FROM consulta WHERE consulta_id = ?`,
        [req.params.id]
      );
      if (resultado.affectedRows === 0) {
        return res.status(404).json({ erro: 'Consulta não encontrada' });
      }
      res.status(204).send();
    } catch (err) {
      console.error('Erro ao excluir consulta:', err);
      res.status(500).json({ erro: 'Erro ao excluir consulta', detalhes: err.message });
    }
  }
};
