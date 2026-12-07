const Project = require('../models/Project');
const PurchaseRequest = require('../models/PurchaseRequest');

const PROJECT_SCOPED_ROLES = ['project_manager', 'site_engineer', 'supervisor', 'contractor', 'safety_officer', 'quality_officer', 'equipment_manager'];

const clientProjectIds = async (req) => {
  const rows = await Project.find({ clientUser: req.user._id }).select('_id');
  return rows.map((r) => r._id);
};

const projectManagerProjectIds = async (req) => {
  const rows = await Project.find({ $or: [{ projectManager: req.user._id }, { _id: { $in: req.user.assignedProjects || [] } }] }).select('_id');
  return rows.map((r) => r._id);
};

const assignedProjectIds = async (req) => {
  if (req.user.role === 'client') return clientProjectIds(req);
  if (req.user.role === 'project_manager') return projectManagerProjectIds(req);
  return Array.isArray(req.user.assignedProjects) ? req.user.assignedProjects : [];
};

const projects = async (req) => {
  if (req.user.role === 'client') return { clientUser: req.user._id };
  if (req.user.role === 'project_manager') return { _id: { $in: await projectManagerProjectIds(req) } };
  if (PROJECT_SCOPED_ROLES.includes(req.user.role)) return { _id: { $in: await assignedProjectIds(req) } };
  return {};
};

const projectRecords = async (req) => {
  if (req.user.role === 'client') return { project: { $in: await clientProjectIds(req) } };
  if (PROJECT_SCOPED_ROLES.includes(req.user.role)) return { project: { $in: await assignedProjectIds(req) } };
  return {};
};

const transactions = async (req) => {
  if (req.user.role === 'client') return { type: 'income', project: { $in: await clientProjectIds(req) } };
  if (PROJECT_SCOPED_ROLES.includes(req.user.role)) return { project: { $in: await assignedProjectIds(req) } };
  return {};
};

const documents = async (req) => {
  if (req.user.role === 'client') return { visibleToClient: true, project: { $in: await clientProjectIds(req) } };
  if (PROJECT_SCOPED_ROLES.includes(req.user.role)) return { project: { $in: await assignedProjectIds(req) } };
  return {};
};

const quotations = async (req) => {
  if (req.user.role === 'client') return { purchaseRequest: { $in: [] } };
  if (PROJECT_SCOPED_ROLES.includes(req.user.role)) {
    const ids = await assignedProjectIds(req);
    const requests = await PurchaseRequest.find({ project: { $in: ids } }).select('_id');
    return { purchaseRequest: { $in: requests.map((r) => r._id) } };
  }
  return {};
};

const equipment = async (req) => {
  if (req.user.role === 'equipment_manager') {
    const ids = await assignedProjectIds(req);
    return {
      $or: [
        { project: null },
        { project: { $exists: false } },
        ...(ids.length ? [{ project: { $in: ids } }] : []),
      ],
    };
  }
  return projectRecords(req);
};

module.exports = { PROJECT_SCOPED_ROLES, projects, projectRecords, transactions, documents, quotations, equipment, clientProjectIds, projectManagerProjectIds, assignedProjectIds };
