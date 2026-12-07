const Notification = require('../models/Notification');
const Material = require('../models/Material');
const Task = require('../models/Task');
const Project = require('../models/Project');
const Equipment = require('../models/Equipment');
const PurchaseRequest = require('../models/PurchaseRequest');
const Attendance = require('../models/Attendance');
const ContractorBill = require('../models/ContractorBill');
const { notifyUsers } = require('./notifications');

async function alreadySentToday(dedupeKey) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return Notification.exists({ 'metadata.dedupeKey': dedupeKey, createdAt: { $gte: start } });
}

async function runAlertScan() {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 864e5);
  let generated = 0;

  // 1. Low-stock material alerts
  const lowMats = await Material.find({ isActive: { $ne: false }, $expr: { $lte: ['$stock', '$minStock'] } }).limit(20);
  for (const m of lowMats) {
    const dedupeKey = `low-stock:${m._id}`;
    if (await alreadySentToday(dedupeKey)) continue;
    const sent = await notifyUsers({
      roles: ['store_manager', 'purchase_manager'],
      title: 'Low stock alert',
      message: `${m.name} is at ${m.stock} ${m.unit} (minimum: ${m.minStock} ${m.unit}).`,
      type: 'warning',
      href: '/materials',
      category: 'lowStock',
      metadata: { dedupeKey, materialId: String(m._id) },
    });
    generated += sent.length;
  }

  // 2. Overdue tasks reminders
  const overdueTasks = await Task.find({ status: { $ne: 'completed' }, dueDate: { $lt: now } }).populate('project', 'name').limit(25);
  for (const t of overdueTasks) {
    const dedupeKey = `overdue-task:${t._id}`;
    if (await alreadySentToday(dedupeKey)) continue;
    const sent = await notifyUsers({
      roles: ['project_manager'],
      userIds: t.assignedTo ? [t.assignedTo] : [],
      title: 'Overdue task reminder',
      message: `"${t.title}" (${t.project?.name || 'Project'}) was due on ${new Date(t.dueDate).toLocaleDateString()}.`,
      type: 'danger',
      href: '/tasks',
      category: 'task',
      metadata: { dedupeKey, taskId: String(t._id) },
    });
    generated += sent.length;
  }

  // 3. Project deadline alerts (overdue or within 7 days)
  const dueProjects = await Project.find({
    status: { $in: ['planning', 'ongoing'] },
    endDate: { $lte: in7Days },
  }).limit(15);
  for (const p of dueProjects) {
    const dedupeKey = `project-deadline:${p._id}`;
    if (await alreadySentToday(dedupeKey)) continue;
    const isOverdue = new Date(p.endDate) < now;
    const sent = await notifyUsers({
      roles: ['general_manager', 'project_manager'],
      userIds: p.projectManager ? [p.projectManager] : [],
      title: isOverdue ? 'Project deadline overdue' : 'Project deadline approaching',
      message: `${p.code} · ${p.name} target end date is ${new Date(p.endDate).toLocaleDateString()} (${p.progress || 0}% complete).`,
      type: isOverdue ? 'danger' : 'warning',
      href: `/projects/${p._id}`,
      category: 'deadline',
      metadata: { dedupeKey, projectId: String(p._id) },
    });
    generated += sent.length;
  }

  // 4. Equipment maintenance reminders (due within 7 days or overdue)
  const dueEquipment = await Equipment.find({
    status: { $ne: 'retired' },
    nextMaintenance: { $lte: in7Days },
  }).limit(20);
  for (const eq of dueEquipment) {
    const dedupeKey = `eqp-maint:${eq._id}`;
    if (await alreadySentToday(dedupeKey)) continue;
    const sent = await notifyUsers({
      roles: ['equipment_manager', 'general_manager'],
      title: 'Equipment maintenance due',
      message: `${eq.code} · ${eq.name} service is due on ${new Date(eq.nextMaintenance).toLocaleDateString()}.`,
      type: new Date(eq.nextMaintenance) < now ? 'danger' : 'warning',
      href: '/equipment',
      category: 'maintenance',
      metadata: { dedupeKey, equipmentId: String(eq._id) },
    });
    generated += sent.length;
  }

  // 5. Pending approvals summary reminder
  const [pendingPrs, pendingAtt, pendingBills] = await Promise.all([
    PurchaseRequest.countDocuments({ status: 'pending' }),
    Attendance.countDocuments({ approvalStatus: 'pending' }),
    ContractorBill.countDocuments({ status: 'submitted' }),
  ]);
  if (pendingPrs + pendingAtt + pendingBills > 0) {
    const dedupeKey = 'pending-approvals-summary';
    if (!(await alreadySentToday(dedupeKey))) {
      const sent = await notifyUsers({
        roles: ['general_manager', 'purchase_manager', 'hr_manager', 'finance_manager'],
        title: 'Pending approvals reminder',
        message: `${pendingPrs} PR(s), ${pendingAtt} attendance record(s), and ${pendingBills} contractor bill(s) await review.`,
        type: 'info',
        href: '/approvals',
        category: 'approval',
        metadata: { dedupeKey },
      });
      generated += sent.length;
    }
  }

  return { generated };
}

module.exports = { runAlertScan };
