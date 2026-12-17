const mongoose = require('mongoose');

const planSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Please provide plan name'], trim: true, unique: true },
    description: { type: String, required: [true, 'Please provide plan description'], trim: true },
    duration: { type: Number, required: [true, 'Please provide duration in months'], min: 1 },
    price: { type: Number, required: [true, 'Please provide plan price'], min: 0 },
    features: [{ type: String, trim: true }],
    classesIncluded: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Class' }],
    membershipType: {
      type: String,
      enum: ['basic', 'standard', 'premium', 'vip'],
      default: 'basic'
    },
    discount: { type: Number, min: 0, max: 100, default: 0 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    benefits: [{ type: String, trim: true }],
    restrictions: [{ type: String, trim: true }],
    maxMembers: { type: Number, min: 1, default: 100 },
    // Only changed by the server (purchase / expiry), never by request bodies
    currentMembers: { type: Number, default: 0, min: 0 }
  },
  {
    timestamps: true,
    // include virtuals (discountedPrice) in API responses
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    id: false
  }
);

planSchema.virtual('discountedPrice').get(function () {
  if (this.price === undefined) return undefined; // partial select: nothing to compute
  if (this.discount > 0) {
    return Math.round((this.price - (this.price * this.discount) / 100) * 100) / 100;
  }
  return this.price;
});

planSchema.index({ status: 1, price: 1 });

module.exports = mongoose.model('Plan', planSchema);
