const Quality = require('../models/Quality');
const Project = require('../models/Project');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const { assertExists } = require('../utils/validators');

module.exports = crud(Quality, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'createdBy', select: 'name' }],
  searchFields: ['title', 'remarks'],
  filterFields: ['project', 'type', 'status', 'severity'],
  sort: { date: -1 },
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => { await assertExists(Project, body.project, 'project'); },
  beforeUpdate: async (req, body) => { if (body.project) await assertExists(Project, body.project, 'project'); },
});
