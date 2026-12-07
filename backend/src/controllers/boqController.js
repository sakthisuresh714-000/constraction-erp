const Boq = require('../models/Boq');
const Project = require('../models/Project');
const Transaction = require('../models/Transaction');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const nextCode = require('../utils/nextCode');
const scopes = require('../utils/scopes');
const { writeAudit } = require('../utils/audit');
const { notifyUsers } = require('../utils/notifications');
const { assertExists, assertPositive, assertNonNegative } = require('../utils/validators');
const { assertValidId } = require('../utils/sanitize');

function validateItems(items) {
  if (!Array.isArray(items) || !items.length) throw httpError(400, 'Add at least one BOQ line item');
  for (const it of items) {
    if (!it.description || !String(it.description).trim()) throw httpError(400, 'Every BOQ item requires a description');
    assertPositive(it.quantity, 'BOQ item quantity');
    assertNonNegative(it.rate, 'BOQ item rate');
  }
}

const base = crud(Boq, {
  codePrefix: 'BOQ',
  populate: [{ path: 'project', select: 'name code budget' }, { path: 'approvedBy', select: 'name' }, { path: 'createdBy', select: 'name' }],
  searchFields: ['code', 'title', 'notes'],
  filterFields: ['project', 'status'],
  sort: { createdAt: -1 },
  scope: scopes.projectRecords,
  beforeCreate: async (req, body) => {
    delete body.status;
    delete body.approvedBy;
    delete body.revision;
    delete body.parentBoq;
    await assertExists(Project, body.project, 'project');
    validateItems(body.items);
  },
  beforeUpdate: async (req, body, doc) => {
    if (doc.status === 'revised') throw httpError(400, 'Superseded BOQ revisions cannot be edited. Edit the latest revision.');
    if (body.project) await assertExists(Project, body.project, 'project');
    if (body.items !== undefined) {
      if (doc.status === 'approved' && !body.status) {
        throw httpError(400, 'Approved BOQ items are locked. Create a revision to modify quantities or rates.');
      }
      validateItems(body.items);
    }
    if (body.status !== undefined) {
      if (doc.status === 'draft' && body.status === 'approved') {
        body.approvedBy = req.user._id;
      } else if (body.status !== doc.status) {
        throw httpError(400, 'Invalid BOQ status transition');
      }
    }
  },
  afterUpdate: async (doc) => {
    if (doc.status === 'approved') {
      await notifyUsers({ roles: ['project_manager', 'finance_manager'], title: 'BOQ Approved', message: `${doc.code} (${doc.title}) v${doc.revision} approved.`, type: 'success', href: '/boq', metadata: { boqId: String(doc._id) } });
    }
  },
});

Object.assign(exports, base);

// Create a new BOQ revision from an existing BOQ
exports.revise = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'BOQ ID');
  const scopeFilter = await scopes.projectRecords(req);
  const current = await Boq.findOne({ ...scopeFilter, _id: req.params.id });
  if (!current) throw httpError(404, 'BOQ not found');
  if (current.status === 'revised') throw httpError(400, 'This BOQ is already superseded by a newer revision');

  const items = Array.isArray(req.body.items) && req.body.items.length
    ? req.body.items
    : current.items.map((it) => ({
        description: it.description,
        unit: it.unit,
        quantity: it.quantity,
        rate: it.rate,
      }));
  validateItems(items);

  const nextRev = Number(current.revision || 1) + 1;
  const revDoc = await Boq.create({
    code: await nextCode('Boq', 'BOQ'),
    project: current.project,
    title: req.body.title ? String(req.body.title).trim() : current.title,
    revision: nextRev,
    parentBoq: current._id,
    status: 'draft',
    items,
    notes: req.body.notes ?? current.notes,
    createdBy: req.user._id,
  });

  current.status = 'revised';
  await current.save();
  await writeAudit(req, 'create', Boq, revDoc);
  res.status(201).json({
    data: await Boq.findById(revDoc._id).populate([{ path: 'project', select: 'name code budget' }]),
    message: `Revision v${nextRev} (${revDoc.code}) created`,
  });
});

// Cost Estimation vs Project Budget vs Actual Expenses
exports.budgetComparison = asyncHandler(async (req, res) => {
  assertValidId(req.params.projectId, 'project ID');
  const projScope = await scopes.projects(req);
  const project = await Project.findOne({ ...projScope, _id: req.params.projectId }).select('name code budget status');
  if (!project) throw httpError(404, 'Project not found');

  const [boqs, spentAgg] = await Promise.all([
    Boq.find({ project: project._id, status: { $ne: 'revised' } }).sort({ revision: -1 }),
    Transaction.aggregate([
      { $match: { project: project._id, type: 'expense' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  const boqEstimated = boqs.reduce((s, b) => s + Number(b.estimatedTotal || 0), 0);
  const actualSpent = spentAgg[0]?.total || 0;
  res.json({
    data: {
      project,
      budget: Number(project.budget || 0),
      boqEstimated,
      actualSpent,
      varianceFromBudget: Number(project.budget || 0) - actualSpent,
      varianceFromBoq: boqEstimated - actualSpent,
      activeBoqs: boqs,
    },
  });
});
