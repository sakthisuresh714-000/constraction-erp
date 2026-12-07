const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: 'User' },
  action: { type: String, enum: ['create', 'update', 'delete'], required: true },
  module: { type: String, required: true, index: true },
  recordId: { type: String, required: true },
  recordLabel: String,
  changes: { type: Schema.Types.Mixed, default: {} },
  ip: String,
}, { timestamps: true });
schema.index({ createdAt: -1 });
schema.index({ recordId: 1 });
module.exports = mongoose.model('AuditLog', schema);
