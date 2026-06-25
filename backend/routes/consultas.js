const express = require('express');
const router = express.Router();
const consultasController = require('../controllers/consultasController');
const { autenticar, autorizar, bloquearOutroProfissional } = require('../middlewares/auth');

// PROFISSIONAL vê só as próprias consultas (filtro no controller).
router.get('/', autenticar, autorizar('ADMIN', 'SECRETARIA', 'PROFISSIONAL'), consultasController.getAll);
// Consultas por paciente exporiam atendimentos de outros profissionais -> só staff.
router.get('/paciente/:paciente_id', autenticar, autorizar('ADMIN', 'SECRETARIA'), consultasController.getByPaciente);
// Por profissional: o PROFISSIONAL só pode pedir o próprio id.
router.get('/profissional/:profissional_id', autenticar, autorizar('ADMIN', 'SECRETARIA', 'PROFISSIONAL'), bloquearOutroProfissional, consultasController.getByProfissional);
router.get('/:id', autenticar, autorizar('ADMIN', 'SECRETARIA'), consultasController.getById);

// Marcar/editar consulta = agenda = ADM e SECRETARIA. Excluir = só ADM.
router.post('/', autenticar, autorizar('ADMIN', 'SECRETARIA'), consultasController.create);
router.put('/:id', autenticar, autorizar('ADMIN', 'SECRETARIA'), consultasController.update);
router.patch('/:id/status', autenticar, autorizar('ADMIN', 'SECRETARIA'), consultasController.updateStatus);
router.delete('/:id', autenticar, autorizar('ADMIN'), consultasController.remove);

module.exports = router;
