const mongoose = require('mongoose');
const { Schema } = mongoose;

const schema = new Schema({
  code: { type: String, unique: true },
  project: { type: Schema.Types.ObjectId, ref: 'Project', required: [true, 'Project is required'] },
  title: { type: String, required: [true, 'BOQ title is required'], trim: true },
  revision: { type: Number, default: 1, min: 1 },
  parentBoq: { type: Schema.Types.ObjectId, ref: 'Boq', default: null },
  status: { type: String, enum: ['draft', 'approved', 'revised'], default: 'draft' },
  items: [{
    description: { type: String, required: true, trim: true },
    unit: { type: String, default: 'nos', trim: true },
    quantity: { type: Number, required: true, min: 0.0001 },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, default: 0 },
  }],
  estimatedTotal: { type: Number, default: 0, min: 0 },
  notes: String,
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

schema.pre('validate', function () {
  if (Array.isArray(this.items) && this.items.length > 0) {
    let sum = 0;
    this.items.forEach((it) => {
      it.amount = Math.round(Number(it.quantity || 0) * Number(it.rate || 0) * 100) / 100;
      sum += it.amount;
    });
    this.estimatedTotal = Math.round(sum * 100) / 100;
  }
});

schema.index({ project: 1, status: 1, revision: -1 });
module.exports = mongoose.model('Boq', schema);
