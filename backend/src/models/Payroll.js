const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  code: { type: String, unique: true, required: true },
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  month: { type: Number, required: true, min: 1, max: 12 },
  year: { type: Number, required: true, min: 2000, max: 2100 },
  paidDays: { type: Number, default: 0, min: 0 },
  overtimeHours: { type: Number, default: 0, min: 0 },
  baseAmount: { type: Number, default: 0, min: 0 },
  overtimeAmount: { type: Number, default: 0, min: 0 },
  grossAmount: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  transaction: { type: Schema.Types.ObjectId, ref: 'Transaction' },
  generatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  paidAt: Date,
}, { timestamps: true });
schema.index({ employee: 1, month: 1, year: 1 }, { unique: true });
module.exports = mongoose.model('Payroll', schema);
