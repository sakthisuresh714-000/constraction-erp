const mongoose = require('mongoose');
const { Schema } = mongoose;

const schema = new Schema({
  code: { type: String, unique: true },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: [true, 'Project is required'] },
  contractor: { type: Schema.Types.ObjectId, ref: 'Party', required: [true, 'Contractor is required'] },
  billNumber: { type: String, trim: true },
  billDate: { type: Date, default: Date.now },
  workDescription: { type: String, required: [true, 'Work description is required'], trim: true },
  grossAmount: { type: Number, required: [true, 'Gross amount is required'], min: [0.01, 'Gross amount must be greater than 0'] },
  retentionPercent: { type: Number, default: 5, min: 0, max: 100 },
  retentionAmount: { type: Number, default: 0, min: 0 },
  gstPercent: { type: Number, default: 18, min: 0, max: 100 },
  gstAmount: { type: Number, default: 0, min: 0 },
  tdsPercent: { type: Number, default: 2, min: 0, max: 100 },
  tdsAmount: { type: Number, default: 0, min: 0 },
  netPayable: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['submitted', 'approved', 'paid', 'rejected'], default: 'submitted' },
  transaction: { type: Schema.Types.ObjectId, ref: 'Transaction' },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  paidAt: Date,
  notes: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

schema.pre('validate', function () {
  const gross = Number(this.grossAmount || 0);
  const ret = Math.round(gross * (Number(this.retentionPercent || 0) / 100) * 100) / 100;
  const gst = Math.round(gross * (Number(this.gstPercent || 0) / 100) * 100) / 100;
  const tds = Math.round(gross * (Number(this.tdsPercent || 0) / 100) * 100) / 100;
  this.retentionAmount = ret;
  this.gstAmount = gst;
  this.tdsAmount = tds;
  this.netPayable = Math.max(0, Math.round((gross + gst - ret - tds) * 100) / 100);
});

schema.index({ project: 1, contractor: 1, status: 1 });
module.exports = mongoose.model('ContractorBill', schema);
