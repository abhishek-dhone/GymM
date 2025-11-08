// const express = require('express');
// const router = express.Router();
// const User = require('../models/User');
// const Plan = require('../models/Plan');
// const Class = require('../models/Class');
// const { protect, member } = require('../middleware/authMiddleware');

// // All routes are protected and member only
// router.use(protect, member);

// // @desc    Get member dashboard data
// // @route   GET /api/member/dashboard
// // @access  Private/Member
// router.get('/dashboard', async (req, res) => {
//   try {
//     const user = await User.findById(req.user._id)
//       .populate('assignedPlan')
//       .populate({
//         path: 'assignedClasses',
//         populate: {
//           path: 'trainer',
//           select: 'name specialization email phone'
//         }
//       })
//       .populate('assignedTrainer')
//       .populate({
//         path: 'purchasedPlans.plan',
//         select: 'name description price duration features benefits membershipType discount'
//       })
//       .populate({
//         path: 'purchasedClasses.class',
//         select: 'name description price schedule duration category',
//         populate: {
//           path: 'trainer',
//           select: 'name'
//         }
//       });

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // Log to debug
//     console.log('User found:', user.name);
//     console.log('Assigned Trainer:', user.assignedTrainer);
//     console.log('Assigned Classes:', user.assignedClasses?.length);
//     console.log('Assigned Plan:', user.assignedPlan);
//     console.log('Purchased Plans:', user.purchasedPlans?.length);

//     res.json({
//       user,
//       stats: {
//         activePlans: user.purchasedPlans ? user.purchasedPlans.filter(p => p.status === 'active').length : 0,
//         totalClasses: user.assignedClasses ? user.assignedClasses.length : 0,
//         membershipStatus: user.membershipStatus
//       }
//     });
//   } catch (error) {
//     console.error('Dashboard error:', error);
//     res.status(500).json({ message: error.message });
//   }
// });

// // @desc    Get member's purchased plans
// // @route   GET /api/member/plans
// // @access  Private/Member
// router.get('/plans', async (req, res) => {
//   try {
//     const user = await User.findById(req.user._id)
//       .populate('purchasedPlans.plan');

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     res.json(user.purchasedPlans);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // @desc    Get member's enrolled classes
// // @route   GET /api/member/classes
// // @access  Private/Member
// router.get('/classes', async (req, res) => {
//   try {
//     const user = await User.findById(req.user._id)
//       .populate({
//         path: 'assignedClasses',
//         populate: { path: 'trainer' }
//       });

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     res.json(user.assignedClasses);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // @desc    Purchase a plan
// // @route   POST /api/member/purchase-plan
// // @access  Private/Member
// router.post('/purchase-plan', async (req, res) => {
//   try {
//     const { planId } = req.body;

//     if (!planId) {
//       return res.status(400).json({ message: 'Please provide plan ID' });
//     }

//     const plan = await Plan.findById(planId);
    
//     if (!plan) {
//       return res.status(404).json({ message: 'Plan not found' });
//     }

//     if (plan.status !== 'active') {
//       return res.status(400).json({ message: 'This plan is not available' });
//     }

//     if (plan.currentMembers >= plan.maxMembers) {
//       return res.status(400).json({ message: 'This plan has reached maximum capacity' });
//     }

//     const user = await User.findById(req.user._id);

//     // Calculate expiry date
//     const expiryDate = new Date();
//     expiryDate.setMonth(expiryDate.getMonth() + plan.duration);

//     // Add to purchased plans
//     user.purchasedPlans.push({
//       plan: planId,
//       expiryDate,
//       status: 'active'
//     });

//     user.assignedPlan = planId;
//     user.membershipStatus = 'active';

//     // Increment plan's current members count
//     plan.currentMembers += 1;
//     await plan.save();

//     await user.save();

//     const updatedUser = await User.findById(user._id)
//       .populate('purchasedPlans.plan')
//       .populate('assignedPlan');

