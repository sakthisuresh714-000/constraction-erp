const Quality = require('../models/Quality');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
module.exports = crud(Quality, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'createdBy', select: 'name' }],
  searchFields: ['title', 'remarks'],
  filterFields: ['project', 'type', 'status', 'severity'],
  sort: { date: -1 },
  scope: scopes.projectRecords,
});
