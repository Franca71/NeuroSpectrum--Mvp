/**
 * controllers/crudFactory.js
 * Gera um CRUD genérico (getAll, getById, create, update, remove)
 * para tabelas simples, sem relacionamentos especiais.
 */

const { db } = require('../db');

function createCrudController(table, primaryKey) {
  return {
    // GET /recurso
    async getAll(req, res) {
      try {
        const [rows] = await db.query(`SELECT * FROM ${table} ORDER BY ${primaryKey} DESC`);
        res.json(rows);
      } catch (err) {
        console.error(`Erro ao listar ${table}:`, err);
        res.status(500).json({ erro: `Erro ao listar ${table}`, detalhes: err.message });
      }
    },

    // GET /recurso/:id
    async getById(req, res) {
      try {
        const [rows] = await db.query(
          `SELECT * FROM ${table} WHERE ${primaryKey} = ?`,
          [req.params.id]
        );
        if (rows.length === 0) {
          return res.status(404).json({ erro: `Registro não encontrado em ${table}` });
        }
        res.json(rows[0]);
      } catch (err) {
        console.error(`Erro ao buscar ${table}:`, err);
        res.status(500).json({ erro: `Erro ao buscar ${table}`, detalhes: err.message });
      }
    },

    // POST /recurso
    async create(req, res) {
      try {
        const dados = req.body;
        const colunas = Object.keys(dados);
        const valores = Object.values(dados);

        if (colunas.length === 0) {
          return res.status(400).json({ erro: 'Nenhum dado enviado para criação' });
        }

        const placeholders = colunas.map(() => '?').join(', ');
        const sql = `INSERT INTO ${table} (${colunas.join(', ')}) VALUES (${placeholders})`;

        const [resultado] = await db.query(sql, valores);
        const [novoRegistro] = await db.query(
          `SELECT * FROM ${table} WHERE ${primaryKey} = ?`,
          [resultado.insertId]
        );

        res.status(201).json(novoRegistro[0]);
      } catch (err) {
        console.error(`Erro ao criar registro em ${table}:`, err);
        res.status(500).json({ erro: `Erro ao criar registro em ${table}`, detalhes: err.message });
      }
    },

    // PUT /recurso/:id
    async update(req, res) {
      try {
        const dados = req.body;
        const colunas = Object.keys(dados);
        const valores = Object.values(dados);

        if (colunas.length === 0) {
          return res.status(400).json({ erro: 'Nenhum dado enviado para atualização' });
        }

        const setClause = colunas.map((col) => `${col} = ?`).join(', ');
        const sql = `UPDATE ${table} SET ${setClause} WHERE ${primaryKey} = ?`;

        const [resultado] = await db.query(sql, [...valores, req.params.id]);

        if (resultado.affectedRows === 0) {
          return res.status(404).json({ erro: `Registro não encontrado em ${table}` });
        }

        const [registroAtualizado] = await db.query(
          `SELECT * FROM ${table} WHERE ${primaryKey} = ?`,
          [req.params.id]
        );
        res.json(registroAtualizado[0]);
      } catch (err) {
        console.error(`Erro ao atualizar ${table}:`, err);
        res.status(500).json({ erro: `Erro ao atualizar ${table}`, detalhes: err.message });
      }
    },

    // DELETE /recurso/:id
    async remove(req, res) {
      try {
        const [resultado] = await db.query(
          `DELETE FROM ${table} WHERE ${primaryKey} = ?`,
          [req.params.id]
        );
        if (resultado.affectedRows === 0) {
          return res.status(404).json({ erro: `Registro não encontrado em ${table}` });
        }
        res.status(204).send();
      } catch (err) {
        console.error(`Erro ao excluir ${table}:`, err);
        res.status(500).json({ erro: `Erro ao excluir ${table}`, detalhes: err.message });
      }
    }
  };
}

module.exports = createCrudController;
