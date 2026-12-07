const asyncHandler = require('./asyncHandler');
const nextCode = require('./nextCode');
const httpError = require('./httpError');
const { writeAudit } = require('./audit');
const { notifyModuleAction } = require('./notifications');
const { assertValidId, safeString, stripOperators } = require('./sanitize');

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PROTECTED = ['_id', 'id', 'code', 'createdBy', 'createdAt', 'updatedAt', '__v'];

/**
 * Generic CRUD controller generator. Every module controller is built on top of this
 * and only adds its own business rules through hooks.
 */
module.exports = (Model, opts = {}) => {
  const {
    populate = [], searchFields = [], filterFields = [], codePrefix, scope, decorate,
    beforeCreate, afterCreate, beforeUpdate, afterUpdate, beforeDelete, afterDelete,
    sort = { createdAt: -1 },
  } = opts;

  const getScope = async (req) => (scope ? await scope(req) : {});
  const assertScopeBody = (filter, body, isCreate = false) => {
    for (const [key, expected] of Object.entries(filter || {})) {
      if (key.startsWith('$') || key === '_id') continue;
      const value = body[key];
      if (expected && Array.isArray(expected.$in)) {
        if (value === undefined && !isCreate) continue;
        if (value == null || !expected.$in.some((id) => String(id) === String(value))) {
          throw httpError(403, `You cannot create or move this record outside your assigned ${key} scope`);
        }
      } else if (value !== undefined && expected != null && String(value) !== String(expected)) {
        throw httpError(403, `You cannot change ${key} outside your assigned scope`);
      }
    }
  };

  const list = asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 100));
    const scopeFilter = await getScope(req);
    const q = { ...scopeFilter };
    filterFields.forEach((f) => {
      const requested = safeString(req.query[f]);
      if (!requested) return;
      const allowed = scopeFilter[f];
      if (allowed && Array.isArray(allowed.$in)) {
        q[f] = allowed.$in.some((id) => String(id) === requested) ? requested : { $in: [] };
      } else if (allowed !== undefined) {
        q[f] = String(allowed) === requested ? requested : { $in: [] };
      } else {
        q[f] = requested;
      }
    });
    const search = safeString(req.query.search);
    if (search && searchFields.length) {
      q.$or = searchFields.map((f) => ({ [f]: { $regex: esc(search), $options: 'i' } }));
    }
    const [docs, total] = await Promise.all([
      Model.find(q).populate(populate).sort(sort).skip((page - 1) * limit).limit(limit),
      Model.countDocuments(q),
    ]);
    let data = docs.map((d) => d.toJSON());
    if (decorate) data = await decorate(data, req);
    res.json({ data, total, page, limit });
  });

  const getOne = asyncHandler(async (req, res) => {
    assertValidId(req.params.id, `${Model.modelName} ID`);
    const doc = await Model.findOne({ ...(await getScope(req)), _id: req.params.id }).populate(populate);
    if (!doc) throw httpError(404, 'Record not found');
    let data = doc.toJSON();
    if (decorate) {
      const decorated = await decorate([data], req);
      data = decorated[0] || data;
    }
    res.json({ data });
  });

  const create = asyncHandler(async (req, res) => {
    const body = stripOperators({ ...req.body });
    PROTECTED.forEach((k) => delete body[k]);
    if (Model.schema.path('createdBy')) body.createdBy = req.user._id;
    if (codePrefix) body.code = await nextCode(Model.modelName, codePrefix);
    if (beforeCreate) await beforeCreate(req, body);
    assertScopeBody(await getScope(req), body, true);
    const doc = await Model.create(body);
    if (afterCreate) await afterCreate(doc, req);
    if (req.notificationModule) await notifyModuleAction({ module: req.notificationModule, action: 'create', doc, actorId: req.user._id });
    await writeAudit(req, 'create', Model, doc);
    res.status(201).json({ data: await Model.findById(doc._id).populate(populate) });
  });

  const update = asyncHandler(async (req, res) => {
    assertValidId(req.params.id, `${Model.modelName} ID`);
    const doc = await Model.findOne({ ...(await getScope(req)), _id: req.params.id });
    if (!doc) throw httpError(404, 'Record not found');
    const body = stripOperators({ ...req.body });
    PROTECTED.forEach((k) => delete body[k]);
    const before = doc.toObject({ depopulate: true });
    if (beforeUpdate) await beforeUpdate(req, body, doc);
    assertScopeBody(await getScope(req), body);
    doc.set(body);
    await doc.save();
    if (afterUpdate) await afterUpdate(doc, req);
    if (req.notificationModule) await notifyModuleAction({ module: req.notificationModule, action: 'update', doc, actorId: req.user._id });
    await writeAudit(req, 'update', Model, doc, before);
    res.json({ data: await Model.findById(doc._id).populate(populate) });
  });

  const remove = asyncHandler(async (req, res) => {
    assertValidId(req.params.id, `${Model.modelName} ID`);
    const doc = await Model.findOne({ ...(await getScope(req)), _id: req.params.id });
    if (!doc) throw httpError(404, 'Record not found');
    if (beforeDelete) await beforeDelete(req, doc);
    await doc.deleteOne();
    if (afterDelete) await afterDelete(doc, req);
    if (req.notificationModule) await notifyModuleAction({ module: req.notificationModule, action: 'delete', doc, actorId: req.user._id });
    await writeAudit(req, 'delete', Model, doc);
    res.json({ message: 'Deleted successfully' });
  });

  return { list, getOne, create, update, remove };
};
