const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: [true, 'Employee is required'] },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  site: { type: String, trim: true },                       // working location (defaults to the project location)
  date: { type: Date, required: [true, 'Date is required'] },
  checkIn: { type: String, trim: true, match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Check-in must be in HH:mm format'] },
  checkOut: { type: String, trim: true, match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Check-out must be in HH:mm format'] },
  status: { type: String, enum: ['present', 'absent', 'half_day', 'leave'], default: 'present' },
  overtimeHours: { type: Number, default: 0, min: 0 },
  remarks: { type: String, trim: true },
  // Supervisor marks -> pending, HR verifies. HR/Admin entries are approved straight away.
  approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  approvedAt: Date,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
schema.index({ employee: 1, date: 1 }, { unique: true }); // one record per employee per day
schema.index({ date: 1, project: 1 });
module.exports = mongoose.model('Attendance', schema);
