/**
 * controllers/authController.js
 * Login simples usando a tabela "administrador".
 *
 * Como é simples (fins didáticos), o "token" é só uma string aleatória
 * guardada em memória no servidor (Map). Não é JWT, não tem expiração
 * sofisticada — é o suficiente para travar as telas que exigem login.
 *
 * Se o servidor reiniciar, todos os tokens são esquecidos (usuário
 * precisa logar de novo). Isso é esperado nesse nível de projeto.
 */

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { db } = require('../db');

// token -> { administrador_id, nome, email }
const sessions = new Map();

function gerarToken() {
  return crypto.randomBytes(24).toString('hex');
}

// Suporta tanto senha em texto puro (cadastros antigos/manuais)
// quanto senha com hash bcrypt (cadastros feitos via /auth/register ou pelo ADM).
async function senhaConfere(senhaDigitada, senhaSalva) {
  if (!senhaSalva) return false;
  const ehHashBcrypt = senhaSalva.startsWith('$2a$') || senhaSalva.startsWith('$2b$');
  return ehHashBcrypt ? bcrypt.compare(senhaDigitada, senhaSalva) : senhaDigitada === senhaSalva;
}

module.exports = {
  sessions, // exportado para o middleware de autenticação usar

  // POST /auth/login
  // Aceita login tanto de administrador quanto de profissional (cada um tem
  // sua própria tabela/coluna de senha). Tenta administrador primeiro, depois profissional.
  async login(req, res) {
    try {
      const { email, senha } = req.body;

      if (!email || !senha) {
        return res.status(400).json({ erro: 'Informe email e senha' });
      }

      // 1. Tenta como administrador
      const [admins] = await db.query(
        'SELECT * FROM administrador WHERE email = ? AND ativo = 1',
        [email]
      );

      if (admins.length > 0) {
        const administrador = admins[0];
        const senhaCorreta = await senhaConfere(senha, administrador.senha);
        if (!senhaCorreta) {
          return res.status(401).json({ erro: 'Email ou senha inválidos' });
        }

        const token = gerarToken();
        const usuario = {
          tipo: 'administrador',
          // ADMIN e SECRETARIA moram na mesma tabela; o campo perfil os separa.
          perfil: administrador.perfil || 'ADMIN',
          administrador_id: administrador.administrador_id,
          nome: administrador.nome,
          email: administrador.email
        };
        sessions.set(token, usuario);
        return res.json({ token, administrador: usuario, usuario });
      }

      // 2. Tenta como profissional (login via email_acesso)
      const [profissionais] = await db.query(
        'SELECT * FROM profissional WHERE email_acesso = ? AND ativo = 1',
        [email]
      );

      if (profissionais.length > 0) {
        const profissional = profissionais[0];
        if (!profissional.senha) {
          return res.status(401).json({ erro: 'Email ou senha inválidos' });
        }
        const senhaCorreta = await senhaConfere(senha, profissional.senha);
        if (!senhaCorreta) {
          return res.status(401).json({ erro: 'Email ou senha inválidos' });
        }

        const token = gerarToken();
        const usuario = {
          tipo: 'profissional',
          perfil: 'PROFISSIONAL',
          profissional_id: profissional.profissional_id,
          nome: profissional.nome,
          email: profissional.email_acesso
        };
        sessions.set(token, usuario);
        return res.json({ token, administrador: usuario, usuario });
      }

      return res.status(401).json({ erro: 'Email ou senha inválidos' });
    } catch (err) {
      console.error('Erro no login:', err);
      res.status(500).json({ erro: 'Erro ao realizar login', detalhes: err.message });
    }
  },

  // POST /auth/register
  // Cria um login de "usuário interno" (ADMIN ou SECRETARIA) na tabela administrador.
  // Protegido por middleware (só ADMIN chega aqui) — é assim que o ADM dá acesso a novas pessoas.
  // O primeiro ADMIN não precisa disso: ele é criado pelo seed em db.js.
  async register(req, res) {
    try {
      const { nome, cpf, email, senha, telefone, perfil } = req.body;

      if (!nome || !cpf || !email || !senha) {
        return res.status(400).json({ erro: 'nome, cpf, email e senha são obrigatórios' });
      }

      // Só aceita os dois perfis de staff; qualquer outra coisa vira ADMIN por segurança.
      const perfilFinal = perfil === 'SECRETARIA' ? 'SECRETARIA' : 'ADMIN';

      const senhaHash = await bcrypt.hash(senha, 10);

      const [resultado] = await db.query(
        'INSERT INTO administrador (nome, cpf, email, senha, telefone, perfil) VALUES (?, ?, ?, ?, ?, ?)',
        [nome, cpf, email, senhaHash, telefone || null, perfilFinal]
      );

      res.status(201).json({
        administrador_id: resultado.insertId,
        nome,
        email,
        perfil: perfilFinal
      });
    } catch (err) {
      console.error('Erro ao registrar usuário interno:', err);
      res.status(500).json({ erro: 'Erro ao registrar usuário interno', detalhes: err.message });
    }
  },

  // POST /auth/logout
  async logout(req, res) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace('Bearer ', '');
    sessions.delete(token);
    res.status(204).send();
  },

  // GET /auth/me — retorna quem está logado, baseado no token enviado
  async me(req, res) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.replace('Bearer ', '');
    const sessao = sessions.get(token);

    if (!sessao) {
      return res.status(401).json({ erro: 'Token inválido ou expirado' });
    }

    res.json(sessao);
  }
};
