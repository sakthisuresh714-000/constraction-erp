const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('PurchaseRequest', new Schema({
  code: { type: String, unique: true },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: [true, 'Project is required'] },
  material: { type: Schema.Types.ObjectId, ref: 'Material', required: [true, 'Material is required'] },
  quantity: { type: Number, required: [true, 'Quantity is required'], min: [0.0001, 'Quantity must be greater than 0'] },
  items: [{
    material: { type: Schema.Types.ObjectId, ref: 'Material', required: true },
    quantity: { type: Number, required: true, min: 0.0001 },
    note: String,
  }],
  requiredBy: Date,
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'ordered'], default: 'pending' },
  note: String,
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
