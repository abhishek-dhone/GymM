const express = require('express');
const ctrl = require('../controllers/authController');
const v = require('../validators');
const { protect } = require('../middleware/authMiddleware');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

// public
router.post('/register', registerLimiter, v.register, ctrl.register);
router.post('/login', loginLimiter, v.login, ctrl.login);
router.post('/refresh', ctrl.refresh); // reads the httpOnly cookie
router.post('/logout', ctrl.logout);

// logged-in
router.post('/logout-all', protect, ctrl.logoutAll);
router.get('/me', protect, ctrl.me);
router.get('/profile', protect, ctrl.getProfile);
router.put('/profile', protect, v.updateProfile, ctrl.updateProfile);
router.put('/change-password', protect, v.changePassword, ctrl.changePassword);

module.exports = router;
