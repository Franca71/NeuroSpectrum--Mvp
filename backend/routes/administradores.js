const express = require('express');
const router = express.Router();
const administradorController = require('../controllers/administradorController');
const { autenticar, autorizar } = require('../middlewares/auth');

// Tudo que mexe em usuários internos (inclui criar SECRETARIA) é exclusivo do ADM.
// Obs: para CRIAR um login de staff com senha em hash, use POST /auth/register.
router.get('/', autenticar, autorizar('ADMIN'), administradorController.getAll);
router.get('/:id', autenticar, autorizar('ADMIN'), administradorController.getById);
router.post('/', autenticar, autorizar('ADMIN'), administradorController.create);
router.put('/:id', autenticar, autorizar('ADMIN'), administradorController.update);
router.delete('/:id', autenticar, autorizar('ADMIN'), administradorController.remove);

module.exports = router;
