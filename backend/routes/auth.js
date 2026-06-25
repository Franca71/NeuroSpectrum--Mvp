const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { autenticar, autorizar } = require('../middlewares/auth');

router.post('/login', authController.login);
// Só o ADM cria novos logins de staff (ADMIN/SECRETARIA). 1º admin vem do seed.
router.post('/register', autenticar, autorizar('ADMIN'), authController.register);
router.post('/logout', authController.logout);
router.get('/me', autenticar, authController.me);

module.exports = router;
