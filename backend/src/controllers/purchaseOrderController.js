const PurchaseOrder = require('../models/PurchaseOrder');
const Project = require('../models/Project');
const Transaction = require('../models/Transaction');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { moveStock } = require('../utils/inventory');
const scopes = require('../utils/scopes');
const PurchaseRequest = require('../models/PurchaseRequest');
const { notifyUsers } = require('../utils/notifications');
const Party = require('../models/Party');
const Material = require('../models/Material');
const { writeAudit } = require('../utils/audit');
const { assertExists, assertPositive, assertNonNegative } = require('../utils/validators');
const { assertValidId } = require('../utils/sanitize');

const populate = [
  { path: 'project', select: 'name code location' },
  { path: 'vendor', select: 'name phone email gstin address' },
  { path: 'material', select: 'name unit' },
  { path: 'items.material', select: 'name unit' },
  { path: 'grns.receivedBy', select: 'name' },
];

async function normalizePoItems(body) {
  if (Array.isArray(body.items) && body.items.length > 0) {
    for (const item of body.items) {
      assertPositive(item.quantity, 'Item quantity');
      assertPositive(item.rate, 'Item rate');
      assertNonNegative(item.gstPercent, 'Item GST %');
      assertNonNegative(item.discountPercent, 'Item discount %');
      await assertExists(Material, item.material, 'material', { isActive: { $ne: false } });
    }
    body.material = body.items[0].material;
    body.quantity = body.items.reduce((s, it) => s + Number(it.quantity || 0), 0);
    body.rate = Number(body.items[0].rate || 0);
  }
}

const base = crud(PurchaseOrder, {
  codePrefix: 'PO',
  populate,
  searchFields: ['code', 'note'],
  filterFields: ['project', 'vendor', 'status'],
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    delete body.status; delete body.receivedQty; delete body.amount; delete body.grns;
    await assertExists(Project, body.project, 'project');
    await normalizePoItems(body);
    assertPositive(body.quantity, 'Quantity');
    assertPositive(body.rate, 'Purchase rate');
    assertNonNegative(body.gstPercent, 'GST %');
    assertNonNegative(body.discountPercent, 'Discount %');
    assertNonNegative(body.freightCharges, 'Freight charges');
    assertNonNegative(body.otherCharges, 'Other charges');
    await assertExists(Party, body.vendor, 'vendor', { type: 'vendor' });
    await assertExists(Material, body.material, 'material', { isActive: { $ne: false } });
  },
  beforeUpdate: async (req, body, doc) => {
    if (body.project) await assertExists(Project, body.project, 'project');
    if (body.items !== undefined && doc.receivedQty === 0) await normalizePoItems(body);
    if (body.quantity !== undefined) assertPositive(body.quantity, 'Quantity');
    if (body.rate !== undefined) assertPositive(body.rate, 'Purchase rate');
    assertNonNegative(body.gstPercent, 'GST %');
    assertNonNegative(body.discountPercent, 'Discount %');
    assertNonNegative(body.freightCharges, 'Freight charges');
    assertNonNegative(body.otherCharges, 'Other charges');
    if (body.vendor) await assertExists(Party, body.vendor, 'vendor', { type: 'vendor' });
    if (body.material) await assertExists(Material, body.material, 'material', { isActive: { $ne: false } });
    // Once any quantity is received, commercial terms are immutable.
    if (doc.receivedQty > 0) {
      delete body.quantity; delete body.rate; delete body.material; delete body.vendor; delete body.project;
      delete body.items; delete body.gstPercent; delete body.discountPercent; delete body.freightCharges; delete body.otherCharges;
    }
    if (body.status !== undefined) {
      const allowed = doc.status === 'draft' ? ['approved', 'cancelled'] : doc.status === 'approved' ? ['cancelled'] : [];
      if (!allowed.includes(body.status)) throw httpError(400, 'Purchase order status can only be changed through the approval or goods-received workflow.');
      if (body.status === 'cancelled' && doc.receivedQty > 0) throw httpError(400, 'A partially received purchase order cannot be cancelled.');
    }
    if (body.receivedQty !== undefined) delete body.receivedQty;
    if (body.amount !== undefined) delete body.amount;
    if (body.grns !== undefined) delete body.grns;
  },
  beforeDelete: async (req, doc) => {
    if (doc.receivedQty > 0) throw httpError(400, 'Cannot delete a purchase order after goods were received');
  },
});
Object.assign(exports, base);

