const Equipment = require('../models/Equipment');
const Project = require('../models/Project');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const scopes = require('../utils/scopes');
const httpError = require('../utils/httpError');
const { notifyUsers } = require('../utils/notifications');
const { writeAudit } = require('../utils/audit');
const { assertExists, assertDateOrder, assertNonNegative } = require('../utils/validators');
const { assertValidId } = require('../utils/sanitize');

const checkEquipmentProjectScope = async (req, body) => {
  if (body.project) {
    await assertExists(Project, body.project, 'project');
    if (req.user.role === 'equipment_manager') {
      const assigned = await scopes.assignedProjectIds(req);
      if (!assigned.some((id) => String(id) === String(body.project))) {
        throw httpError(403, 'You can only assign equipment to your assigned projects or leave it unassigned');
      }
    }
  }
};

const base = crud(Equipment, {
  codePrefix: 'EQP',
  populate: [{ path: 'project', select: 'name code' }, { path: 'maintenanceLogs.loggedBy', select: 'name' }],
  searchFields: ['name', 'code', 'type'],
  filterFields: ['status', 'project'],
  scope: scopes.equipment,
  beforeCreate: async (req, body) => {
    if (body.project === '') delete body.project;
    await checkEquipmentProjectScope(req, body);
    assertDateOrder(body.lastMaintenance, body.nextMaintenance, 'Last maintenance date', 'Next maintenance date');
  },
  beforeUpdate: async (req, body, doc) => {
    if (body.project === '') body.project = null;
    await checkEquipmentProjectScope(req, body);
    assertDateOrder(
      body.lastMaintenance !== undefined ? body.lastMaintenance : doc.lastMaintenance,
      body.nextMaintenance !== undefined ? body.nextMaintenance : doc.nextMaintenance,
      'Last maintenance date',
      'Next maintenance date'
    );
  },
  afterCreate: async (doc) => {
    if (doc.nextMaintenance) await notifyUsers({ roles: ['equipment_manager', 'general_manager'], title: 'Equipment maintenance scheduled', message: `${doc.name} maintenance date: ${new Date(doc.nextMaintenance).toLocaleDateString()}.`, type: 'info', href: '/equipment', metadata: { equipmentId: String(doc._id) } });
  },
  afterUpdate: async (doc) => {
    if (doc.nextMaintenance) await notifyUsers({ roles: ['equipment_manager', 'general_manager'], title: 'Equipment maintenance updated', message: `${doc.name} maintenance date: ${new Date(doc.nextMaintenance).toLocaleDateString()}.`, type: 'info', href: '/equipment', metadata: { equipmentId: String(doc._id) } });
  },
});

Object.assign(exports, base);

exports.logMaintenance = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'equipment ID');
  const doc = await Equipment.findOne({ ...(await scopes.equipment(req)), _id: req.params.id });
  if (!doc) throw httpError(404, 'Equipment not found');

  const serviceDate = req.body.date ? new Date(req.body.date) : new Date();
  if (Number.isNaN(serviceDate.getTime())) throw httpError(400, 'Invalid service date');
  const nextDate = req.body.nextMaintenance ? new Date(req.body.nextMaintenance) : undefined;
  if (nextDate && Number.isNaN(nextDate.getTime())) throw httpError(400, 'Invalid next maintenance date');
  assertDateOrder(serviceDate, nextDate, 'Service date', 'Next maintenance date');
  assertNonNegative(req.body.cost, 'Maintenance cost');

  const before = doc.toObject({ depopulate: true });
  doc.lastMaintenance = serviceDate;
  if (nextDate) doc.nextMaintenance = nextDate;
  if (req.body.status && ['available', 'in_use', 'maintenance'].includes(req.body.status)) {
    doc.status = req.body.status;
  } else if (doc.status === 'maintenance') {
    doc.status = 'available';
  }
  doc.maintenanceLogs.push({
    date: serviceDate,
    type: req.body.type ? String(req.body.type).trim() : 'Scheduled Service',
    cost: Number(req.body.cost || 0),
    remarks: req.body.remarks ? String(req.body.remarks).trim() : undefined,
    nextMaintenance: nextDate,
    loggedBy: req.user._id,
  });
  await doc.save();
  await writeAudit(req, 'update', Equipment, doc, before);
  res.json({ data: await Equipment.findById(doc._id).populate([{ path: 'project', select: 'name code' }]), message: 'Maintenance service logged' });
});
