const createCrudController = require('./crudFactory');
const { db } = require('../db');

const pacientesController = createCrudController('paciente', 'paciente_id');

// O getAll genérico lista TODOS os pacientes. Um PROFISSIONAL só pode ver
// "a sua lista" — ou seja, os pacientes que têm consulta com ele.
const getAllGenerico = pacientesController.getAll;
pacientesController.getAll = async (req, res) => {
  if (req.usuario && req.usuario.perfil === 'PROFISSIONAL') {
    try {
      const [rows] = await db.query(
        `SELECT DISTINCT p.*
         FROM paciente p
         JOIN consulta c ON c.paciente_id = p.paciente_id
         WHERE c.profissional_id = ?
         ORDER BY p.paciente_id DESC`,
        [req.usuario.profissional_id]
      );
      return res.json(rows);
    } catch (err) {
      console.error('Erro ao listar pacientes do profissional:', err);
      return res.status(500).json({ erro: 'Erro ao listar pacientes', detalhes: err.message });
    }
  }
  return getAllGenerico(req, res);
};

/**
 * GET /pacientes/resumo
 * Lista pacientes já com idade calculada e a data da última consulta,
 * pensado pra alimentar a tela de listagem (cards de total/ativos, busca, "última consulta").
 * Aceita query params opcionais:
 *   ?busca=nome   -> filtra por nome (LIKE)
 *   ?page=1&pageSize=7 -> paginação
 */
pacientesController.getResumo = async (req, res) => {
  try {
    const busca = (req.query.busca || '').trim();
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const pageSize = Math.max(1, parseInt(req.query.pageSize) || 7);
    const offset = (page - 1) * pageSize;

    const filtroNome = busca ? 'WHERE p.nome LIKE ?' : '';
    const paramsFiltro = busca ? [`%${busca}%`] : [];

    // PROFISSIONAL: o resumo é calculado apenas sobre os pacientes que têm
    // consulta com ele. ADMIN e SECRETARIA seguem vendo o resumo geral (abaixo).
    if (req.usuario && req.usuario.perfil === 'PROFISSIONAL') {
      const profId = req.usuario.profissional_id;
      const filtroNomeProf = busca ? 'AND p.nome LIKE ?' : '';

      const [[{ total }]] = await db.query(
        `SELECT COUNT(DISTINCT p.paciente_id) AS total
         FROM paciente p JOIN consulta c ON c.paciente_id = p.paciente_id
         WHERE c.profissional_id = ?`,
        [profId]
      );
      const [[{ ativos }]] = await db.query(
        `SELECT COUNT(DISTINCT p.paciente_id) AS ativos
         FROM paciente p JOIN consulta c ON c.paciente_id = p.paciente_id
         WHERE c.profissional_id = ? AND p.status = 'Ativo'`,
        [profId]
      );
      const [[{ totalFiltrado }]] = await db.query(
        `SELECT COUNT(DISTINCT p.paciente_id) AS totalFiltrado
         FROM paciente p JOIN consulta c ON c.paciente_id = p.paciente_id
         WHERE c.profissional_id = ? ${filtroNomeProf}`,
        busca ? [profId, `%${busca}%`] : [profId]
      );
      const [pacientes] = await db.query(
        `SELECT
           p.paciente_id, p.nome, p.data_nascimento, p.cpf, p.status,
           (SELECT MAX(c2.data_hora) FROM consulta c2
             WHERE c2.paciente_id = p.paciente_id AND c2.profissional_id = ?) AS ultima_consulta
         FROM paciente p JOIN consulta c ON c.paciente_id = p.paciente_id
         WHERE c.profissional_id = ? ${filtroNomeProf}
         GROUP BY p.paciente_id
         ORDER BY p.paciente_id DESC
         LIMIT ? OFFSET ?`,
        busca ? [profId, profId, `%${busca}%`, pageSize, offset] : [profId, profId, pageSize, offset]
      );

      return res.json({ total, ativos, totalFiltrado, page, pageSize, pacientes });
    }

    // Total geral (para os cards de estatística, sem filtro de busca)
    const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM paciente');
    const [[{ ativos }]] = await db.query(
      `SELECT COUNT(*) AS ativos FROM paciente WHERE status = 'Ativo'`
    );

    // Total filtrado (para a paginação considerar a busca)
    const [[{ totalFiltrado }]] = await db.query(
      `SELECT COUNT(*) AS totalFiltrado FROM paciente p ${filtroNome}`,
      paramsFiltro
    );

    // Lista paginada, com a data da última consulta de cada paciente via subquery
    const [pacientes] = await db.query(
      `
      SELECT
        p.paciente_id,
        p.nome,
        p.data_nascimento,
        p.cpf,
        p.status,
        (
          SELECT MAX(c.data_hora)
          FROM consulta c
          WHERE c.paciente_id = p.paciente_id
        ) AS ultima_consulta
      FROM paciente p
      ${filtroNome}
      ORDER BY p.paciente_id DESC
      LIMIT ? OFFSET ?
      `,
      [...paramsFiltro, pageSize, offset]
    );

    res.json({
      total,
      ativos,
      totalFiltrado,
      page,
      pageSize,
      pacientes
    });
  } catch (err) {
    console.error('Erro ao buscar resumo de pacientes:', err);
    res.status(500).json({ erro: 'Erro ao buscar resumo de pacientes', detalhes: err.message });
  }
};

module.exports = pacientesController;
