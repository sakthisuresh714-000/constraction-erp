const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  type: { type: String, enum: ['info', 'success', 'warning', 'danger'], default: 'info' },
  href: { type: String, default: '' },
  readAt: { type: Date, default: null },
  metadata: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true });
schema.index({ recipient: 1, readAt: 1, createdAt: -1 });
module.exports = mongoose.model('Notification', schema);
