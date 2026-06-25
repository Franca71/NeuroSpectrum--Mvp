const express = require('express');
const router = express.Router();
const pacientesController = require('../controllers/pacientesController');
const { autenticar, autorizar } = require('../middlewares/auth');

// Leitura: os três perfis podem listar (o PROFISSIONAL recebe só os SEUS, filtrado no controller)
router.get('/', autenticar, autorizar('ADMIN', 'SECRETARIA', 'PROFISSIONAL'), pacientesController.getAll);
router.get('/resumo', autenticar, autorizar('ADMIN', 'SECRETARIA', 'PROFISSIONAL'), pacientesController.getResumo);
router.get('/:id', autenticar, autorizar('ADMIN', 'SECRETARIA'), pacientesController.getById);

// Escrita: só ADM e SECRETARIA criam/editam; excluir é só do ADM.
router.post('/', autenticar, autorizar('ADMIN', 'SECRETARIA'), pacientesController.create);
router.put('/:id', autenticar, autorizar('ADMIN', 'SECRETARIA'), pacientesController.update);
router.delete('/:id', autenticar, autorizar('ADMIN'), pacientesController.remove);

module.exports = router;
