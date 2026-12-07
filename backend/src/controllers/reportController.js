const Transaction = require('../models/Transaction');
const Project = require('../models/Project');
const StockMovement = require('../models/StockMovement');
const Material = require('../models/Material');
const PurchaseOrder = require('../models/PurchaseOrder');
const Attendance = require('../models/Attendance');
const Payroll = require('../models/Payroll');
const Task = require('../models/Task');
const Boq = require('../models/Boq');
const ContractorBill = require('../models/ContractorBill');
const Equipment = require('../models/Equipment');
const Quality = require('../models/Quality');
const Safety = require('../models/Safety');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { can } = require('../config/roles');
const scopes = require('../utils/scopes');
const { assertValidId, safeString } = require('../utils/sanitize');

// report type -> module permission needed to see it
const NEEDS = {
  'project-performance': 'projects',
  'budget-vs-actual': 'transactions',
  'project-expenses': 'transactions',
  'profit-loss': 'transactions',
  'pending-payments': 'transactions',
  'material-consumption': 'stock',
  'stock-valuation': 'materials',
  purchases: 'purchaseOrders',
  'contractor-payments': 'contractorBills',
  'equipment-utilization': 'equipment',
  'quality-safety': 'quality',
  'labour-cost': 'employees',
  'payroll-summary': 'payroll',
  attendance: 'attendance',
};
exports.NEEDS = NEEDS;

const parseDate = (v, label) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw httpError(400, `Invalid ${label} date`);
  return d;
};

const dateRange = (q, field = 'date') => {
  const f = {};
  const from = safeString(q.from);
  const to = safeString(q.to);
  if (from) f.$gte = parseDate(from, 'from');
  if (to) {
    const t = parseDate(to, 'to');
    t.setHours(23, 59, 59, 999);
    f.$lte = t;
  }
  return Object.keys(f).length ? { [field]: f } : {};
};
const projectNames = async (ids) => Object.fromEntries((await Project.find({ _id: { $in: ids } }).select('name code')).map((p) => [String(p._id), `${p.code} · ${p.name}`]));