/**
 * GRN with reservation + compensation. A compare-and-set update reserves the
 * quantity first so two concurrent requests cannot receive the same balance.
 */
exports.receive = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'purchase order ID');
  const po = await PurchaseOrder.findOne({ ...(await scopes.projectRecords(req)), _id: req.params.id });
  if (!po) throw httpError(404, 'Purchase order not found');
  if (!['approved', 'partially_received'].includes(po.status)) {
    throw httpError(400, 'Purchase order must be approved before receiving goods');
  }

  const oldReceived = Number(po.receivedQty || 0);
  const remaining = Number(po.quantity) - oldReceived;
  const qty = Number(req.body.quantity ?? remaining);
  if (!Number.isFinite(qty) || !(qty > 0) || qty > remaining) {
    throw httpError(400, `Quantity must be greater than 0 and no more than ${remaining}`);
  }

  const nextReceived = oldReceived + qty;
  const nextStatus = nextReceived >= Number(po.quantity) ? 'received' : 'partially_received';
  const grnNumber = `${po.code}-GRN-${(po.grns?.length || 0) + 1}`;
  const grnEntry = {
    grnNumber,
    receivedDate: new Date(),
    quantity: qty,
    remarks: req.body.remarks ? String(req.body.remarks).slice(0, 300) : undefined,
    receivedBy: req.user._id,
  };
  const reserved = await PurchaseOrder.findOneAndUpdate(
    { _id: po._id, receivedQty: oldReceived, status: { $in: ['approved', 'partially_received'] } },
    { $set: { receivedQty: nextReceived, status: nextStatus }, $push: { grns: grnEntry } },
    { new: true }
  );
  if (!reserved) throw httpError(409, 'This purchase order was updated by another user. Refresh and try again.');

  // Proportional payable value including GST/discount/freight when applicable
  const effectiveUnitCost = Number(po.quantity) > 0 && Number(po.amount) > 0 ? Number(po.amount) / Number(po.quantity) : Number(po.rate);
  const payableAmount = Math.round(qty * effectiveUnitCost * 100) / 100;

  let movement = null;
  let transaction = null;
  try {
    // Create the payable first. If inventory posting fails, this is removed.
    transaction = await Transaction.create({
      project: po.project, type: 'expense', category: 'Material Purchase', amount: payableAmount,
      party: po.vendor, paymentStatus: 'pending', reference: grnNumber, sourceType: 'purchase_order', sourceId: po._id,
      description: `Goods received against ${po.code} (${grnNumber})`, createdBy: req.user._id,
    });
    movement = await moveStock({
      material: po.material, project: po.project, type: 'IN', quantity: qty,
      reference: grnNumber, note: `Goods received (${qty} of ${po.quantity})`, userId: req.user._id,
    });
  } catch (err) {
    // The stock helper compensates its balance if the ledger write fails.
    await PurchaseOrder.updateOne({ _id: po._id, receivedQty: nextReceived }, {
      $set: { receivedQty: oldReceived, status: po.status },
      $pull: { grns: { grnNumber } },
    });
    if (transaction) await Transaction.deleteOne({ _id: transaction._id });
    throw err;
  }

  const updatedPurchaseOrder = await PurchaseOrder.findById(po._id);
  await writeAudit(req, 'update', PurchaseOrder, updatedPurchaseOrder, po);
  if (po.purchaseRequest) {
    const request = await PurchaseRequest.findById(po.purchaseRequest).select('createdBy code');
    if (request?.createdBy) await notifyUsers({ userIds: [request.createdBy], title: 'Purchase goods received', message: `${po.code}: ${qty} units received.`, type: 'success', href: '/purchase-orders', metadata: { purchaseOrderId: String(po._id) } });
  }
  res.json({ data: await PurchaseOrder.findById(po._id).populate(populate), message: 'Goods received, stock and finance updated' });
});
