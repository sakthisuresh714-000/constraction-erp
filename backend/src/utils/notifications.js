const User = require('../models/User');
const Notification = require('../models/Notification');

const CATEGORY_KEY = {
  approval: 'approvalAlerts',
  lowStock: 'lowStockAlerts',
  task: 'taskReminders',
  deadline: 'deadlineAlerts',
  maintenance: 'maintenanceAlerts',
  payroll: 'payrollAlerts',
};

async function notifyUsers({ roles = [], userIds = [], title, message, type = 'info', href = '', metadata = {}, category = 'general' }) {
  try {
    // Owner/Super Admin receive the complete audit-style alert stream.
    const recipientRoles = [...new Set(['owner', 'super_admin', ...roles])];
    const clauses = [{ role: { $in: recipientRoles } }];
    if (userIds?.length) clauses.push({ _id: { $in: userIds } });
    const users = await User.find({ isActive: true, $or: clauses }).select('_id notificationPreferences');
    const prefField = CATEGORY_KEY[category];
    const eligible = users.filter((u) => {
      const p = u.notificationPreferences;
      if (!p) return true;
      if (p.inAppAlerts === false) return false;
      if (prefField && p[prefField] === false) return false;
      return true;
    });
    if (!eligible.length) return [];
    const created = await Notification.insertMany(eligible.map((u) => ({ recipient: u._id, title, message, type, href, metadata })));
    // Socket.IO is optional in tests and remains safe during staged deployments.
    const io = global.io;
    if (io) created.forEach((item) => io.to(`user:${item.recipient}`).emit('notification:new', item.toJSON()));
    return created;
  } catch (err) {
    console.error('Notification delivery failed:', err.message);
    return [];
  }
}

const MODULE_ROLES = {
  projects: ['general_manager', 'project_manager'], tasks: ['project_manager', 'site_engineer', 'supervisor'],
  siteReports: ['general_manager', 'project_manager', 'site_engineer'], employees: ['hr_manager'],
  attendance: ['hr_manager'], materials: ['store_manager', 'purchase_manager'], stock: ['store_manager', 'purchase_manager'],
  purchaseRequests: ['purchase_manager'], quotations: ['purchase_manager'], purchaseOrders: ['purchase_manager', 'store_manager', 'finance_manager'],
  parties: ['purchase_manager', 'accountant', 'finance_manager'], transactions: ['accountant', 'finance_manager'],
  quality: ['quality_officer', 'general_manager'], safety: ['safety_officer', 'general_manager'],
  equipment: ['equipment_manager', 'general_manager'], documents: ['general_manager', 'project_manager'],
  users: ['general_manager'], payroll: ['hr_manager', 'accountant', 'finance_manager'],
};

async function notifyModuleAction({ module, action, doc, actorId }) {
  // These actions already have richer, dedicated notifications in their controllers.
  if ((['tasks', 'purchaseRequests', 'equipment'].includes(module) && ['create', 'update'].includes(action)) || (module === 'safety' && action === 'create')) return [];
  const hrefs = { siteReports: '/site-reports', purchaseRequests: '/purchase-requests', purchaseOrders: '/purchase-orders', transactions: '/transactions' };
  const label = String(module || 'record').replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  const ref = doc?.code || doc?.name || doc?.title || doc?._id || 'record';
  const assigned = [doc?.assignedTo, doc?.createdBy].filter(Boolean).map(String).filter((id) => id !== String(actorId));
  const actionText = action === 'create' ? 'created' : action === 'update' ? 'updated' : 'deleted';
  return notifyUsers({
    roles: MODULE_ROLES[module] || [], userIds: assigned,
    title: `${label} ${actionText}`,
    message: `${label} ${ref} was ${actionText}.`,
    type: action === 'delete' ? 'warning' : action === 'create' ? 'success' : 'info',
    href: hrefs[module] || `/${module}`,
    metadata: { module, action, recordId: String(doc?._id || '') },
  });
}

module.exports = { notifyUsers, notifyModuleAction };
