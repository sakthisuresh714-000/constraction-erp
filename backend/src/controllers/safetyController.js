const Safety = require('../models/Safety');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const { notifyUsers } = require('../utils/notifications');
module.exports = crud(Safety, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'createdBy', select: 'name' }],
  searchFields: ['title', 'description'],
  filterFields: ['project', 'type', 'status', 'severity'],
  sort: { date: -1 },
  scope: scopes.projectRecords,
  afterCreate: async (doc) => {
    if (doc.type === 'incident') await notifyUsers({ roles: ['safety_officer', 'general_manager'], title: 'Safety incident reported', message: doc.title, type: doc.severity === 'high' ? 'danger' : 'warning', href: '/safety', metadata: { safetyId: String(doc._id) } });
  },
});
