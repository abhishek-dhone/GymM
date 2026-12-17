const express = require('express');
const ctrl = require('../controllers/contactController');
const v = require('../validators');
const { protect, admin } = require('../middleware/authMiddleware');
const { contactLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

// PUBLIC: anyone can send a message (limited to 5 per hour per IP)
router.post('/', contactLimiter, v.createContact, ctrl.createMessage);

// ADMIN
router.get('/stats/overview', protect, admin, ctrl.stats);
router.get('/', protect, admin, v.listMessages, ctrl.listMessages);
router.put('/:id/read', protect, admin, v.idParam, ctrl.setRead);
router.delete('/:id', protect, admin, v.idParam, ctrl.deleteMessage);

module.exports = router;
