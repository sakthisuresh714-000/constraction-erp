const PurchaseRequest = require('../models/PurchaseRequest');
const Project = require('../models/Project');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const httpError = require('../utils/httpError');
const Material = require('../models/Material');
const { notifyUsers } = require('../utils/notifications');
const { assertExists, assertPositive } = require('../utils/validators');

const populate = [
  { path: 'project', select: 'name code' },
  { path: 'material', select: 'name unit' },
  { path: 'items.material', select: 'name unit' },
  { path: 'createdBy', select: 'name' },
];

async function normalizePrItems(body) {
  if (Array.isArray(body.items) && body.items.length > 0) {
    for (const item of body.items) {
      assertPositive(item.quantity, 'Item quantity');
      await assertExists(Material, item.material, 'material', { isActive: { $ne: false } });
    }
    body.material = body.items[0].material;
    body.quantity = body.items.reduce((s, it) => s + Number(it.quantity || 0), 0);
  }
}

module.exports = crud(PurchaseRequest, {
  codePrefix: 'PR',
  populate,
  searchFields: ['code', 'note'],
  filterFields: ['project', 'status'],
  scope: scopes.projectRecords,
  afterCreate: async (doc) => {
    await notifyUsers({ roles: ['purchase_manager'], title: 'New purchase request', message: `A purchase request (${doc.code}) needs review.`, type: 'warning', href: '/purchase-requests', metadata: { purchaseRequestId: String(doc._id) } });
  },
  beforeCreate: async (req, body) => {
    delete body.status; delete body.approvedBy;
    await assertExists(Project, body.project, 'project');
    await normalizePrItems(body);
    assertPositive(body.quantity, 'Quantity');
    await assertExists(Material, body.material, 'material', { isActive: { $ne: false } });
  },
  beforeUpdate: async (req, body, doc) => {
    req._previousStatus = doc.status;
    if (body.project) await assertExists(Project, body.project, 'project');
    if (body.items !== undefined) await normalizePrItems(body);
    if (body.quantity !== undefined) assertPositive(body.quantity, 'Quantity');
    if (body.material) await assertExists(Material, body.material, 'material', { isActive: { $ne: false } });
    if (body.status !== undefined) {
      if (doc.status !== 'pending' || !['approved', 'rejected'].includes(body.status)) throw httpError(400, 'Purchase request status can only move from Pending to Approved or Rejected.');
      body.approvedBy = req.user._id;
    } else if (doc.status !== 'pending' && ['quantity', 'material', 'project', 'requiredBy'].some((key) => body[key] !== undefined)) {
      throw httpError(400, 'Only pending purchase requests can be edited.');
    }
  },
  afterUpdate: async (doc, req) => {
    if (req._previousStatus !== doc.status && doc.createdBy) await notifyUsers({ userIds: [doc.createdBy], title: 'Purchase request status updated', message: `${doc.code} is now ${doc.status}.`, type: doc.status === 'approved' ? 'success' : 'warning', href: '/purchase-requests', metadata: { purchaseRequestId: String(doc._id) } });
  },
});
