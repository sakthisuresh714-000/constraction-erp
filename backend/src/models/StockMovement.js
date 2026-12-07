const mongoose = require('mongoose');
const { Schema } = mongoose;
// Immutable inventory ledger: every inward / outward is a row here
const schema = new Schema({
  material: { type: Schema.Types.ObjectId, ref: 'Material', required: true },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  type: { type: String, enum: ['IN', 'OUT'], required: true },
  quantity: { type: Number, required: true, min: [0.0001, 'Quantity must be greater than 0'] },
  reference: String,
  note: String,
  date: { type: Date, default: Date.now },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ project: 1, material: 1, date: -1 });
module.exports = mongoose.model('StockMovement', schema);
