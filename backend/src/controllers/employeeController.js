const Employee = require('../models/Employee');
const Project = require('../models/Project');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const Attendance = require('../models/Attendance');
const Payroll = require('../models/Payroll');
const httpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { can } = require('../config/roles');
const { assertExists, assertNonNegative } = require('../utils/validators');
const { assertValidId } = require('../utils/sanitize');

const base = crud(Employee, {
  codePrefix: 'EMP',
  populate: [{ path: 'project', select: 'name code' }],
  searchFields: ['name', 'code', 'phone', 'designation'],
  filterFields: ['type', 'status', 'project', 'department'],
  sort: { createdAt: -1 },
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    if (body.project) await assertExists(Project, body.project, 'project');
    assertNonNegative(body.dailyWage, 'Daily wage');
    assertNonNegative(body.monthlySalary, 'Monthly salary');
  },
  beforeUpdate: async (req, body) => {
    if (body.project) await assertExists(Project, body.project, 'project');
    assertNonNegative(body.dailyWage, 'Daily wage');
    assertNonNegative(body.monthlySalary, 'Monthly salary');
  },
  beforeDelete: async (req, doc) => {
    if (await Attendance.exists({ employee: doc._id }) || await Payroll.exists({ employee: doc._id })) throw httpError(400, 'This employee has attendance or payroll history. Set the employee inactive instead of deleting.');
  },
});

Object.assign(exports, base);

exports.overview = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'employee ID');
  const scopeFilter = await scopes.projectRecords(req);
  const employee = await Employee.findOne({ ...scopeFilter, _id: req.params.id }).populate('project', 'name code location');
  if (!employee) throw httpError(404, 'Employee not found');

  const canAtt = can(req.user.role, 'attendance', 'r');
  const canPay = can(req.user.role, 'payroll', 'r');

  const [attendance, leaves, payrolls] = await Promise.all([
    canAtt ? Attendance.find({ employee: employee._id }).populate('project', 'name code').sort({ date: -1 }).limit(60) : [],
    canAtt ? Attendance.find({ employee: employee._id, status: 'leave' }).sort({ date: -1 }).limit(30) : [],
    canPay ? Payroll.find({ employee: employee._id }).sort({ year: -1, month: -1 }).limit(24) : [],
  ]);

  const stats = attendance.reduce(
    (acc, a) => {
      acc[a.status] = (acc[a.status] || 0) + 1;
      acc.overtimeHours += Number(a.overtimeHours || 0);
      return acc;
    },
    { present: 0, absent: 0, half_day: 0, leave: 0, overtimeHours: 0 }
  );

  res.json({ data: { employee, attendance, leaves, payrolls, stats } });
});
