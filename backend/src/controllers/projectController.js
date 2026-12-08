const Project = require('../models/Project');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Party = require('../models/Party');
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
const AuditLog = require('../models/AuditLog');
const asyncHandler = require('../utils/asyncHandler');
const { syncTeamToUsers } = require('../utils/projectAccess');
const { assertDateOrder, assertNonNegative } = require('../utils/validators');
const { isValidId, assertValidId } = require('../utils/sanitize');

const base = crud(Project, {
  codePrefix: 'PRJ',
  populate: [
    { path: 'client', select: 'name' },
    { path: 'projectManager', select: 'name' },
    { path: 'clientUser', select: 'name' },
    { path: 'teamMembers', select: 'name role' },
  ],
  searchFields: ['name', 'code', 'location'],
  filterFields: ['status'],
  scope: scopes.projects,
  beforeDelete: async (req, doc) => {
    const checks = await Promise.all([User.exists({ assignedProjects: doc._id }), Task.exists({ project: doc._id }), SiteReport.exists({ project: doc._id }), PurchaseRequest.exists({ project: doc._id }), PurchaseOrder.exists({ project: doc._id }), Transaction.exists({ project: doc._id }), Quality.exists({ project: doc._id }), Safety.exists({ project: doc._id }), Equipment.exists({ project: doc._id }), ProjectDocument.exists({ project: doc._id }), Employee.exists({ project: doc._id }), Attendance.exists({ project: doc._id })]);
    if (checks.some(Boolean)) throw httpError(400, 'This project has linked operational or financial records. Change its status to completed/cancelled instead of deleting it.');
  },
  beforeCreate: async (req, body) => {
    assertDateOrder(body.startDate, body.endDate, 'Start date', 'End date');
    assertNonNegative(body.budget, 'Budget');
    if (body.progress !== undefined && (Number(body.progress) < 0 || Number(body.progress) > 100)) {
      throw httpError(400, 'Progress must be between 0 and 100');
    }
    if (req.user.role === 'project_manager') body.projectManager = req.user._id;
    if (body.projectManager) {
      if (!isValidId(body.projectManager)) throw httpError(400, 'Invalid Project Manager ID');
      const manager = await User.findOne({ _id: body.projectManager, role: 'project_manager', isActive: true });
      if (!manager) throw httpError(400, 'Select an active Project Manager account');
    }
    if (body.clientUser) {
      if (!isValidId(body.clientUser)) throw httpError(400, 'Invalid Client portal user ID');
      const clientUser = await User.findOne({ _id: body.clientUser, role: 'client', isActive: true });
      if (!clientUser) throw httpError(400, 'Select an active Client portal user');
    }
    if (body.client) {
      if (!isValidId(body.client)) throw httpError(400, 'Invalid Client ID');
      const client = await Party.findOne({ _id: body.client, type: 'client' });
      if (!client) throw httpError(400, 'Select a valid Client record');
    }
    if (Array.isArray(body.teamMembers)) {
      const uniqueIds = [...new Set(body.teamMembers.map(String).filter(Boolean))];
      if (uniqueIds.some((id) => !isValidId(id))) throw httpError(400, 'One or more team member IDs are invalid');
      if (uniqueIds.length) {
        const count = await User.countDocuments({ _id: { $in: uniqueIds }, isActive: true });
        if (count !== uniqueIds.length) throw httpError(400, 'One or more selected team members are invalid or inactive');
      }
      body.teamMembers = uniqueIds;
    }
  },
  beforeUpdate: async (req, body, doc) => {
    req._prevTeamIds = (doc.teamMembers || []).map(String);
    assertDateOrder(
      body.startDate !== undefined ? body.startDate : doc.startDate,
      body.endDate !== undefined ? body.endDate : doc.endDate,
      'Start date',
      'End date'
    );
    assertNonNegative(body.budget, 'Budget');
    if (body.progress !== undefined && body.progress !== null && (Number(body.progress) < 0 || Number(body.progress) > 100)) {
      throw httpError(400, 'Progress must be between 0 and 100');
    }
    if (req.user.role === 'project_manager') {
      if (body.projectManager && String(body.projectManager) !== String(req.user._id)) throw httpError(403, 'Project Managers cannot reassign project ownership');
      delete body.projectManager;
    }
    if (body.projectManager) {
      if (!isValidId(body.projectManager)) throw httpError(400, 'Invalid Project Manager ID');
      const manager = await User.findOne({ _id: body.projectManager, role: 'project_manager', isActive: true });
      if (!manager) throw httpError(400, 'Select an active Project Manager account');
    }
    if (body.clientUser) {
      if (!isValidId(body.clientUser)) throw httpError(400, 'Invalid Client portal user ID');
      const clientUser = await User.findOne({ _id: body.clientUser, role: 'client', isActive: true });
      if (!clientUser) throw httpError(400, 'Select an active Client portal user');
    }
    if (body.client) {
      if (!isValidId(body.client)) throw httpError(400, 'Invalid Client ID');
      const client = await Party.findOne({ _id: body.client, type: 'client' });
      if (!client) throw httpError(400, 'Select a valid Client record');
    }
    if (Array.isArray(body.teamMembers)) {
      const uniqueIds = [...new Set(body.teamMembers.map(String).filter(Boolean))];
      if (uniqueIds.some((id) => !isValidId(id))) throw httpError(400, 'One or more team member IDs are invalid');
      if (uniqueIds.length) {
        const count = await User.countDocuments({ _id: { $in: uniqueIds }, isActive: true });
        if (count !== uniqueIds.length) throw httpError(400, 'One or more selected team members are invalid or inactive');
      }
      body.teamMembers = uniqueIds;
    }
  },
  afterCreate: async (doc) => {
    await syncTeamToUsers(doc._id, doc.teamMembers, []);
  },
  afterUpdate: async (doc, req) => {
    await syncTeamToUsers(doc._id, doc.teamMembers, req._prevTeamIds || []);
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

Object.assign(exports, base);

exports.overview = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'project ID');
  const scopeFilter = await scopes.projects(req);
  const project = await Project.findOne({ ...scopeFilter, _id: req.params.id })
    .populate([
      { path: 'client', select: 'name phone email' },
      { path: 'projectManager', select: 'name email phone' },
      { path: 'clientUser', select: 'name email' },
      { path: 'teamMembers', select: 'name role email phone' },
    ]);
  if (!project) throw httpError(404, 'Project not found');

  const isClient = req.user.role === 'client';
  const docQuery = isClient ? { project: project._id, visibleToClient: true } : { project: project._id };
  const txQuery = isClient ? { project: project._id, type: 'income' } : { project: project._id };

  const [tasks, siteReports, transactions, documents, teamUsers, employees, activity] = await Promise.all([
    Task.find({ project: project._id }).populate('assignedTo', 'name role').sort({ startDate: 1, dueDate: 1 }).limit(100),
    SiteReport.find({ project: project._id }).populate('material', 'name unit').populate('createdBy', 'name').sort({ date: -1 }).limit(20),
    Transaction.find(txQuery).populate('party', 'name').sort({ date: -1 }).limit(50),
    ProjectDocument.find(docQuery).populate('uploadedBy', 'name').sort({ createdAt: -1 }).limit(30),
    isClient ? [] : User.find({ assignedProjects: project._id, isActive: true }).select('name role email phone'),
    isClient ? [] : Employee.find({ project: project._id, status: 'active' }).select('code name designation type'),
    isClient ? [] : AuditLog.find({ recordId: String(project._id) }).populate('actor', 'name').sort({ createdAt: -1 }).limit(20),
  ]);

  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
  const expense = isClient ? 0 : transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
  const pendingExpenses = isClient ? 0 : transactions.filter((t) => t.type === 'expense' && t.paymentStatus !== 'paid')
    .reduce((s, t) => s + Math.max(0, Number(t.amount || 0) - Number(t.paidAmount || 0)), 0);

  res.json({
    data: {
      project,
      tasks,
      siteReports,
      documents,
      teamUsers,
      employees,
      activity,
      transactions,
      finance: isClient
        ? { income }
        : {
            budget: Number(project.budget || 0),
            income,
            expense,
            remaining: Number(project.budget || 0) - expense,
            profit: income - expense,
            pendingExpenses,
          },
    },
  });
});

