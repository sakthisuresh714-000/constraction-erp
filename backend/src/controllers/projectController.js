const Project = require('../models/Project');
const Transaction = require('../models/Transaction');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const Task = require('../models/Task');
const SiteReport = require('../models/SiteReport');
const PurchaseRequest = require('../models/PurchaseRequest');
const PurchaseOrder = require('../models/PurchaseOrder');
const httpError = require('../utils/httpError');
const Quality = require('../models/Quality');
const Safety = require('../models/Safety');
const Equipment = require('../models/Equipment');
const ProjectDocument = require('../models/Document');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Party = require('../models/Party');

module.exports = crud(Project, {
  codePrefix: 'PRJ',
  populate: [
    { path: 'client', select: 'name' },
    { path: 'projectManager', select: 'name' },
    { path: 'clientUser', select: 'name' },
  ],
  searchFields: ['name', 'code', 'location'],
  filterFields: ['status'],
  scope: scopes.projects,
  beforeDelete: async (req, doc) => {
    const checks = await Promise.all([User.exists({ assignedProjects: doc._id }), Task.exists({ project: doc._id }), SiteReport.exists({ project: doc._id }), PurchaseRequest.exists({ project: doc._id }), PurchaseOrder.exists({ project: doc._id }), Transaction.exists({ project: doc._id }), Quality.exists({ project: doc._id }), Safety.exists({ project: doc._id }), Equipment.exists({ project: doc._id }), ProjectDocument.exists({ project: doc._id }), Employee.exists({ project: doc._id }), Attendance.exists({ project: doc._id })]);
    if (checks.some(Boolean)) throw httpError(400, 'This project has linked operational or financial records. Change its status to completed/cancelled instead of deleting it.');
  },
  beforeCreate: async (req, body) => {
    if (req.user.role === 'project_manager') body.projectManager = req.user._id;
    if (body.projectManager) {
      const manager = await User.findOne({ _id: body.projectManager, role: 'project_manager', isActive: true });
      if (!manager) throw httpError(400, 'Select an active Project Manager account');
    }
    if (body.clientUser) {
      const clientUser = await User.findOne({ _id: body.clientUser, role: 'client', isActive: true });
      if (!clientUser) throw httpError(400, 'Select an active Client portal user');
    }
    if (body.client) {
      const client = await Party.findOne({ _id: body.client, type: 'client' });
      if (!client) throw httpError(400, 'Select a valid Client record');
    }
  },
  beforeUpdate: async (req, body) => {
    if (req.user.role === 'project_manager') {
      if (body.projectManager && String(body.projectManager) !== String(req.user._id)) throw httpError(403, 'Project Managers cannot reassign project ownership');
      delete body.projectManager;
    }
    if (body.projectManager) { const manager = await User.findOne({ _id: body.projectManager, role: 'project_manager', isActive: true }); if (!manager) throw httpError(400, 'Select an active Project Manager account'); }
    if (body.clientUser) { const clientUser = await User.findOne({ _id: body.clientUser, role: 'client', isActive: true }); if (!clientUser) throw httpError(400, 'Select an active Client portal user'); }
    if (body.client) { const client = await Party.findOne({ _id: body.client, type: 'client' }); if (!client) throw httpError(400, 'Select a valid Client record'); }
  },
  // attach money figures for each project (hidden from clients)
  decorate: async (rows, req) => {
    const ids = rows.map((r) => r._id);
    const agg = await Transaction.aggregate([
      { $match: { project: { $in: ids } } },
      { $group: { _id: { project: '$project', type: '$type' }, total: { $sum: '$amount' } } },
    ]);
    const find = (id, type) => (agg.find((a) => String(a._id.project) === String(id) && a._id.type === type) || {}).total || 0;
    rows.forEach((r) => {
      if (req.user.role === 'client') return;
      r.spent = find(r._id, 'expense');
      r.received = find(r._id, 'income');
      r.remaining = (r.budget || 0) - r.spent;
    });
    return rows;
  },
});
