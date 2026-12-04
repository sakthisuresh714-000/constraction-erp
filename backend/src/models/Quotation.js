const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('Quotation', new Schema({
  purchaseRequest: { type: Schema.Types.ObjectId, ref: 'PurchaseRequest', required: [true, 'Purchase request is required'] },
  vendor: { type: Schema.Types.ObjectId, ref: 'Party', required: [true, 'Vendor is required'] },
  rate: { type: Number, required: [true, 'Rate is required'], min: 0 },
  totalAmount: { type: Number, default: 0 },
  deliveryDays: Number,
  validTill: Date,
  status: { type: String, enum: ['received', 'selected', 'rejected'], default: 'received' },
  note: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
