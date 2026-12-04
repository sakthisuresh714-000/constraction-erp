const mongoose = require('mongoose');
const { Schema } = mongoose;
module.exports = mongoose.model('Employee', new Schema({
  code: { type: String, unique: true },
  name: { type: String, required: [true, 'Name is required'], trim: true },
  phone: String,
  designation: String,
  department: String,
  type: { type: String, enum: ['staff', 'labour'], default: 'staff' },
  dailyWage: { type: Number, default: 0, min: 0 },
  monthlySalary: { type: Number, default: 0, min: 0 },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  joinDate: Date,
  address: String,
  status: { type: String, enum: ['active', 'inactive', 'on_leave'], default: 'active' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
