const express = require('express');
const router = express.Router();
const disponibilidadeController = require('../controllers/disponibilidadeController');
const { autenticar, autorizar } = require('../middlewares/auth');

// Visualizar disponibilidade: ADM e SECRETARIA. Criar/editar/excluir: só ADM.
router.get('/', autenticar, autorizar('ADMIN', 'SECRETARIA'), disponibilidadeController.getAll);
router.get('/:id', autenticar, autorizar('ADMIN', 'SECRETARIA'), disponibilidadeController.getById);
router.post('/', autenticar, autorizar('ADMIN'), disponibilidadeController.create);
router.put('/:id', autenticar, autorizar('ADMIN'), disponibilidadeController.update);
router.delete('/:id', autenticar, autorizar('ADMIN'), disponibilidadeController.remove);

module.exports = router;
