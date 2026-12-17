const express = require('express');
const ctrl = require('../controllers/userController');
const v = require('../validators');
const { protect, admin } = require('../middleware/authMiddleware');

const router = express.Router();

// every route below: logged in AND admin
router.use(protect, admin);

router.get('/stats/overview', ctrl.stats);

router.route('/').get(v.listMembers, ctrl.listMembers).post(v.createMember, ctrl.createMember);

router
  .route('/:id')
  .get(v.idParam, ctrl.getMember)
  .put(v.updateMember, ctrl.updateMember)
  .delete(v.idParam, ctrl.deleteMember);

router.post('/:id/assign-plan', v.assignPlan, ctrl.assignPlan);
router.post('/:id/cancel-plan', v.idParam, ctrl.cancelPlan);
router.post('/:id/assign-class', v.assignClass, ctrl.assignClass);
router.delete('/:id/classes/:classId', v.memberClassParams, ctrl.removeClass);
router.post('/:id/assign-trainer', v.assignTrainer, ctrl.assignTrainer);
router.delete('/:id/trainer', v.idParam, ctrl.removeTrainer);

module.exports = router;
