const User = require('../models/User');
const crud = require('../utils/crudFactory');
const httpError = require('../utils/httpError');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Attendance = require('../models/Attendance');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const { notifyUsers } = require('../utils/notifications');

async function validateAssignedProjects(ids = []) {
  if (!Array.isArray(ids)) throw httpError(400, 'Assigned projects must be a list');
  if (!ids.length) return;
  const count = await Project.countDocuments({ _id: { $in: ids } });
  if (count !== ids.length) throw httpError(400, 'One or more assigned projects do not exist');
}

module.exports = crud(User, {
  searchFields: ['name', 'email'],
  filterFields: ['role', 'isActive'],
  beforeCreate: async (req, body) => { await validateAssignedProjects(body.assignedProjects || []); },
  beforeUpdate: async (req, body, doc) => {
    if (body.assignedProjects !== undefined) await validateAssignedProjects(body.assignedProjects);
    req._previousAssignedProjects = (doc.assignedProjects || []).map(String).sort().join(',');
    if (!body.password) delete body.password; // blank = keep old password
    const isSelf = String(doc._id) === String(req.user._id);
    if (isSelf && ((body.role && body.role !== doc.role) || body.isActive === false || body.isActive === 'false')) {
      throw httpError(400, 'You cannot change your own role or disable your own account');
    }
  },
  afterCreate: async (doc) => {
    if (doc.assignedProjects?.length) await notifyUsers({ userIds: [doc._id], title: 'Projects assigned', message: `You have been assigned to ${doc.assignedProjects.length} project(s).`, type: 'info', href: '/projects' });
  },
  afterUpdate: async (doc, req) => {
    const current = (doc.assignedProjects || []).map(String).sort().join(',');
    if (current !== req._previousAssignedProjects && doc.assignedProjects?.length) await notifyUsers({ userIds: [doc._id], title: 'Project assignments updated', message: `Your project assignments have been updated.`, type: 'info', href: '/projects' });
  },
  beforeDelete: async (req, doc) => {
    if (String(doc._id) === String(req.user._id)) throw httpError(400, 'You cannot delete your own account');
    const [projects, tasks, attendance, notifications, auditLogs] = await Promise.all([
      Project.exists({ $or: [{ projectManager: doc._id }, { clientUser: doc._id }] }),
      Task.exists({ assignedTo: doc._id }),
      Attendance.exists({ createdBy: doc._id }),
      Notification.exists({ recipient: doc._id }),
      AuditLog.exists({ actor: doc._id }),
    ]);
    if (projects || tasks || attendance || notifications || auditLogs) throw httpError(400, 'This user is linked to operational records. Deactivate the account instead of deleting it.');
  },
});
