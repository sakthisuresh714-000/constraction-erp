const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { ROLES, ROLE_LABELS, EDITABLE_MODULES, PERMISSIONS, getRolePerms } = require('../config/roles');
const { savePermissions } = require('../config/permissionStore');
const RolePermission = require('../models/RolePermission');
const { writeAudit } = require('../utils/audit');

const checkRole = (role) => {
  if (!ROLES.includes(role)) throw httpError(404, 'Unknown role');
  if (role === 'super_admin') throw httpError(400, 'Super Admin always has full access and cannot be edited');
};

// keep only valid letters, in r-c-u-d order; any c/u/d automatically needs r (you cannot edit what you cannot see)
const clean = (input = {}) => {
  const out = {};
  EDITABLE_MODULES.forEach((m) => {
    const letters = new Set(String(input[m] || '').split('').filter((c) => 'rcud'.includes(c)));
    if (letters.size && !letters.has('r')) letters.add('r');
    const v = ['r', 'c', 'u', 'd'].filter((c) => letters.has(c)).join('');
    if (v) out[m] = v;
  });
  return out;
};

exports.list = asyncHandler(async (req, res) => {
  res.json({
    modules: EDITABLE_MODULES,
    roles: ROLES.filter((r) => r !== 'super_admin').map((role) => ({ role, label: ROLE_LABELS[role], permissions: getRolePerms(role) })),
  });
});

exports.update = asyncHandler(async (req, res) => {
  checkRole(req.params.role);
  const permissions = clean(req.body.permissions);
  const before = await RolePermission.findOne({ role: req.params.role });
  await savePermissions(req.params.role, permissions);
  const after = await RolePermission.findOne({ role: req.params.role });
  if (after) await writeAudit(req, 'update', RolePermission, after, before || {});
  res.json({ role: req.params.role, permissions, message: `${ROLE_LABELS[req.params.role]} permissions saved` });
});

exports.reset = asyncHandler(async (req, res) => {
  checkRole(req.params.role);
  const permissions = clean(PERMISSIONS[req.params.role] || {});
  const before = await RolePermission.findOne({ role: req.params.role });
  await savePermissions(req.params.role, permissions);
  const after = await RolePermission.findOne({ role: req.params.role });
  if (after) await writeAudit(req, 'update', RolePermission, after, before || {});
  res.json({ role: req.params.role, permissions, message: 'Reset to default permissions' });
});
