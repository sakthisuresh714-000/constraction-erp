const mongoose = require('mongoose');
const { Schema } = mongoose;
// Finance ledger: income (client payments) and expense (vendor, salary, petty cash ...)
module.exports = mongoose.model('Transaction', new Schema({
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  type: { type: String, enum: ['income', 'expense'], required: [true, 'Type is required'] },
  category: { type: String, default: 'Other' },
  amount: { type: Number, required: [true, 'Amount is required'], min: [0.01, 'Amount must be greater than 0'] },
  party: { type: Schema.Types.ObjectId, ref: 'Party' },
  date: { type: Date, default: Date.now },
  paymentStatus: { type: String, enum: ['paid', 'pending'], default: 'paid' },
  reference: String,
  sourceType: { type: String, enum: ['purchase_order', 'payroll'], default: null },
  sourceId: { type: Schema.Types.ObjectId, default: null },
  description: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
