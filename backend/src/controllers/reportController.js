const Transaction = require('../models/Transaction');
const Project = require('../models/Project');
const StockMovement = require('../models/StockMovement');
const Material = require('../models/Material');
const PurchaseOrder = require('../models/PurchaseOrder');
const Attendance = require('../models/Attendance');
const Payroll = require('../models/Payroll');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { can } = require('../config/roles');
const scopes = require('../utils/scopes');

// report type -> module permission needed to see it
const NEEDS = {
  'project-expenses': 'transactions', 'profit-loss': 'transactions', 'pending-payments': 'transactions',
  'material-consumption': 'stock', purchases: 'purchaseOrders', 'labour-cost': 'employees', attendance: 'attendance',
};
exports.NEEDS = NEEDS;

const dateRange = (q, field = 'date') => {
  const f = {};
  if (q.from) f.$gte = new Date(q.from);
  if (q.to) { const t = new Date(q.to); t.setHours(23, 59, 59, 999); f.$lte = t; }
  return Object.keys(f).length ? { [field]: f } : {};
};
const projectNames = async (ids) => Object.fromEntries((await Project.find({ _id: { $in: ids } }).select('name code')).map((p) => [String(p._id), `${p.code} · ${p.name}`]));

const builders = {
  async 'project-expenses'(q, req) {
    const agg = await Transaction.aggregate([
      { $match: { type: 'expense', ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) } },
      { $group: { _id: '$project', total: { $sum: '$amount' }, pending: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'pending'] }, '$amount', 0] } } } },
    ]);
    const names = await projectNames(agg.map((a) => a._id));
    const projects = await Project.find({ _id: { $in: agg.map((a) => a._id) } }).select('budget');
    const budget = Object.fromEntries(projects.map((p) => [String(p._id), p.budget]));
    const allTime = await Transaction.aggregate([
      { $match: { type: 'expense', ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) } },
      { $group: { _id: '$project', total: { $sum: '$amount' } } },
    ]);
    const spentAllTime = Object.fromEntries(allTime.map((a) => [String(a._id), a.total]));
    return {
      title: 'Project-wise expenses',
      columns: [['project', 'Project'], ['budget', 'Budget', 'money'], ['total', 'Total expense', 'money'], ['pending', 'Unpaid', 'money'], ['remaining', 'Budget remaining', 'money']],
      rows: agg.map((a) => ({ project: names[String(a._id)] || 'General / no project', budget: budget[String(a._id)] || 0, total: a.total, pending: a.pending, remaining: (budget[String(a._id)] || 0) - (spentAllTime[String(a._id)] || 0) })),
    };
  },
  async 'profit-loss'(q, req) {
    const agg = await Transaction.aggregate([
      { $match: { ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) } },
      { $group: { _id: { p: '$project', t: '$type' }, total: { $sum: '$amount' } } },
    ]);
    const ids = [...new Set(agg.map((a) => String(a._id.p)))];
    const names = await projectNames(ids);
    const rows = ids.map((id) => {
      const g = (t) => (agg.find((a) => String(a._id.p) === id && a._id.t === t) || {}).total || 0;
      return { project: names[id] || 'General / no project', income: g('income'), expense: g('expense'), profit: g('income') - g('expense') };
    });
    rows.push({ project: 'TOTAL', income: rows.reduce((a, b) => a + b.income, 0), expense: rows.reduce((a, b) => a + b.expense, 0), profit: rows.reduce((a, b) => a + b.profit, 0) });
    return { title: 'Profit & loss', columns: [['project', 'Project'], ['income', 'Income', 'money'], ['expense', 'Expense', 'money'], ['profit', 'Profit / loss', 'money']], rows };
  },
  async 'pending-payments'(q, req) {
    const list = await Transaction.find({ paymentStatus: 'pending', ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) }).populate('project', 'name code').populate('party', 'name').sort({ date: 1 });
    return {
      title: 'Pending payments',
      columns: [['date', 'Date', 'date'], ['project', 'Project'], ['party', 'Party'], ['type', 'Type', 'badge'], ['category', 'Category'], ['reference', 'Reference'], ['amount', 'Amount', 'money']],
      rows: list.map((t) => ({ date: t.date, project: t.project ? t.project.name : '—', party: t.party ? t.party.name : '—', type: t.type, category: t.category, reference: t.reference, amount: t.amount })),
    };
  },
  async 'material-consumption'(q, req) {
    const agg = await StockMovement.aggregate([
      { $match: { ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) } },
      { $group: { _id: { m: '$material', t: '$type' }, qty: { $sum: '$quantity' } } },
    ]);
    const mats = await Material.find({ _id: { $in: [...new Set(agg.map((a) => String(a._id.m)))] } });
    return {
      title: 'Material consumption',
      columns: [['material', 'Material'], ['unit', 'Unit'], ['inward', 'Received', 'number'], ['consumed', 'Consumed', 'number'], ['rate', 'Rate', 'money'], ['value', 'Consumed value', 'money'], ['stock', 'Stock now', 'number']],
      rows: mats.map((m) => {
        const g = (t) => (agg.find((a) => String(a._id.m) === String(m._id) && a._id.t === t) || {}).qty || 0;
        return { material: m.name, unit: m.unit, inward: g('IN'), consumed: g('OUT'), rate: m.rate, value: g('OUT') * m.rate, stock: m.stock };
      }),
    };
  },
  async purchases(q, req) {
    const agg = await PurchaseOrder.aggregate([
      { $match: { status: { $ne: 'cancelled' }, ...dateRange(q, 'createdAt'), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) } },
      { $group: { _id: '$vendor', orders: { $sum: 1 }, amount: { $sum: '$amount' }, received: { $sum: { $multiply: ['$receivedQty', '$rate'] } } } },
      { $lookup: { from: 'parties', localField: '_id', foreignField: '_id', as: 'v' } },
    ]);
    return {
      title: 'Purchase report (vendor-wise)',
      columns: [['vendor', 'Vendor'], ['orders', 'Orders', 'number'], ['amount', 'Ordered value', 'money'], ['received', 'Received value', 'money']],
      rows: agg.map((a) => ({ vendor: a.v[0] ? a.v[0].name : '—', orders: a.orders, amount: a.amount, received: a.received })),
    };
  },
  async 'labour-cost'(q, req) {
    const list = await Attendance.find({ ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) }).populate('employee', 'name code type dailyWage');
    const map = {};
    list.forEach((a) => {
      if (!a.employee || a.employee.type !== 'labour') return;
      const k = String(a.employee._id);
      map[k] = map[k] || { employee: `${a.employee.code} · ${a.employee.name}`, type: a.employee.type, wage: a.employee.dailyWage, days: 0, ot: 0 };
      map[k].days += a.status === 'present' ? 1 : a.status === 'half_day' ? 0.5 : 0;
      map[k].ot += a.overtimeHours || 0;
    });
    return {
      title: 'Labour cost (overtime paid at 1.5x)',
      columns: [['employee', 'Employee'], ['type', 'Type', 'badge'], ['days', 'Days worked', 'number'], ['ot', 'OT hours', 'number'], ['wage', 'Daily wage', 'money'], ['cost', 'Cost', 'money']],
      rows: Object.values(map).map((r) => ({ ...r, cost: Math.round(r.days * r.wage + (r.ot * r.wage / 8) * 1.5) })),
    };
  },
  async 'payroll-summary'(q, req) {
    const list = await Payroll.find({ ...dateRange(q, 'createdAt'), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) })
      .populate('employee', 'name code type').sort({ year: -1, month: -1 });
    return {
      title: 'Payroll summary',
      columns: [['code', 'Payroll ID'], ['employee', 'Employee'], ['type', 'Type', 'badge'], ['period', 'Period'], ['days', 'Paid days', 'number'], ['overtime', 'OT hours', 'number'], ['gross', 'Gross pay', 'money'], ['status', 'Payment', 'badge']],
      rows: list.map((p) => ({ code: p.code, employee: p.employee ? `${p.employee.code} · ${p.employee.name}` : '—', type: p.employee?.type || '—', period: `${p.month}/${p.year}`, days: p.paidDays, overtime: p.overtimeHours, gross: p.grossAmount, status: p.status })),
    };
  },
  async attendance(q, req) {
    const list = await Attendance.find({ ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) }).populate('employee', 'name code');
    const map = {};
    list.forEach((a) => {
      if (!a.employee) return;
      const k = String(a.employee._id);
      map[k] = map[k] || { employee: `${a.employee.code} · ${a.employee.name}`, present: 0, half_day: 0, absent: 0, leave: 0 };
      map[k][a.status] += 1;
    });
    return {
      title: 'Employee attendance',
      columns: [['employee', 'Employee'], ['present', 'Present', 'number'], ['half_day', 'Half day', 'number'], ['absent', 'Absent', 'number'], ['leave', 'Leave', 'number']],
      rows: Object.values(map),
    };
  },
};

exports.get = asyncHandler(async (req, res) => {
  const type = req.params.type;
  if (!builders[type]) throw httpError(404, 'Unknown report');
  if (!can(req.user.role, NEEDS[type], 'r')) throw httpError(403, 'You do not have access to this report');
  const projectScope = await scopes.projectRecords(req);
  if (projectScope.project?.$in) req._projectIds = projectScope.project.$in;
  const r = await builders[type](req.query, req);
  res.json({ type, title: r.title, columns: r.columns.map(([key, label, kind]) => ({ key, label, type: kind })), rows: r.rows });
});
