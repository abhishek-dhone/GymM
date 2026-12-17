const express = require('express');
const ctrl = require('../controllers/trainerController');
const v = require('../validators');
const { protect, admin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, admin);

router.get('/stats/overview', ctrl.stats);

router.route('/').get(v.listTrainers, ctrl.listTrainers).post(v.createTrainer, ctrl.createTrainer);

router
  .route('/:id')
  .get(v.idParam, ctrl.getTrainer)
  .put(v.updateTrainer, ctrl.updateTrainer)
  .delete(v.idParam, ctrl.deleteTrainer);

router.post('/:id/assign-member', v.trainerAssignMember, ctrl.assignMember);
router.delete('/:id/remove-member/:memberId', v.trainerRemoveMember, ctrl.removeMember);
router.post('/:id/assign-class', v.trainerAssignClass, ctrl.assignClass);

module.exports = router;
