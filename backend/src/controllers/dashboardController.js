const Project = require('../models/Project');
const Transaction = require('../models/Transaction');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Material = require('../models/Material');
const StockMovement = require('../models/StockMovement');
const Task = require('../models/Task');
const PurchaseRequest = require('../models/PurchaseRequest');
const PurchaseOrder = require('../models/PurchaseOrder');
const Safety = require('../models/Safety');
const Quality = require('../models/Quality');
const Boq = require('../models/Boq');
const ContractorBill = require('../models/ContractorBill');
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
  const now = new Date();

  let visibleProjects = [];
  if (can(role, 'projects', 'r')) {
    visibleProjects = await Project.find(projectQuery).select('name code status progress budget endDate').sort({ createdAt: -1 });
    const count = (s) => visibleProjects.filter((p) => p.status === s).length;
    const delayed = visibleProjects.filter((p) => !['completed', 'cancelled'].includes(p.status) && p.endDate && new Date(p.endDate) < now).length;
    const totalBudget = role === 'client' ? 0 : visibleProjects.reduce((s, p) => s + Number(p.budget || 0), 0);
    out.projects = {
      total: visibleProjects.length,
      ongoing: count('ongoing'),
      completed: count('completed'),
      planning: count('planning'),
      onHold: count('on_hold'),
      delayed,
      ...(role !== 'client' ? { totalBudget } : {}),
    };
    out.projectProgress = visibleProjects.filter((p) => !['completed', 'cancelled'].includes(p.status)).slice(0, 8)
      .map((p) => ({ _id: p._id, name: p.name, code: p.code, status: p.status, progress: p.progress }));
  }

  if (can(role, 'transactions', 'r') && role !== 'client') {
    const months = monthKeys(6);
    const txMatch = projectScope.project ? { project: projectScope.project } : {};
    const [tot, monthly, byProject] = await Promise.all([
      Transaction.aggregate([
        ...(Object.keys(txMatch).length ? [{ $match: txMatch }] : []),
        {
          $group: {
            _id: { type: '$type', status: '$paymentStatus' },
            total: { $sum: '$amount' },
            outstanding: { $sum: { $max: [0, { $subtract: ['$amount', { $ifNull: ['$paidAmount', 0] }] }] } },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { ...txMatch, date: { $gte: months[0].start } } },
        { $group: { _id: { y: { $year: '$date' }, m: { $month: '$date' }, type: '$type' }, total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        { $match: { ...txMatch, type: 'expense', project: projectScope.project || { $ne: null } } },
        { $group: { _id: '$project', spent: { $sum: '$amount' } } },
      ]),
    ]);
    const sum = (type, status) => tot.filter((t) => t._id.type === type && (!status || t._id.status === status)).reduce((a, b) => a + b.total, 0);
    const outstanding = (type) => tot
      .filter((t) => t._id.type === type && ['pending', 'partial'].includes(t._id.status))
      .reduce((a, b) => a + (b.outstanding ?? b.total), 0);
    out.finance = {
      income: sum('income'), expense: sum('expense'),
      pendingPayments: outstanding('expense'), pendingReceivables: outstanding('income'),
      profit: sum('income') - sum('expense'),
    };
    out.monthly = months.map((m) => {
      const get = (type) => (monthly.find((x) => `${x._id.y}-${x._id.m}` === m.key && x._id.type === type) || {}).total || 0;
      return { month: m.label, income: get('income'), expense: get('expense') };
    });
    if (visibleProjects.length) {
      const spentMap = new Map(byProject.map((x) => [String(x._id), x.spent]));
      out.budgetUtilization = visibleProjects
        .filter((p) => p.status !== 'cancelled' && Number(p.budget || 0) > 0)
        .slice(0, 6)
        .map((p) => ({
          name: p.code || p.name,
          budget: Number(p.budget || 0),
          spent: spentMap.get(String(p._id)) || 0,
        }));
    }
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
    const [todayRows, pendingAttendance] = await Promise.all([
      Attendance.find({ date: { $gte: start, $lt: end }, ...projectScope }).select('status'),
      Attendance.countDocuments({ approvalStatus: 'pending', ...projectScope }),
    ]);
    const cnt = (s) => todayRows.filter((r) => r.status === s).length;
    out.attendanceToday = {
      present: cnt('present') + cnt('half_day'),
      fullPresent: cnt('present'),
      halfDay: cnt('half_day'),
      absent: cnt('absent'),
      leave: cnt('leave'),
      pendingApproval: pendingAttendance,
    };
  }

  if (can(role, 'materials', 'r')) {
    const activeFilter = { isActive: { $ne: false } };
    const low = await Material.find({ ...activeFilter, $expr: { $lte: ['$stock', '$minStock'] } }).sort({ stock: 1 }).limit(6);
    out.inventory = {
      items: await Material.countDocuments(activeFilter),
      lowStockCount: await Material.countDocuments({ ...activeFilter, $expr: { $lte: ['$stock', '$minStock'] } }),
      lowStock: low.map((m) => ({ _id: m._id, name: m.name, stock: m.stock, minStock: m.minStock, unit: m.unit })),
    };
  }

  if (can(role, 'stock', 'r')) {
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const cons = await StockMovement.aggregate([
      { $match: { type: 'OUT', date: { $gte: since }, ...projectScope } },
      { $group: { _id: '$material', qty: { $sum: '$quantity' } } },
      { $sort: { qty: -1 } },
      { $limit: 6 },
      { $lookup: { from: 'materials', localField: '_id', foreignField: '_id', as: 'mat' } },
    ]);
    out.materialConsumption = cons.map((c) => ({
      name: c.mat[0]?.name || 'Material',
      consumed: c.qty,
      unit: c.mat[0]?.unit || '',
    }));
  }

  if (can(role, 'tasks', 'r')) {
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

  const pendingApprovals =
    (out.purchase?.pendingRequests || 0) +
    (out.attendanceToday?.pendingApproval || 0);
  if (out.purchase || out.attendanceToday) {
    out.pendingApprovals = pendingApprovals;
  }

  if (can(role, 'safety', 'r')) out.safety = { openIncidents: await Safety.countDocuments({ status: 'open', type: 'incident', ...projectScope }) };
  if (can(role, 'quality', 'r')) out.quality = { openDefects: await Quality.countDocuments({ type: 'defect', status: { $in: ['open', 'in_review'] }, ...projectScope }) };

  res.json(out);
});

// Unified pending approvals queue across modules
exports.approvals = asyncHandler(async (req, res) => {
  const role = req.user.role;
  const projectScope = await scopes.projectRecords(req);
  const [purchaseRequests, purchaseOrders, attendance, contractorBills, boqs] = await Promise.all([
    can(role, 'purchaseRequests', 'u')
      ? PurchaseRequest.find({ status: 'pending', ...projectScope }).populate('project', 'name code').populate('material', 'name unit').populate('createdBy', 'name').sort({ createdAt: -1 }).limit(30)
      : [],
    can(role, 'purchaseOrders', 'u')
      ? PurchaseOrder.find({ status: 'draft', ...projectScope }).populate('project', 'name code').populate('vendor', 'name').sort({ createdAt: -1 }).limit(30)
      : [],
    can(role, 'attendance', 'u') && ['super_admin', 'hr_manager'].includes(role)
      ? Attendance.find({ approvalStatus: 'pending', ...projectScope }).populate('employee', 'name code').populate('project', 'name code').sort({ date: -1 }).limit(40)
      : [],
    can(role, 'contractorBills', 'u')
      ? ContractorBill.find({ status: 'submitted', ...projectScope }).populate('project', 'name code').populate('contractor', 'name').sort({ createdAt: -1 }).limit(30)
      : [],
    can(role, 'boq', 'u')
      ? Boq.find({ status: 'draft', ...projectScope }).populate('project', 'name code').sort({ createdAt: -1 }).limit(30)
      : [],
  ]);

  res.json({
    data: { purchaseRequests, purchaseOrders, attendance, contractorBills, boqs },
  });
});

// Safe read-only JSON backup snapshot for Super Admin (never exposes passwords or tokens)
exports.backup = asyncHandler(async (req, res) => {
  const Party = require('../models/Party');
  const User = require('../models/User');
  const SiteReport = require('../models/SiteReport');
  const Quotation = require('../models/Quotation');
  const ProjectDocument = require('../models/Document');
  const [projects, tasks, employees, materials, parties, purchaseRequests, quotations, purchaseOrders, transactions, boqs, contractorBills, siteReports, quality, safety, documents, users] = await Promise.all([
    Project.find().lean(),
    Task.find().lean(),
    Employee.find().lean(),
    Material.find().lean(),
    Party.find().lean(),
    PurchaseRequest.find().lean(),
    Quotation.find().lean(),
    PurchaseOrder.find().lean(),
    Transaction.find().lean(),
    Boq.find().lean(),
    ContractorBill.find().lean(),
    SiteReport.find().lean(),
    Quality.find().lean(),
    Safety.find().lean(),
    ProjectDocument.find().lean(),
    User.find().select('-password -tokenVersion').lean(),
  ]);
  res.setHeader('Content-Disposition', `attachment; filename="construction-erp-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json({
    exportedAt: new Date().toISOString(),
    collections: { projects, tasks, employees, materials, parties, purchaseRequests, quotations, purchaseOrders, transactions, boqs, contractorBills, siteReports, quality, safety, documents, users },
  });
});
