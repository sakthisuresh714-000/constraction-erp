const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { ROLE_LABELS, permissionsFor } = require('../config/roles');

const signToken = (user) =>
  jwt.sign(
    { id: user._id, tv: user.tokenVersion ?? 0 },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES || '7d' }
  );

const payload = (user) => ({
  user: {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleLabel: ROLE_LABELS[user.role],
    phone: user.phone,
    assignedProjects: user.assignedProjects || [],
    passwordChangedAt: user.passwordChangedAt || null,
  },
  permissions: permissionsFor(user.role), // frontend uses this to build the sidebar / buttons
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw httpError(400, 'Email and password are required');
  }
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password +tokenVersion');
  if (!user || !(await user.matchPassword(password))) throw httpError(401, 'Invalid email or password');
  if (!user.isActive) throw httpError(403, 'Your account is disabled. Contact the administrator.');
  const token = signToken(user);
  res.json({ token, ...payload(user) });
});

exports.me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('assignedProjects', 'name code status');
  if (!user) throw httpError(401, 'Account not found');
  res.json(payload(user));
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    throw httpError(400, 'Current and new passwords are required');
  }
  if (newPassword.length < 6) throw httpError(400, 'New password must be at least 6 characters');
  if (newPassword === currentPassword) throw httpError(400, 'New password must differ from current password');
  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!user) throw httpError(404, 'Account not found');
  if (!(await user.matchPassword(currentPassword))) throw httpError(400, 'Current password is incorrect');
  user.password = newPassword;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  const token = signToken(user);
  res.json({ message: 'Password updated', token });
});
