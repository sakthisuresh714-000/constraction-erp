const RolePermission = require('../models/RolePermission');
const { ROLES, PERMISSIONS, setRuntime, updateRuntime } = require('./roles');

// Load saved permissions at startup, while adding newly introduced module keys
// from defaults without overwriting permissions explicitly configured by admins.
async function loadPermissions() {
  const rows = await RolePermission.find();
  const existing = new Map(rows.map((row) => [row.role, row]));
  const map = {};

  for (const role of ROLES) {
    if (role === 'super_admin') continue;
    const defaults = PERMISSIONS[role] || {};
    const row = existing.get(role);
    if (!row) {
      map[role] = defaults;
      await RolePermission.create({ role, permissions: defaults });
      continue;
    }
    const saved = row.permissions || {};
    const merged = { ...defaults, ...saved };
    // Preserve explicit empty strings (revoked access); only add keys that did
    // not exist in the stored permission document at all.
    for (const key of Object.keys(defaults)) {
      if (!Object.prototype.hasOwnProperty.call(saved, key)) merged[key] = defaults[key];
    }
    map[role] = merged;
    if (JSON.stringify(saved) !== JSON.stringify(merged)) {
      row.permissions = merged;
      await row.save();
    }
  }
  setRuntime(map);
}

async function savePermissions(role, permissions) {
  await RolePermission.findOneAndUpdate({ role }, { permissions }, { upsert: true, new: true });
  updateRuntime(role, permissions);
}

module.exports = { loadPermissions, savePermissions };
