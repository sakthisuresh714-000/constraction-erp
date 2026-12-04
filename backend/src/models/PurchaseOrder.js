const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  code: { type: String, unique: true },
  purchaseRequest: { type: Schema.Types.ObjectId, ref: 'PurchaseRequest' },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: [true, 'Project is required'] },
  vendor: { type: Schema.Types.ObjectId, ref: 'Party', required: [true, 'Vendor is required'] },
  material: { type: Schema.Types.ObjectId, ref: 'Material', required: [true, 'Material is required'] },
  quantity: { type: Number, required: [true, 'Quantity is required'], min: [0.0001, 'Quantity must be greater than 0'] },
  rate: { type: Number, required: [true, 'Rate is required'], min: 0 },
  amount: { type: Number, default: 0 },
  receivedQty: { type: Number, default: 0 },
  expectedDate: Date,
  status: { type: String, enum: ['draft', 'approved', 'partially_received', 'received', 'cancelled'], default: 'draft' },
  note: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.pre('validate', function () { this.amount = (this.quantity || 0) * (this.rate || 0); });
module.exports = mongoose.model('PurchaseOrder', schema);
