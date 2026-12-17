const express = require('express');
const ctrl = require('../controllers/classController');
const v = require('../validators');
const { protect, optionalAuth, admin } = require('../middleware/authMiddleware');

const router = express.Router();

// PUBLIC (admins who send a token get the fuller view)
router.get('/', optionalAuth, v.listClasses, ctrl.listClasses);

// ADMIN
router.get('/stats/overview', protect, admin, ctrl.stats);

router.get('/:id', optionalAuth, v.idParam, ctrl.getClass);

router.get('/:id/members', protect, admin, v.idParam, ctrl.classMembers);
router.post('/', protect, admin, v.createClass, ctrl.createClass);
router.put('/:id', protect, admin, v.updateClass, ctrl.updateClass);
router.delete('/:id', protect, admin, v.idParam, ctrl.deleteClass);
router.post('/:id/enroll', protect, admin, v.classEnroll, ctrl.enrollMember);
router.delete('/:id/unenroll/:memberId', protect, admin, v.classUnenroll, ctrl.unenrollMember);

module.exports = router;
