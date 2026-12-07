const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const httpError = require('../utils/httpError');
const { notifyUsers } = require('../utils/notifications');
const { assertExists, assertDateOrder } = require('../utils/validators');

module.exports = crud(Task, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'assignedTo', select: 'name' }, { path: 'dependencies', select: 'title status' }],
  searchFields: ['title'],
  filterFields: ['project', 'status', 'assignedTo'],
  sort: { dueDate: 1, createdAt: -1 },
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    await assertExists(Project, body.project, 'project');
    if (body.assignedTo) await assertExists(User, body.assignedTo, 'assignee', { isActive: true });
    assertDateOrder(body.startDate, body.dueDate, 'Start date', 'Due date');
    if (body.progress !== undefined && (Number(body.progress) < 0 || Number(body.progress) > 100)) {
      throw httpError(400, 'Progress must be between 0 and 100');
    }
    if (body.status === 'completed') body.progress = 100;
  },
  afterCreate: async (doc) => {
    if (doc.assignedTo) await notifyUsers({ userIds: [doc.assignedTo], title: 'New task assigned', message: `You were assigned: ${doc.title}`, type: 'info', href: '/tasks', metadata: { taskId: String(doc._id) } });
  },
  afterUpdate: async (doc) => {
    if (doc.assignedTo) await notifyUsers({ userIds: [doc.assignedTo], title: 'Task updated', message: `Task updated: ${doc.title}`, type: 'info', href: '/tasks', metadata: { taskId: String(doc._id) } });
  },
  beforeUpdate: async (req, body, doc) => {
    if (body.project) await assertExists(Project, body.project, 'project');
    if (body.assignedTo) await assertExists(User, body.assignedTo, 'assignee', { isActive: true });
    assertDateOrder(
      body.startDate !== undefined ? body.startDate : doc.startDate,
      body.dueDate !== undefined ? body.dueDate : doc.dueDate,
      'Start date',
      'Due date'
    );
    if (body.progress !== undefined && body.progress !== null && (Number(body.progress) < 0 || Number(body.progress) > 100)) {
      throw httpError(400, 'Progress must be between 0 and 100');
    }
    if (body.status === 'completed') body.progress = 100;
  },
});
