const Payroll = require('../models/Payroll');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Transaction = require('../models/Transaction');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const nextCode = require('../utils/nextCode');
const scopes = require('../utils/scopes');
const { notifyUsers } = require('../utils/notifications');
const { writeAudit } = require('../utils/audit');
const { assertValidId, safeString } = require('../utils/sanitize');

const populate = [
  { path: 'employee', select: 'name code type dailyWage monthlySalary' },
  { path: 'project', select: 'name code' },
];

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const q = {};
  const employeeId = safeString(req.query.employee);
  const status = safeString(req.query.status);
  if (employeeId) {
    assertValidId(employeeId, 'employee ID');
    q.employee = employeeId;
  }
  if (status) {
    if (!['pending', 'paid'].includes(status)) throw httpError(400, 'Invalid payroll status filter');
    q.status = status;
  }
  if (req.query.month) q.month = Number(req.query.month);
  if (req.query.year) q.year = Number(req.query.year);
  const projectScope = await scopes.projectRecords(req);
  if (projectScope.project) q.project = projectScope.project;
  const [data, total] = await Promise.all([
    Payroll.find(q).populate(populate).sort({ year: -1, month: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Payroll.countDocuments(q),
  ]);
  res.json({ data, total, page, limit });
});

exports.getOne = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'payroll ID');
  const q = { _id: req.params.id };
  const projectScope = await scopes.projectRecords(req);
  if (projectScope.project) q.project = projectScope.project;
  const row = await Payroll.findOne(q).populate(populate);
  if (!row) throw httpError(404, 'Payroll record not found');
  res.json({ data: row });
});

exports.create = asyncHandler(async (req, res) => {
  assertValidId(req.body.employee, 'employee ID');
  const employee = await Employee.findById(req.body.employee);
  if (!employee) throw httpError(400, 'Select a valid employee');
  if (employee.status !== 'active') throw httpError(400, 'Payroll can only be generated for active employees');
  const employeeScope = await scopes.projectRecords(req);
  if (employeeScope.project && (!employee.project || !employeeScope.project.$in.some((id) => String(id) === String(employee.project)))) {
    throw httpError(403, 'You cannot generate payroll for an employee outside your assigned projects');
  }
  const month = Number(req.body.month);
  const year = Number(req.body.year);
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) {
    throw httpError(400, 'Select a valid payroll month and year');
  }
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);
  // Only HR-approved attendance counts toward payable days and overtime
  const attendance = await Attendance.find({
    employee: employee._id,
    date: { $gte: start, $lt: end },
    approvalStatus: 'approved',
  });
  const paidDays = attendance.reduce((sum, a) => sum + (a.status === 'present' ? 1 : a.status === 'half_day' ? 0.5 : 0), 0);
  const overtimeHours = attendance.reduce((sum, a) => sum + Number(a.overtimeHours || 0), 0);
  const baseAmount = employee.type === 'staff' ? Number(employee.monthlySalary || 0) : paidDays * Number(employee.dailyWage || 0);
  const hourlyRate = employee.type === 'staff'
    ? Number(employee.monthlySalary || 0) / 26 / 8
    : Number(employee.dailyWage || 0) / 8;
  const overtimeAmount = overtimeHours * hourlyRate * 1.5;
  const grossAmount = Math.round((baseAmount + overtimeAmount) * 100) / 100;
  if (!(grossAmount > 0)) throw httpError(400, 'Calculated payroll is zero. Check salary/wage and attendance entries.');

  let payroll;
  try {
    payroll = await Payroll.create({
      code: await nextCode('Payroll', 'PAY'), employee: employee._id,
      project: employee.project || undefined, month, year, paidDays, overtimeHours,
      baseAmount, overtimeAmount, grossAmount, status: 'pending', generatedBy: req.user._id,
    });
  } catch (err) {
    if (err.code === 11000) throw httpError(409, 'Payroll already exists for this employee and month');
    throw err;
  }

  let tx = null;
  try {
    tx = await Transaction.create({
      project: employee.project || undefined, type: 'expense', category: employee.type === 'staff' ? 'Salary' : 'Labour Wages',
      amount: grossAmount, date: new Date(year, month, 0), paymentStatus: 'pending', reference: payroll.code, sourceType: 'payroll', sourceId: payroll._id,
      description: `Payroll for ${employee.name} - ${month}/${year}`, createdBy: req.user._id,
    });
    payroll.transaction = tx._id;
    await payroll.save();
  } catch (err) {
    if (tx) await Transaction.deleteOne({ _id: tx._id });
    await Payroll.deleteOne({ _id: payroll._id });
    throw err;
  }
  await writeAudit(req, 'create', Payroll, payroll);
  await notifyUsers({ roles: ['accountant', 'finance_manager'], title: 'Payroll ready for payment', message: `${payroll.code} for ${employee.name}: ₹${grossAmount.toFixed(2)}.`, type: 'warning', href: '/payroll', metadata: { payrollId: String(payroll._id) } });
  res.status(201).json({ data: await Payroll.findById(payroll._id).populate(populate), message: 'Payroll generated and pending finance payment' });
});

exports.markPaid = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'payroll ID');
  const payrollQuery = { _id: req.params.id };
  const projectScope = await scopes.projectRecords(req);
  if (projectScope.project) payrollQuery.project = projectScope.project;
  const payroll = await Payroll.findOne(payrollQuery);
  if (!payroll) throw httpError(404, 'Payroll record not found');
  if (payroll.status === 'paid') throw httpError(409, 'Payroll is already marked as paid');
  const tx = await Transaction.findById(payroll.transaction);
  if (!tx) throw httpError(409, 'Linked finance transaction is missing; reconcile before marking paid');
  tx.paymentStatus = 'paid';
  await tx.save();
  try {
    payroll.status = 'paid';
    payroll.paidAt = new Date();
    await payroll.save();
  } catch (err) {
    tx.paymentStatus = 'pending';
    await tx.save();
    throw err;
  }
  await writeAudit(req, 'update', Payroll, payroll);
  await notifyUsers({ roles: ['accountant', 'finance_manager', 'hr_manager'], title: 'Payroll payment completed', message: `${payroll.code} has been marked as paid.`, type: 'success', href: '/payroll', metadata: { payrollId: String(payroll._id) } });
  res.json({ data: await Payroll.findById(payroll._id).populate(populate), message: 'Payroll marked as paid' });
});
