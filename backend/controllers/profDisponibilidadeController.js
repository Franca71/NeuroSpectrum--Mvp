/**
 * controllers/profDisponibilidadeController.js
 * Tabela de relacionamento N:N entre profissional e disponibilidade.
 * Usa JOIN no GET para já trazer nome do profissional e os dados do horário,
 * em vez de só os IDs cruus -- facilita exibir no front sem precisar de outra chamada.
 */

const { db } = require('../db');

const SELECT_COM_JOIN = `
  SELECT
    pd.prof_disponibilidade_id,
    pd.profissional_id,
    pd.disponibilidade_id,
    p.nome AS profissional_nome,
    p.tipo AS profissional_tipo,
    d.dia_semana,
    d.periodo,
    d.hora_inicio,
    d.hora_fim,
    d.ativo AS disponibilidade_ativo
  FROM prof_disponibilidade pd
  JOIN profissional p ON p.profissional_id = pd.profissional_id
  JOIN disponibilidade d ON d.disponibilidade_id = pd.disponibilidade_id
`;

module.exports = {
  // GET /prof-disponibilidade
  async getAll(req, res) {
    try {
      const [rows] = await db.query(`${SELECT_COM_JOIN} ORDER BY pd.prof_disponibilidade_id DESC`);
      res.json(rows);
    } catch (err) {
      console.error('Erro ao listar prof_disponibilidade:', err);
      res.status(500).json({ erro: 'Erro ao listar prof_disponibilidade', detalhes: err.message });
    }
  },

  // GET /prof-disponibilidade/:id
  async getById(req, res) {
    try {
      const [rows] = await db.query(
        `${SELECT_COM_JOIN} WHERE pd.prof_disponibilidade_id = ?`,
        [req.params.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ erro: 'Registro não encontrado' });
      }
      res.json(rows[0]);
    } catch (err) {
      console.error('Erro ao buscar prof_disponibilidade:', err);
      res.status(500).json({ erro: 'Erro ao buscar prof_disponibilidade', detalhes: err.message });
    }
  },

  // GET /prof-disponibilidade/profissional/:profissional_id
  // Rota extra útil: listar horários de um profissional específico
  async getByProfissional(req, res) {
    try {
      const [rows] = await db.query(
        `${SELECT_COM_JOIN} WHERE pd.profissional_id = ? ORDER BY d.dia_semana, d.hora_inicio`,
        [req.params.profissional_id]
      );
      res.json(rows);
    } catch (err) {
      console.error('Erro ao buscar disponibilidades do profissional:', err);
      res.status(500).json({ erro: 'Erro ao buscar disponibilidades do profissional', detalhes: err.message });
    }
  },

  // POST /prof-disponibilidade
  async create(req, res) {
    try {
      const { profissional_id, disponibilidade_id } = req.body;

      if (!profissional_id || !disponibilidade_id) {
        return res.status(400).json({ erro: 'profissional_id e disponibilidade_id são obrigatórios' });
      }

      const [resultado] = await db.query(
        `INSERT INTO prof_disponibilidade (profissional_id, disponibilidade_id) VALUES (?, ?)`,
        [profissional_id, disponibilidade_id]
      );

      const [novoRegistro] = await db.query(
        `${SELECT_COM_JOIN} WHERE pd.prof_disponibilidade_id = ?`,
        [resultado.insertId]
      );

      res.status(201).json(novoRegistro[0]);
    } catch (err) {
      console.error('Erro ao criar prof_disponibilidade:', err);
      res.status(500).json({ erro: 'Erro ao criar prof_disponibilidade', detalhes: err.message });
    }
  },

  // PUT /prof-disponibilidade/:id
  async update(req, res) {
    try {
      const { profissional_id, disponibilidade_id } = req.body;

      if (!profissional_id || !disponibilidade_id) {
        return res.status(400).json({ erro: 'profissional_id e disponibilidade_id são obrigatórios' });
      }

      const [resultado] = await db.query(
        `UPDATE prof_disponibilidade SET profissional_id = ?, disponibilidade_id = ? WHERE prof_disponibilidade_id = ?`,
        [profissional_id, disponibilidade_id, req.params.id]
      );

      if (resultado.affectedRows === 0) {
        return res.status(404).json({ erro: 'Registro não encontrado' });
      }

      const [registroAtualizado] = await db.query(
        `${SELECT_COM_JOIN} WHERE pd.prof_disponibilidade_id = ?`,
        [req.params.id]
      );
      res.json(registroAtualizado[0]);
    } catch (err) {
      console.error('Erro ao atualizar prof_disponibilidade:', err);
      res.status(500).json({ erro: 'Erro ao atualizar prof_disponibilidade', detalhes: err.message });
    }
  },

  // DELETE /prof-disponibilidade/:id
  async remove(req, res) {
    try {
      const [resultado] = await db.query(
        `DELETE FROM prof_disponibilidade WHERE prof_disponibilidade_id = ?`,
        [req.params.id]
      );
      if (resultado.affectedRows === 0) {
        return res.status(404).json({ erro: 'Registro não encontrado' });
      }
      res.status(204).send();
    } catch (err) {
      console.error('Erro ao excluir prof_disponibilidade:', err);
      res.status(500).json({ erro: 'Erro ao excluir prof_disponibilidade', detalhes: err.message });
    }
  },

  // POST /prof-disponibilidade/lote
  // Recebe vários blocos de uma vez (ex: o ADM marcou Seg/Qua/Sex com horário 08:00-11:00 numa tela
  // de cadastro) e cria todos os registros de disponibilidade + o vínculo com o profissional,
  // numa transação: se algo falhar no meio, nada é salvo (evita ficar com vínculos pela metade).
  //
  // Body esperado:
  // {
  //   "profissional_id": 1,
  //   "atende_online": true,
  //   "blocos": [
  //     { "dias_semana": ["Segunda", "Quarta", "Sexta"], "hora_inicio": "08:00", "hora_fim": "11:00" },
  //     { "dias_semana": ["Segunda", "Quarta", "Sexta"], "hora_inicio": "13:00", "hora_fim": "18:00" }
  //   ]
  // }
  async createLote(req, res) {
    const { profissional_id, blocos } = req.body;

    if (!profissional_id) {
      return res.status(400).json({ erro: 'profissional_id é obrigatório' });
    }
    if (!Array.isArray(blocos) || blocos.length === 0) {
      return res.status(400).json({ erro: 'Informe ao menos um bloco de disponibilidade' });
    }

    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const criados = [];
      for (const bloco of blocos) {
        const { dias_semana, hora_inicio, hora_fim, periodo } = bloco;
        if (!Array.isArray(dias_semana) || dias_semana.length === 0 || !hora_inicio || !hora_fim) {
          throw new Error('Cada bloco precisa de dias_semana (lista), hora_inicio e hora_fim');
        }

        for (const dia of dias_semana) {
          const [resultadoDisp] = await connection.query(
            `INSERT INTO disponibilidade (dia_semana, periodo, hora_inicio, hora_fim) VALUES (?, ?, ?, ?)`,
            [dia, periodo || 'Atendimento', hora_inicio, hora_fim]
          );
          const disponibilidade_id = resultadoDisp.insertId;

          await connection.query(
            `INSERT INTO prof_disponibilidade (profissional_id, disponibilidade_id) VALUES (?, ?)`,
            [profissional_id, disponibilidade_id]
          );

          criados.push({ disponibilidade_id, dia_semana: dia, hora_inicio, hora_fim });
        }
      }

      await connection.commit();
      res.status(201).json({ criados });
    } catch (err) {
      await connection.rollback();
      console.error('Erro ao criar disponibilidade em lote:', err);
      res.status(500).json({ erro: 'Erro ao criar disponibilidade em lote', detalhes: err.message });
    } finally {
      connection.release();
    }
  },

  // GET /prof-disponibilidade/profissional/:profissional_id/horarios-livres?data=YYYY-MM-DD
  // Calcula os horários de 30 min realmente livres de um profissional num dia específico:
  // 1. Descobre o dia da semana da data recebida
  // 2. Busca os blocos de disponibilidade do profissional naquele dia da semana
  // 3. Gera os horários de 30 em 30 min dentro desses blocos
  // 4. Remove os horários que já têm consulta marcada (status diferente de Cancelada)
  async getHorariosLivres(req, res) {
    try {
      const { profissional_id } = req.params;
      const { data } = req.query;

      if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        return res.status(400).json({ erro: 'Informe a data no formato YYYY-MM-DD em ?data=' });
      }

      const DIAS_SEMANA_PT = [
        'Domingo',
        'Segunda',
        'Terça',
        'Quarta',
        'Quinta',
        'Sexta',
        'Sábado'
      ];
      // new Date('YYYY-MM-DD') é interpretado como UTC; usamos isso só para
      // descobrir o dia da semana, então não há problema de fuso aqui.
      const diaSemana = DIAS_SEMANA_PT[new Date(`${data}T00:00:00Z`).getUTCDay()];

      // 1. Blocos de disponibilidade do profissional nesse dia da semana
      const [blocos] = await db.query(
        `
        SELECT d.hora_inicio, d.hora_fim
        FROM prof_disponibilidade pd
        JOIN disponibilidade d ON d.disponibilidade_id = pd.disponibilidade_id
        WHERE pd.profissional_id = ? AND d.dia_semana = ? AND d.ativo = 1
        `,
        [profissional_id, diaSemana]
      );

      // 2. Consultas já marcadas com esse profissional, nessa data, que ocupam horário
      const [consultasMarcadas] = await db.query(
        `
        SELECT TIME(data_hora) AS hora, duracao_min
        FROM consulta
        WHERE profissional_id = ? AND DATE(data_hora) = ? AND status != 'Cancelada'
        `,
        [profissional_id, data]
      );

      // Gera os horários de 30 em 30 min dentro de cada bloco
      const horarios = [];
      for (const bloco of blocos) {
        let cursor = horaParaMinutos(bloco.hora_inicio);
        const fim = horaParaMinutos(bloco.hora_fim);
        while (cursor + 30 <= fim) {
          horarios.push(cursor);
          cursor += 30;
        }
      }

      // Marca como ocupado qualquer horário que colida com uma consulta já marcada
      const ocupados = new Set();
      for (const c of consultasMarcadas) {
        const inicio = horaParaMinutos(c.hora);
        const duracao = c.duracao_min || 30;
        for (let m = inicio; m < inicio + duracao; m += 30) {
          ocupados.add(m);
        }
      }

      const resultado = [...new Set(horarios)]
        .sort((a, b) => a - b)
        .map((minutos) => ({
          horario: minutosParaHora(minutos),
          disponivel: !ocupados.has(minutos)
        }));

      res.json({ data, dia_semana: diaSemana, horarios: resultado });
    } catch (err) {
      console.error('Erro ao calcular horários livres:', err);
      res.status(500).json({ erro: 'Erro ao calcular horários livres', detalhes: err.message });
    }
  }
};

function horaParaMinutos(hora) {
  // aceita "HH:MM" ou "HH:MM:SS"
  const [h, m] = String(hora).split(':').map(Number);
  return h * 60 + m;
}

function minutosParaHora(minutos) {
  const h = Math.floor(minutos / 60)
    .toString()
    .padStart(2, '0');
  const m = (minutos % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}
