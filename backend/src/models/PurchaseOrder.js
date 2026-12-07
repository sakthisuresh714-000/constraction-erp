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
  gstPercent: { type: Number, default: 0, min: 0, max: 100 },
  discountPercent: { type: Number, default: 0, min: 0, max: 100 },
  freightCharges: { type: Number, default: 0, min: 0 },
  otherCharges: { type: Number, default: 0, min: 0 },
  subtotal: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  gstAmount: { type: Number, default: 0 },
  amount: { type: Number, default: 0 },
  items: [{
    material: { type: Schema.Types.ObjectId, ref: 'Material', required: true },
    quantity: { type: Number, required: true, min: 0.0001 },
    receivedQty: { type: Number, default: 0, min: 0 },
    rate: { type: Number, required: true, min: 0 },
    gstPercent: { type: Number, default: 0, min: 0, max: 100 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    amount: { type: Number, default: 0 },
  }],
  grns: [{
    grnNumber: String,
    receivedDate: { type: Date, default: Date.now },
    quantity: Number,
    remarks: String,
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  }],
  receivedQty: { type: Number, default: 0 },
  expectedDate: Date,
  status: { type: String, enum: ['draft', 'approved', 'partially_received', 'received', 'cancelled'], default: 'draft' },
  note: String,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.pre('validate', function () {
  if (Array.isArray(this.items) && this.items.length > 0) {
    let sub = 0;
    let disc = 0;
    let gst = 0;
    this.items.forEach((it) => {
      const base = (it.quantity || 0) * (it.rate || 0);
      const d = base * ((it.discountPercent || 0) / 100);
      const taxable = Math.max(0, base - d);
      const g = taxable * ((it.gstPercent || 0) / 100);
      it.amount = Math.round((taxable + g) * 100) / 100;
      sub += base;
      disc += d;
      gst += g;
    });
    this.subtotal = Math.round(sub * 100) / 100;
    this.discountAmount = Math.round(disc * 100) / 100;
    this.gstAmount = Math.round(gst * 100) / 100;
    this.amount = Math.round((sub - disc + gst + Number(this.freightCharges || 0) + Number(this.otherCharges || 0)) * 100) / 100;
  } else {
    const base = (this.quantity || 0) * (this.rate || 0);
    const d = base * ((this.discountPercent || 0) / 100);
    const taxable = Math.max(0, base - d);
    const g = taxable * ((this.gstPercent || 0) / 100);
    this.subtotal = Math.round(base * 100) / 100;
    this.discountAmount = Math.round(d * 100) / 100;
    this.gstAmount = Math.round(g * 100) / 100;
    this.amount = Math.round((taxable + g + Number(this.freightCharges || 0) + Number(this.otherCharges || 0)) * 100) / 100;
  }
});
schema.index({ project: 1, status: 1, createdAt: -1 });
schema.index({ vendor: 1 });
module.exports = mongoose.model('PurchaseOrder', schema);
