const express = require('express');
const router = express.Router();
const profDisponibilidadeController = require('../controllers/profDisponibilidadeController');
const { autenticar, autorizar, bloquearOutroProfissional } = require('../middlewares/auth');

// Lista geral dos vínculos: staff.
router.get('/', autenticar, autorizar('ADMIN', 'SECRETARIA'), profDisponibilidadeController.getAll);
// Horários livres e "minha disponibilidade": o PROFISSIONAL só pede o próprio id.
router.get('/profissional/:profissional_id/horarios-livres', autenticar, autorizar('ADMIN', 'SECRETARIA', 'PROFISSIONAL'), bloquearOutroProfissional, profDisponibilidadeController.getHorariosLivres);
router.get('/profissional/:profissional_id', autenticar, autorizar('ADMIN', 'SECRETARIA', 'PROFISSIONAL'), bloquearOutroProfissional, profDisponibilidadeController.getByProfissional);
router.get('/:id', autenticar, autorizar('ADMIN', 'SECRETARIA'), profDisponibilidadeController.getById);

// Definir disponibilidade (avulsa ou em lote) e alterá-la: só ADM.
router.post('/lote', autenticar, autorizar('ADMIN'), profDisponibilidadeController.createLote);
router.post('/', autenticar, autorizar('ADMIN'), profDisponibilidadeController.create);
router.put('/:id', autenticar, autorizar('ADMIN'), profDisponibilidadeController.update);
router.delete('/:id', autenticar, autorizar('ADMIN'), profDisponibilidadeController.remove);

module.exports = router;
