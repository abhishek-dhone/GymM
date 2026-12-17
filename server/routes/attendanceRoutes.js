const express = require('express');
const ctrl = require('../controllers/attendanceController');
const v = require('../validators');
const { protect, admin } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, admin);

router.get('/stats/overview', ctrl.stats);
router.get('/report/date-range', v.attendanceReport, ctrl.report);
router.get('/user/:userId', v.userAttendance, ctrl.userHistory);

router.route('/').get(v.listAttendance, ctrl.listAttendance).post(v.createAttendance, ctrl.createAttendance);

router
  .route('/:id')
  .get(v.idParam, ctrl.getAttendance)
  .put(v.updateAttendance, ctrl.updateAttendance)
  .delete(v.idParam, ctrl.deleteAttendance);

module.exports = router;
