const PurchaseRequest = require('../models/PurchaseRequest');
const crud = require('../utils/crudFactory');
const scopes = require('../utils/scopes');
const httpError = require('../utils/httpError');
const Material = require('../models/Material');
const { notifyUsers } = require('../utils/notifications');

module.exports = crud(PurchaseRequest, {
  codePrefix: 'PR',
  populate: [{ path: 'project', select: 'name code' }, { path: 'material', select: 'name unit' }, { path: 'createdBy', select: 'name' }],
  searchFields: ['code', 'note'],
  filterFields: ['project', 'status'],
  scope: scopes.projectRecords,
  afterCreate: async (doc) => {
    await notifyUsers({ roles: ['purchase_manager'], title: 'New purchase request', message: `A purchase request (${doc.code}) needs review.`, type: 'warning', href: '/purchase-requests', metadata: { purchaseRequestId: String(doc._id) } });
  },
  beforeCreate: async (req, body) => {
    delete body.status; delete body.approvedBy;
    const material = await Material.findOne({ _id: body.material, isActive: { $ne: false } });
    if (!material) throw httpError(400, 'Select an active material');
  },
  beforeUpdate: async (req, body, doc) => {
    req._previousStatus = doc.status;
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
