const Employee = require('../models/Employee');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const Attendance = require('../models/Attendance');
const Payroll = require('../models/Payroll');
const httpError = require('../utils/httpError');

module.exports = crud(Employee, {
  codePrefix: 'EMP',
  populate: [{ path: 'project', select: 'name code' }],
  searchFields: ['name', 'code', 'phone', 'designation'],
  filterFields: ['type', 'status', 'project', 'department'],
  sort: { createdAt: -1 },
  scope: scopes.projectRecords,
  beforeDelete: async (req, doc) => {
    if (await Attendance.exists({ employee: doc._id }) || await Payroll.exists({ employee: doc._id })) throw httpError(400, 'This employee has attendance or payroll history. Set the employee inactive instead of deleting.');
  },
});
