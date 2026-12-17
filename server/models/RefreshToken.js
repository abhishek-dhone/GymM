const mongoose = require('mongoose');

// We never store the raw refresh token, only its SHA-256 hash.
// If the database leaks, the attacker still can't use the tokens.
const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    userAgent: { type: String },
    ip: { type: String }
  },
  { timestamps: true }
);

// MongoDB deletes the document automatically once expiresAt has passed (TTL index)
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);