//     res.status(201).json({
//       message: 'Plan purchased successfully',
//       user: updatedUser
//     });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // @desc    Purchase/Enroll in a class
// // @route   POST /api/member/purchase-class
// // @access  Private/Member
// router.post('/purchase-class', async (req, res) => {
//   try {
//     const { classId } = req.body;

//     if (!classId) {
//       return res.status(400).json({ message: 'Please provide class ID' });
//     }

//     const gymClass = await Class.findById(classId);
    
//     if (!gymClass) {
//       return res.status(404).json({ message: 'Class not found' });
//     }

//     if (gymClass.status !== 'active') {
//       return res.status(400).json({ message: 'This class is not available' });
//     }

//     if (gymClass.enrolledMembers.length >= gymClass.capacity) {
//       return res.status(400).json({ message: 'This class is full' });
//     }

//     const user = await User.findById(req.user._id);

//     // Check if already enrolled
//     if (user.assignedClasses.includes(classId)) {
//       return res.status(400).json({ message: 'You are already enrolled in this class' });
//     }

//     // Add to user's classes
//     user.assignedClasses.push(classId);
//     user.purchasedClasses.push({ class: classId });

//     // Add user to class enrolled members
//     gymClass.enrolledMembers.push(user._id);
//     await gymClass.save();

//     await user.save();

//     const updatedUser = await User.findById(user._id)
//       .populate({
//         path: 'assignedClasses',
//         populate: { path: 'trainer' }
//       });

//     res.status(201).json({
//       message: 'Successfully enrolled in class',
//       user: updatedUser
//     });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // @desc    Get member's assigned trainer
// // @route   GET /api/member/trainer
// // @access  Private/Member
// router.get('/trainer', async (req, res) => {
//   try {
//     const user = await User.findById(req.user._id)
//       .populate('assignedTrainer');

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     if (!user.assignedTrainer) {
//       return res.status(404).json({ message: 'No trainer assigned yet' });
//     }

//     res.json(user.assignedTrainer);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// module.exports = router;

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Plan = require('../models/Plan');
const Class = require('../models/Class');
const { protect, member } = require('../middleware/authMiddleware');

// All routes are protected and member only
router.use(protect, member);

// @desc    Get member dashboard data
// @route   GET /api/member/dashboard
// @access  Private/Member
router.get('/dashboard', async (req, res) => {
  try {
    console.log('📊 Dashboard request from user:', req.user._id);
    console.log('👤 User role:', req.user.role);

    const user = await User.findById(req.user._id)
      .populate('assignedPlan')
      .populate({
        path: 'assignedClasses',
        populate: {
          path: 'trainer',
          select: 'name specialization email phone'
        }
      })
      .populate('assignedTrainer')
      .populate({
        path: 'purchasedPlans.plan',
        select: 'name description price duration features benefits membershipType discount'
      })
      .populate({
        path: 'purchasedClasses.class',
        select: 'name description price schedule duration category',
        populate: {
          path: 'trainer',
          select: 'name'
        }
      });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Debug logs
    console.log('✅ User found:', user.name);
    console.log('👨‍🏫 Assigned Trainer:', user.assignedTrainer?.name || 'None');
    console.log('📚 Assigned Classes:', user.assignedClasses?.length || 0);
    console.log('💳 Assigned Plan:', user.assignedPlan?.name || 'None');
    console.log('📋 Purchased Plans:', user.purchasedPlans?.length || 0);

    res.json({
      user,
      stats: {
        activePlans: user.purchasedPlans ? user.purchasedPlans.filter(p => p.status === 'active').length : 0,
        totalClasses: user.assignedClasses ? user.assignedClasses.length : 0,
        membershipStatus: user.membershipStatus
      }
    });
  } catch (error) {
    console.error('❌ Dashboard error:', error);
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get member's purchased plans
// @route   GET /api/member/plans
// @access  Private/Member
router.get('/plans', async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('purchasedPlans.plan');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user.purchasedPlans);
  } catch (error) {
    console.error('❌ Error fetching plans:', error);
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get member's enrolled classes
// @route   GET /api/member/classes
// @access  Private/Member
router.get('/classes', async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate({
        path: 'assignedClasses',
        populate: { path: 'trainer' }
      });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user.assignedClasses);
  } catch (error) {
    console.error('❌ Error fetching classes:', error);
    res.status(500).json({ message: error.message });
  }
});

// @desc    Purchase a plan
// @route   POST /api/member/purchase-plan
// @access  Private/Member
router.post('/purchase-plan', async (req, res) => {
  try {
    const { planId } = req.body;

    if (!planId) {
      return res.status(400).json({ message: 'Please provide plan ID' });
    }

    const plan = await Plan.findById(planId);
    
    if (!plan) {
      return res.status(404).json({ message: 'Plan not found' });
    }

    if (plan.status !== 'active') {
      return res.status(400).json({ message: 'This plan is not available' });
    }

    if (plan.currentMembers >= plan.maxMembers) {
      return res.status(400).json({ message: 'This plan has reached maximum capacity' });
    }

    const user = await User.findById(req.user._id);

    // Check if user already has an active plan
    const hasActivePlan = user.purchasedPlans.some(p => p.status === 'active');
    if (hasActivePlan) {
      return res.status(400).json({ 
        message: 'You already have an active plan. Please wait for it to expire or contact admin.' 
      });
    }

    // Calculate expiry date
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + plan.duration);

    // Add to purchased plans
    user.purchasedPlans.push({
      plan: planId,
      purchaseDate: new Date(),
      expiryDate,
      status: 'active'
    });

    user.assignedPlan = planId;
    user.membershipStatus = 'active';

    // Increment plan's current members count
    plan.currentMembers += 1;
    await plan.save();

    await user.save();

    const updatedUser = await User.findById(user._id)
      .populate('purchasedPlans.plan')
      .populate('assignedPlan');

    console.log('✅ Plan purchased:', plan.name, 'by', user.name);

    res.status(201).json({
      message: 'Plan purchased successfully',
      user: updatedUser
    });
  } catch (error) {
    console.error('❌ Error purchasing plan:', error);
    res.status(500).json({ message: error.message });
  }
});

