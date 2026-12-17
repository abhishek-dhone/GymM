const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false // never returned by queries unless asked with .select('+password')
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      default: 'member'
    },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'other'] },
    membershipStatus: {
      type: String,
      enum: ['active', 'inactive', 'expired'],
      default: 'inactive'
    },
    joinDate: { type: Date, default: Date.now },
    assignedPlan: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },
    assignedClasses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Class' }],
    assignedTrainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer' },
    purchasedPlans: [
      {
        plan: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },
        purchaseDate: { type: Date, default: Date.now },
        expiryDate: Date,
        // price at the moment of purchase, so later price edits don't change history
        pricePaid: { type: Number, min: 0, default: 0 },
        status: {
          type: String,
          enum: ['active', 'expired', 'cancelled'],
          default: 'active'
        }
      }
    ],
    purchasedClasses: [
      {
        class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class' },
        purchaseDate: { type: Date, default: Date.now },
        pricePaid: { type: Number, min: 0, default: 0 }
      }
    ]
  },
  { timestamps: true }
);

userSchema.index({ role: 1, membershipStatus: 1 });
userSchema.index({ 'purchasedPlans.status': 1, 'purchasedPlans.expiryDate': 1 });

// Hash the password whenever it is new or changed.
// (normal function, not arrow, because we need `this` = the document)
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// SECURITY FIX: `select: false` only protects QUERIES. A document you just
// created/saved still carries the password hash and res.json(user) would leak it.
// This transform runs every time a user is converted to JSON, so the hash can
// never leave the server, no matter which route returns the document.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);
