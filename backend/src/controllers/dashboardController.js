const Project = require('../models/Project');
const Transaction = require('../models/Transaction');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Material = require('../models/Material');
const Task = require('../models/Task');
const PurchaseRequest = require('../models/PurchaseRequest');
const PurchaseOrder = require('../models/PurchaseOrder');
const Safety = require('../models/Safety');
const Quality = require('../models/Quality');
const asyncHandler = require('../utils/asyncHandler');
const { can } = require('../config/roles');
const scopes = require('../utils/scopes');

const monthKeys = (n = 6) => {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({ key: `${x.getFullYear()}-${x.getMonth() + 1}`, label: x.toLocaleString('en-IN', { month: 'short' }), start: x });
  }
  return out;
};

/**
 * One endpoint, but every block is only returned if the logged in role is allowed to read that module.
 * So a Store Manager never receives finance numbers, even by calling the API directly.
 */
exports.get = asyncHandler(async (req, res) => {
  const role = req.user.role;
  const out = { role };
  const projectScope = await scopes.projectRecords(req);
  const projectQuery = await scopes.projects(req);

  if (can(role, 'projects', 'r')) {
    const projects = await Project.find(projectQuery).select('name code status progress endDate').sort({ createdAt: -1 });
    const count = (s) => projects.filter((p) => p.status === s).length;
    out.projects = { total: projects.length, ongoing: count('ongoing'), completed: count('completed'), planning: count('planning'), onHold: count('on_hold') };
    out.projectProgress = projects.filter((p) => !['completed', 'cancelled'].includes(p.status)).slice(0, 8)
      .map((p) => ({ _id: p._id, name: p.name, code: p.code, status: p.status, progress: p.progress }));
  }

  if (can(role, 'transactions', 'r') && role !== 'client') {
    const months = monthKeys(6);
    const [tot, monthly] = await Promise.all([
      Transaction.aggregate([{ $group: { _id: { type: '$type', status: '$paymentStatus' }, total: { $sum: '$amount' } } }]),
      Transaction.aggregate([
        { $match: { date: { $gte: months[0].start } } },
        { $group: { _id: { y: { $year: '$date' }, m: { $month: '$date' }, type: '$type' }, total: { $sum: '$amount' } } },
      ]),
    ]);
    const sum = (type, status) => tot.filter((t) => t._id.type === type && (!status || t._id.status === status)).reduce((a, b) => a + b.total, 0);
    out.finance = {
      income: sum('income'), expense: sum('expense'),
      pendingPayments: sum('expense', 'pending'), pendingReceivables: sum('income', 'pending'),
      profit: sum('income') - sum('expense'),
    };
    out.monthly = months.map((m) => {
      const get = (type) => (monthly.find((x) => `${x._id.y}-${x._id.m}` === m.key && x._id.type === type) || {}).total || 0;
      return { month: m.label, income: get('income'), expense: get('expense') };
    });
  }

  if (can(role, 'employees', 'r')) {
    const [staff, labour] = await Promise.all([
      Employee.countDocuments({ type: 'staff', status: 'active', ...projectScope }),
      Employee.countDocuments({ type: 'labour', status: 'active', ...projectScope }),
    ]);
    out.employees = { total: staff + labour, staff, labour };
  }

  if (can(role, 'attendance', 'r')) {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    out.attendanceToday = {
      present: await Attendance.countDocuments({ date: { $gte: start, $lt: end }, status: { $in: ['present', 'half_day'] }, ...projectScope }),
    };
  }

  if (can(role, 'materials', 'r')) {
    const low = await Material.find({ $expr: { $lte: ['$stock', '$minStock'] } }).sort({ stock: 1 }).limit(6);
    out.inventory = {
      items: await Material.countDocuments(),
      lowStockCount: await Material.countDocuments({ $expr: { $lte: ['$stock', '$minStock'] } }),
      lowStock: low.map((m) => ({ _id: m._id, name: m.name, stock: m.stock, minStock: m.minStock, unit: m.unit })),
    };
  }

  if (can(role, 'tasks', 'r')) {
    const now = new Date();
    out.tasks = {
      open: await Task.countDocuments({ status: { $in: ['todo', 'in_progress'] }, ...projectScope }),
      overdue: await Task.countDocuments({ status: { $ne: 'completed' }, dueDate: { $lt: now }, ...projectScope }),
      completed: await Task.countDocuments({ status: 'completed', ...projectScope }),
    };
  }

  if (can(role, 'purchaseRequests', 'r') || can(role, 'purchaseOrders', 'r')) {
    out.purchase = {
      pendingRequests: await PurchaseRequest.countDocuments({ status: 'pending', ...projectScope }),
      openOrders: await PurchaseOrder.countDocuments({ status: { $in: ['draft', 'approved', 'partially_received'] }, ...projectScope }),
    };
  }
  if (can(role, 'safety', 'r')) out.safety = { openIncidents: await Safety.countDocuments({ status: 'open', type: 'incident', ...projectScope }) };
  if (can(role, 'quality', 'r')) out.quality = { openDefects: await Quality.countDocuments({ type: 'defect', status: { $in: ['open', 'in_review'] }, ...projectScope }) };

  res.json(out);
});
