const mongoose = require('mongoose');
const { Schema } = mongoose;
// Finance ledger: income (client payments) and expense (vendor, salary, petty cash ...)
const schema = new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  type: { type: String, enum: ['income', 'expense'], required: [true, 'Type is required'] },
  category: { type: String, default: 'Other' },
  amount: { type: Number, required: [true, 'Amount is required'], min: [0.01, 'Amount must be greater than 0'] },
  paidAmount: { type: Number, default: 0, min: 0 },
  party: { type: Schema.Types.ObjectId, ref: 'Party' },
  date: { type: Date, default: Date.now },
  paymentStatus: { type: String, enum: ['paid', 'partial', 'pending'], default: 'paid' },
  paymentMode: { type: String, enum: ['cash', 'upi', 'neft', 'rtgs', 'cheque', 'bank_transfer', ''], default: '' },
  paymentDate: Date,
  payments: [{
    amount: { type: Number, required: true, min: 0.01 },
    mode: { type: String, enum: ['cash', 'upi', 'neft', 'rtgs', 'cheque', 'bank_transfer'], default: 'bank_transfer' },
    date: { type: Date, default: Date.now },
    reference: String,
    note: String,
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  }],
  reference: String,
  sourceType: { type: String, enum: ['purchase_order', 'payroll', 'contractor_bill'], default: null },
  sourceId: { type: Schema.Types.ObjectId, default: null },
  description: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ project: 1, type: 1, date: -1 });
schema.index({ paymentStatus: 1, date: 1 });
module.exports = mongoose.model('Transaction', schema);
