const StockMovement = require('../models/StockMovement');
const Project = require('../models/Project');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { moveStock } = require('../utils/inventory');
const scopes = require('../utils/scopes');
const { writeAudit } = require('../utils/audit');
const { notifyModuleAction } = require('../utils/notifications');
const { assertExists } = require('../utils/validators');
const { assertValidId } = require('../utils/sanitize');

const populate = [{ path: 'material', select: 'name unit' }, { path: 'project', select: 'name code' }, { path: 'createdBy', select: 'name' }];
const base = crud(StockMovement, { populate, searchFields: ['reference', 'note'], filterFields: ['material', 'project', 'type'], sort: { date: -1, createdAt: -1 }, scope: scopes.projectRecords });

exports.list = base.list;
exports.getOne = base.getOne;

// Manual inward / outward entry. Stock is changed atomically in moveStock().
exports.create = asyncHandler(async (req, res) => {
  const { material, project, type, quantity, reference, note } = req.body;
  if (!material) throw httpError(400, 'Material is required');
  assertValidId(material, 'material ID');
  if (project) await assertExists(Project, project, 'project');
  const allowed = await scopes.projectRecords(req);
  if (allowed.project?.$in) {
    if (!project || !allowed.project.$in.some((id) => String(id) === String(project))) throw httpError(403, 'Select one of your assigned projects for this stock movement');
  }
  const mv = await moveStock({ material, project: project || undefined, type, quantity, reference, note, userId: req.user._id });
  await mv.populate(populate);
  await writeAudit(req, 'create', StockMovement, mv);
  await notifyModuleAction({ module: 'stock', action: 'create', doc: mv, actorId: req.user._id });
  res.status(201).json({ data: mv });
});

// Site-wise inventory balance aggregated from StockMovement ledger
exports.siteInventory = asyncHandler(async (req, res) => {
  const scopeFilter = await scopes.projectRecords(req);
  const match = { ...scopeFilter, project: scopeFilter.project || { $ne: null } };
  if (req.query.project) {
    assertValidId(req.query.project, 'project ID');
    if (scopeFilter.project?.$in) {
      match.project = scopeFilter.project.$in.some((id) => String(id) === String(req.query.project))
        ? req.query.project
        : { $in: [] };
    } else {
      match.project = req.query.project;
    }
  }
  const agg = await StockMovement.aggregate([
    { $match: match },
    {
      $group: {
        _id: { project: '$project', material: '$material' },
        inward: { $sum: { $cond: [{ $eq: ['$type', 'IN'] }, '$quantity', 0] } },
        outward: { $sum: { $cond: [{ $eq: ['$type', 'OUT'] }, '$quantity', 0] } },
        lastMoved: { $max: '$date' },
      },
    },
    { $lookup: { from: 'projects', localField: '_id.project', foreignField: '_id', as: 'proj' } },
    { $lookup: { from: 'materials', localField: '_id.material', foreignField: '_id', as: 'mat' } },
    { $sort: { lastMoved: -1 } },
  ]);
  const data = agg.map((r) => ({
    project: r.proj[0] ? { _id: r.proj[0]._id, name: r.proj[0].name, code: r.proj[0].code } : null,
    material: r.mat[0] ? { _id: r.mat[0]._id, name: r.mat[0].name, unit: r.mat[0].unit, rate: r.mat[0].rate } : null,
    inward: r.inward,
    outward: r.outward,
    balance: Math.round((r.inward - r.outward) * 100) / 100,
    lastMoved: r.lastMoved,
  }));
  res.json({ data });
});
