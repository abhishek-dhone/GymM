const express = require('express');
const ctrl = require('../controllers/planController');
const v = require('../validators');
const { protect, admin } = require('../middleware/authMiddleware');

const router = express.Router();

// PUBLIC
router.get('/', ctrl.listPlans);

// ADMIN (declared before '/:id' so "admin" and "stats" are never read as an id)
router.get('/admin/all', protect, admin, ctrl.listAllPlans);
router.get('/stats/overview', protect, admin, ctrl.stats);

router.get('/:id', v.idParam, ctrl.getPlan);

router.post('/', protect, admin, v.createPlan, ctrl.createPlan);
router.put('/:id', protect, admin, v.updatePlan, ctrl.updatePlan);
router.delete('/:id', protect, admin, v.idParam, ctrl.deletePlan);
router.post('/:id/add-class', protect, admin, v.planAddClass, ctrl.addClass);
router.delete('/:id/remove-class/:classId', protect, admin, v.planRemoveClass, ctrl.removeClass);
// removed: POST /:id/increment-members. Only a real purchase may change currentMembers.

module.exports = router;