// @desc    Purchase/Enroll in a class
// @route   POST /api/member/purchase-class
// @access  Private/Member
router.post('/purchase-class', async (req, res) => {
  try {
    const { classId } = req.body;

    if (!classId) {
      return res.status(400).json({ message: 'Please provide class ID' });
    }

    const gymClass = await Class.findById(classId);
    
    if (!gymClass) {
      return res.status(404).json({ message: 'Class not found' });
    }

    if (gymClass.status !== 'active') {
      return res.status(400).json({ message: 'This class is not available' });
    }

    if (gymClass.enrolledMembers.length >= gymClass.capacity) {
      return res.status(400).json({ message: 'This class is full' });
    }

    const user = await User.findById(req.user._id);

    // Check if already enrolled
    if (user.assignedClasses.includes(classId)) {
      return res.status(400).json({ message: 'You are already enrolled in this class' });
    }

    // Add to user's classes
    user.assignedClasses.push(classId);
    user.purchasedClasses.push({ 
      class: classId,
      purchaseDate: new Date()
    });

    // Add user to class enrolled members
    gymClass.enrolledMembers.push(user._id);
    await gymClass.save();

    await user.save();

    const updatedUser = await User.findById(user._id)
      .populate({
        path: 'assignedClasses',
        populate: { path: 'trainer' }
      });

    console.log('✅ Class enrolled:', gymClass.name, 'by', user.name);

    res.status(201).json({
      message: 'Successfully enrolled in class',
      user: updatedUser
    });
  } catch (error) {
    console.error('❌ Error enrolling in class:', error);
    res.status(500).json({ message: error.message });
  }
});

// @desc    Get member's assigned trainer
// @route   GET /api/member/trainer
// @access  Private/Member
router.get('/trainer', async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('assignedTrainer');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!user.assignedTrainer) {
      return res.status(404).json({ message: 'No trainer assigned yet' });
    }

    res.json(user.assignedTrainer);
  } catch (error) {
    console.error('❌ Error fetching trainer:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;