exports.updateMilestones = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'project ID');
  const scopeFilter = await scopes.projects(req);
  const project = await Project.findOne({ ...scopeFilter, _id: req.params.id });
  if (!project) throw httpError(404, 'Project not found');
  if (!Array.isArray(req.body.milestones)) throw httpError(400, 'Milestones must be a list');
  project.milestones = req.body.milestones.map((m) => ({
    title: String(m.title || '').trim(),
    dueDate: m.dueDate ? new Date(m.dueDate) : undefined,
    status: ['pending', 'in_progress', 'completed', 'delayed'].includes(m.status) ? m.status : 'pending',
    progress: Math.min(100, Math.max(0, Number(m.progress || 0))),
    notes: m.notes ? String(m.notes) : undefined,
  }));
  await project.save();
  res.json({ data: project.milestones, message: 'Milestones updated' });
});

exports.updateTeam = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'project ID');
  const scopeFilter = await scopes.projects(req);
  const project = await Project.findOne({ ...scopeFilter, _id: req.params.id });
  if (!project) throw httpError(404, 'Project not found');
  if (!Array.isArray(req.body.teamMembers)) throw httpError(400, 'teamMembers must be an array');
  const uniqueIds = [...new Set(req.body.teamMembers.map(String).filter(Boolean))];
  if (uniqueIds.some((id) => !isValidId(id))) throw httpError(400, 'Invalid team member ID');
  if (uniqueIds.length) {
    const count = await User.countDocuments({ _id: { $in: uniqueIds }, isActive: true });
    if (count !== uniqueIds.length) throw httpError(400, 'One or more selected users are invalid or inactive');
  }
  const previousTeamIds = (project.teamMembers || []).map(String);
  project.teamMembers = uniqueIds;
  await project.save();
  await syncTeamToUsers(project._id, uniqueIds, previousTeamIds);
  const populated = await Project.findById(project._id).populate('teamMembers', 'name role email phone');
  res.json({ data: populated.teamMembers, message: 'Project team updated' });
});