/**
 * middlewares/auth.js
 * Camada de AUTORIZAÇÃO que roda ANTES dos controllers.
 *
 *   Routes  ->  [autenticar]  ->  [autorizar(...)]  ->  Controller  ->  Model
 *
 * - autenticar: exige um token válido e coloca o usuário logado em req.usuario.
 * - autorizar(...perfis): libera a rota só para os perfis informados (senão 403).
 * - bloquearOutroProfissional: impede que um PROFISSIONAL veja dados de OUTRO
 *   profissional trocando o :profissional_id na URL.
 *
 * O token sai do mesmo Map em memória que o authController usa (sessions),
 * então não precisamos de JWT nem de nova consulta ao banco a cada request.
 */

const { sessions } = require('../controllers/authController');

// Confere se há login válido e anexa req.usuario = { tipo, perfil, ...id, nome, email }
function autenticar(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace('Bearer ', '').trim();

  const usuario = token ? sessions.get(token) : null;
  if (!usuario) {
    return res.status(401).json({ erro: 'Não autenticado. Faça login novamente.' });
  }

  req.usuario = usuario;
  next();
}

// Uso: autorizar('ADMIN', 'SECRETARIA') -> só esses perfis passam.
function autorizar(...perfisPermitidos) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ erro: 'Não autenticado.' });
    }
    if (!perfisPermitidos.includes(req.usuario.perfil)) {
      return res.status(403).json({
        erro: 'Acesso negado para o seu perfil.',
        seuPerfil: req.usuario.perfil,
        perfisPermitidos
      });
    }
    next();
  };
}

// Para rotas com :profissional_id — um PROFISSIONAL só acessa o próprio id.
// ADMIN e SECRETARIA passam livremente.
function bloquearOutroProfissional(req, res, next) {
  if (req.usuario && req.usuario.perfil === 'PROFISSIONAL') {
    const idDaUrl = String(req.params.profissional_id);
    const idDoDono = String(req.usuario.profissional_id);
    if (idDaUrl !== idDoDono) {
      return res.status(403).json({ erro: 'Você só pode acessar os seus próprios dados.' });
    }
  }
  next();
}

module.exports = { autenticar, autorizar, bloquearOutroProfissional };
