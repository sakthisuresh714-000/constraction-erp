const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { can, ROLE_LABELS } = require('../config/roles');
const { isValidId } = require('../utils/sanitize');

exports.protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) throw httpError(401, 'Not authenticated');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw httpError(401, 'Session expired, please login again');
  }
  if (!isValidId(payload?.id)) throw httpError(401, 'Invalid session token');
  const user = await User.findById(payload.id).select('+tokenVersion');
  if (!user || !user.isActive) throw httpError(401, 'Account not found or disabled');
  if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    throw httpError(401, 'Session invalidated, please login again');
  }
  req.user = user;
  next();
});

// authorize('projects', 'c') -> only roles that have "create" on projects pass
exports.authorize = (moduleKey, action = 'r') => (req, res, next) => {
  if (can(req.user.role, moduleKey, action)) return next();
  return next(httpError(403, `Access denied: ${ROLE_LABELS[req.user.role]} cannot perform this action on ${moduleKey}`));
};

exports.superAdminOnly = (req, res, next) =>
  req.user.role === 'super_admin' ? next() : next(httpError(403, 'Only Super Admin can do this'));
