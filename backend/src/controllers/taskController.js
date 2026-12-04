const Task = require('../models/Task');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const { notifyUsers } = require('../utils/notifications');

module.exports = crud(Task, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'assignedTo', select: 'name' }],
  searchFields: ['title'],
  filterFields: ['project', 'status', 'assignedTo'],
  sort: { dueDate: 1, createdAt: -1 },
  scope: scopes.projectRecords,
  afterCreate: async (doc) => {
    if (doc.assignedTo) await notifyUsers({ userIds: [doc.assignedTo], title: 'New task assigned', message: `You were assigned: ${doc.title}`, type: 'info', href: '/tasks', metadata: { taskId: String(doc._id) } });
  },
  afterUpdate: async (doc) => {
    if (doc.assignedTo) await notifyUsers({ userIds: [doc.assignedTo], title: 'Task updated', message: `Task updated: ${doc.title}`, type: 'info', href: '/tasks', metadata: { taskId: String(doc._id) } });
  },
  beforeUpdate: async (req, body) => {
    if (body.status === 'completed') body.progress = 100;
  },
});