const builders = {
  async 'project-performance'(q, req) {
    const pFilter = req._projectIds ? { _id: { $in: req._projectIds } } : {};
    const projects = await Project.find(pFilter).select('code name status progress budget startDate endDate').sort({ createdAt: -1 });
    const ids = projects.map((p) => p._id);
    const now = new Date();
    const [tasks, expenses] = await Promise.all([
      Task.find({ project: { $in: ids } }).select('project status dueDate'),
      req.user.role === 'client' ? [] : Transaction.aggregate([{ $match: { project: { $in: ids }, type: 'expense' } }, { $group: { _id: '$project', total: { $sum: '$amount' } } }]),
    ]);
    const expMap = new Map(expenses.map((e) => [String(e._id), e.total]));
    return {
      title: 'Project performance & schedule health',
      columns: [
        ['code', 'Code'], ['project', 'Project'], ['status', 'Status', 'badge'], ['progress', 'Progress', 'progress'],
        ['tasksDone', 'Tasks Done', 'number'], ['overdueTasks', 'Overdue', 'number'],
        ...(req.user.role === 'client' ? [] : [['budget', 'Budget', 'money'], ['spent', 'Spent', 'money']]),
      ],
      rows: projects.map((p) => {
        const pt = tasks.filter((t) => String(t.project) === String(p._id));
        const done = pt.filter((t) => t.status === 'completed').length;
        const overdue = pt.filter((t) => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < now).length;
        return {
          code: p.code,
          project: p.name,
          status: p.status,
          progress: p.progress || 0,
          tasksDone: done,
          overdueTasks: overdue,
          ...(req.user.role === 'client' ? {} : { budget: p.budget || 0, spent: expMap.get(String(p._id)) || 0 }),
        };
      }),
    };
  },
  async 'budget-vs-actual'(q, req) {
    const pFilter = req._projectIds ? { _id: { $in: req._projectIds } } : {};
    const projects = await Project.find(pFilter).select('code name budget status').sort({ name: 1 });
    const ids = projects.map((p) => p._id);
    const [boqs, expAgg] = await Promise.all([
      Boq.aggregate([{ $match: { project: { $in: ids }, status: { $ne: 'revised' } } }, { $group: { _id: '$project', est: { $sum: '$estimatedTotal' } } }]),
      Transaction.aggregate([{ $match: { project: { $in: ids }, type: 'expense', ...dateRange(q) } }, { $group: { _id: '$project', spent: { $sum: '$amount' } } }]),
    ]);
    const boqMap = new Map(boqs.map((b) => [String(b._id), b.est]));
    const expMap = new Map(expAgg.map((e) => [String(e._id), e.spent]));
    return {
      title: 'Budget vs BOQ Estimated vs Actual',
      columns: [['project', 'Project'], ['budget', 'Sanctioned Budget', 'money'], ['boqEstimated', 'BOQ Estimated', 'money'], ['actual', 'Actual Spent', 'money'], ['variance', 'Remaining Budget', 'money']],
      rows: projects.map((p) => {
        const spent = expMap.get(String(p._id)) || 0;
        const budget = Number(p.budget || 0);
        return {
          project: `${p.code} · ${p.name}`,
          budget,
          boqEstimated: boqMap.get(String(p._id)) || 0,
          actual: spent,
          variance: budget - spent,
        };
      }),
    };
  },
  async 'stock-valuation'() {
    const mats = await Material.find({ isActive: { $ne: false } }).sort({ category: 1, name: 1 });
    const rows = mats.map((m) => ({
      material: m.name,
      category: m.category || 'General',
      unit: m.unit,
      stock: m.stock || 0,
      minStock: m.minStock || 0,
      rate: m.rate || 0,
      value: Math.round(Number(m.stock || 0) * Number(m.rate || 0) * 100) / 100,
    }));
    const totalVal = rows.reduce((s, r) => s + r.value, 0);
    rows.push({ material: 'TOTAL', category: '—', unit: '—', stock: rows.reduce((s, r) => s + r.stock, 0), minStock: 0, rate: 0, value: totalVal });
    return {
      title: 'Inventory Stock Valuation',
      columns: [['material', 'Material'], ['category', 'Category'], ['unit', 'Unit'], ['stock', 'Current Stock', 'number'], ['rate', 'Unit Rate', 'money'], ['value', 'Stock Value', 'money']],
      rows,
    };
  },
  async 'contractor-payments'(q, req) {
    const bills = await ContractorBill.find({ status: { $ne: 'rejected' }, ...dateRange(q, 'billDate'), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) })
      .populate('contractor', 'name')
      .populate('project', 'name code');
    const map = {};
    bills.forEach((b) => {
      const k = String(b.contractor?._id || 'unknown');
      if (!map[k]) map[k] = { contractor: b.contractor?.name || '—', bills: 0, gross: 0, net: 0, paid: 0, outstanding: 0 };
      map[k].bills += 1;
      map[k].gross += Number(b.grossAmount || 0);
      map[k].net += Number(b.netPayable || 0);
      if (b.status === 'paid') map[k].paid += Number(b.netPayable || 0);
      else map[k].outstanding += Number(b.netPayable || 0);
    });
    return {
      title: 'Contractor Billing & Payments',
      columns: [['contractor', 'Contractor'], ['bills', 'Bills', 'number'], ['gross', 'Gross Work', 'money'], ['net', 'Net Payable', 'money'], ['paid', 'Paid', 'money'], ['outstanding', 'Outstanding', 'money']],
      rows: Object.values(map),
    };
  },
  async 'equipment-utilization'(q, req) {
    const eqFilter = req._projectIds ? { project: { $in: req._projectIds } } : {};
    const list = await Equipment.find(eqFilter).populate('project', 'name code').sort({ name: 1 });
    return {
      title: 'Equipment Utilization & Maintenance',
      columns: [['code', 'Code'], ['name', 'Equipment'], ['type', 'Type'], ['ownership', 'Ownership', 'badge'], ['project', 'Assigned Project'], ['status', 'Status', 'badge'], ['services', 'Services', 'number'], ['nextMaintenance', 'Next Service', 'date']],
      rows: list.map((e) => ({
        code: e.code,
        name: e.name,
        type: e.type || '—',
        ownership: e.ownership,
        project: e.project ? `${e.project.code} · ${e.project.name}` : 'Yard / Unassigned',
        status: e.status,
        services: e.maintenanceLogs?.length || 0,
        nextMaintenance: e.nextMaintenance,
      })),
    };
  },
  async 'quality-safety'(q, req) {
    const pFilter = req._projectIds ? { _id: { $in: req._projectIds } } : {};
    const projects = await Project.find(pFilter).select('code name');
    const ids = projects.map((p) => p._id);
    const [qual, safe] = await Promise.all([
      Quality.find({ project: { $in: ids }, ...dateRange(q) }).select('project type status'),
      Safety.find({ project: { $in: ids }, ...dateRange(q) }).select('project type status severity'),
    ]);
    return {
      title: 'Quality & Safety Compliance Summary',
      columns: [['project', 'Project'], ['inspections', 'Inspections', 'number'], ['openDefects', 'Open Defects', 'number'], ['incidents', 'Safety Incidents', 'number'], ['openSafety', 'Open Safety Items', 'number']],
      rows: projects.map((p) => {
        const pq = qual.filter((x) => String(x.project) === String(p._id));
        const ps = safe.filter((x) => String(x.project) === String(p._id));
        return {
          project: `${p.code} · ${p.name}`,
          inspections: pq.filter((x) => x.type === 'inspection').length,
          openDefects: pq.filter((x) => x.type === 'defect' && ['open', 'in_review'].includes(x.status)).length,
          incidents: ps.filter((x) => x.type === 'incident').length,
          openSafety: ps.filter((x) => x.status === 'open').length,
        };
      }),
    };
  },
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
    const list = await Transaction.find({ paymentStatus: { $in: ['pending', 'partial'] }, ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) }).populate('project', 'name code').populate('party', 'name').sort({ date: 1 });
    return {
      title: 'Pending & partial payments',
      columns: [['date', 'Date', 'date'], ['project', 'Project'], ['party', 'Party'], ['type', 'Type', 'badge'], ['category', 'Category'], ['paymentStatus', 'Status', 'badge'], ['amount', 'Total', 'money'], ['outstanding', 'Balance due', 'money']],
      rows: list.map((t) => ({
        date: t.date,
        project: t.project ? t.project.name : '—',
        party: t.party ? t.party.name : '—',
        type: t.type,
        category: t.category,
        paymentStatus: t.paymentStatus,
        amount: t.amount,
        outstanding: Math.max(0, Number(t.amount || 0) - Number(t.paidAmount || 0)),
      })),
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
    const list = await Attendance.find({ approvalStatus: 'approved', ...dateRange(q), ...(req._projectIds ? { project: { $in: req._projectIds } } : {}) }).populate('employee', 'name code type dailyWage');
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
  if (req.user.role === 'client' && ['budget-vs-actual', 'project-expenses', 'profit-loss', 'pending-payments'].includes(type)) {
    throw httpError(403, 'Clients cannot access internal financial reports');
  }
  const projectScope = await scopes.projectRecords(req);
  let allowedIds = projectScope.project?.$in || null;
  const requestedProject = safeString(req.query.project);
  if (requestedProject) {
    assertValidId(requestedProject, 'project ID');
    if (allowedIds) {
      allowedIds = allowedIds.filter((id) => String(id) === requestedProject);
    } else {
      allowedIds = [requestedProject];
    }
  }
  if (allowedIds) req._projectIds = allowedIds;
  const r = await builders[type](req.query, req);
  res.json({ type, title: r.title, columns: r.columns.map(([key, label, kind]) => ({ key, label, type: kind })), rows: r.rows });
});
