const express = require('express');
const ctrl = require('../controllers/memberController');
const v = require('../validators');
const { protect, member } = require('../middleware/authMiddleware');

const router = express.Router();

// logged in AND role = member (admins are no longer let in "for testing")
router.use(protect, member);

router.get('/dashboard', ctrl.dashboard);
router.get('/plans', ctrl.myPlans);
router.get('/classes', ctrl.myClasses);
router.get('/trainer', ctrl.myTrainer);

router.post('/purchase-plan', v.purchasePlan, ctrl.purchasePlan);
router.post('/purchase-class', v.purchaseClass, ctrl.purchaseClass);
router.delete('/classes/:classId', v.cancelClass, ctrl.cancelClass);

module.exports = router;
