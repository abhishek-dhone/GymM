const mongoose = require('mongoose');
const { toDateKey } = require('../utils/helpers');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const attendanceSchema = new mongoose.Schema(
  {
    // BUG FIX: trainers live in the Trainer collection, members in User.
    // refPath tells Mongoose which collection to populate from, per document.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Please provide the member or trainer'],
      refPath: 'userModel'
    },
    userModel: { type: String, enum: ['User', 'Trainer'] }, // set automatically below
    userType: { type: String, enum: ['member', 'trainer'], required: [true, 'userType is required'] },
    date: { type: Date, required: true, default: Date.now },
    // 'YYYY-MM-DD' in the gym's timezone. Lets the DATABASE enforce
    // "one record per person per day" (see the unique index below).
    dateKey: { type: String, index: true },
    checkInTime: {
      type: String,
      required: [true, 'Please provide check-in time'],
      match: [TIME_REGEX, 'Check-in time must be in HH:MM format']
    },
    checkOutTime: { type: String, match: [TIME_REGEX, 'Check-out time must be in HH:MM format'] },
    status: { type: String, enum: ['present', 'absent', 'late'], default: 'present' },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'Class' },
    notes: { type: String, trim: true }
  },
  { timestamps: true }
);

attendanceSchema.pre('validate', function (next) {
  this.userModel = this.userType === 'trainer' ? 'Trainer' : 'User';
  if (!this.dateKey) this.dateKey = toDateKey(this.date);
  next();
});

// The old index used the exact timestamp, so two records on the same day with
// different times were NOT considered duplicates. dateKey fixes that.
attendanceSchema.index({ user: 1, userType: 1, dateKey: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
