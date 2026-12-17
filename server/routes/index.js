// Every API route lives under /api/v1 (see app.js).
// Versioning lets us ship breaking changes later as /api/v2 without breaking old clients.
const express = require('express');

const router = express.Router();

router.use('/auth', require('./authRoutes'));
router.use('/users', require('./userRoutes'));
router.use('/trainers', require('./trainerRoutes'));
router.use('/classes', require('./classRoutes'));
router.use('/plans', require('./planRoutes'));
router.use('/attendance', require('./attendanceRoutes'));
router.use('/member', require('./memberRoutes'));
router.use('/contact', require('./contactRoutes'));

module.exports = router;
