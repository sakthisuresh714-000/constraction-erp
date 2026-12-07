const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES } = require('../config/roles');

const userSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Name is required'], trim: true },
  email: { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true },
  password: { type: String, required: [true, 'Password is required'], minlength: [6, 'Password must be at least 6 characters'], select: false },
  role: { type: String, enum: ROLES, required: true },
  phone: String,
  assignedProjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],
  isActive: { type: Boolean, default: true },
  notificationPreferences: {
    inAppAlerts: { type: Boolean, default: true },
    approvalAlerts: { type: Boolean, default: true },
    lowStockAlerts: { type: Boolean, default: true },
    taskReminders: { type: Boolean, default: true },
    deadlineAlerts: { type: Boolean, default: true },
    maintenanceAlerts: { type: Boolean, default: true },
    payrollAlerts: { type: Boolean, default: true },
  },
  tokenVersion: { type: Number, default: 0, select: false },
  passwordChangedAt: Date,
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10);
    this.passwordChangedAt = new Date();
  }
});
userSchema.methods.matchPassword = function (plain) { return bcrypt.compare(plain, this.password); };

module.exports = mongoose.model('User', userSchema);
