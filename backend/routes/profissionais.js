const express = require('express');
const router = express.Router();
const profissionaisController = require('../controllers/profissionaisController');
const { autenticar, autorizar } = require('../middlewares/auth');

// Lista de profissionais: ADM e SECRETARIA. O PROFISSIONAL não vê a lista geral.
router.get('/', autenticar, autorizar('ADMIN', 'SECRETARIA'), profissionaisController.getAll);
router.get('/:id', autenticar, autorizar('ADMIN', 'SECRETARIA'), profissionaisController.getById);

// Cadastrar/editar/desabilitar profissional = responsabilidade do ADM.
router.post('/', autenticar, autorizar('ADMIN'), profissionaisController.create);
router.put('/:id', autenticar, autorizar('ADMIN'), profissionaisController.update);
router.delete('/:id', autenticar, autorizar('ADMIN'), profissionaisController.remove);

module.exports = router;
