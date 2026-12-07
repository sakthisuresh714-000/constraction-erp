const httpError = require('./httpError');
const { isValidId } = require('./sanitize');

async function assertExists(Model, id, label, extraFilter = {}) {
  if (!id) return null;
  if (!isValidId(id)) throw httpError(400, `Invalid ${label}`);
  const doc = await Model.findOne({ _id: id, ...extraFilter }).select('_id');
  if (!doc) throw httpError(400, `Selected ${label} does not exist`);
  return doc;
}

function assertDateOrder(start, end, startLabel = 'Start date', endLabel = 'End date') {
  if (!start || !end) return;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime())) throw httpError(400, `Invalid ${startLabel}`);
  if (Number.isNaN(e.getTime())) throw httpError(400, `Invalid ${endLabel}`);
  if (e < s) throw httpError(400, `${endLabel} cannot be earlier than ${startLabel}`);
}

function assertNonNegative(val, label) {
  if (val === undefined || val === null || val === '') return;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) throw httpError(400, `${label} must be 0 or greater`);
}

function assertPositive(val, label) {
  const n = Number(val);
  if (!Number.isFinite(n) || !(n > 0)) throw httpError(400, `${label} must be greater than 0`);
}

module.exports = { assertExists, assertDateOrder, assertNonNegative, assertPositive };
