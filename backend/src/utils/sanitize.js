const mongoose = require('mongoose');
const httpError = require('./httpError');

/**
 * Check whether a value is a valid 24-hex MongoDB ObjectId string.
 * Rejects objects/arrays so NoSQL operators cannot masquerade as IDs.
 */
function isValidId(value) {
  if (typeof value !== 'string' && !(value instanceof mongoose.Types.ObjectId)) return false;
  const strVal = String(value);
  return /^[a-fA-F0-9]{24}$/.test(strVal) && mongoose.isValidObjectId(strVal);
}

/**
 * Throw a 400 error when an ID parameter or reference is malformed.
 */
function assertValidId(value, label = 'record ID') {
  if (!isValidId(value)) throw httpError(400, `Invalid ${label}`);
  return String(value);
}

/**
 * Safely extract a scalar trimmed string from query/body input.
 * Returns undefined if the input is an object/array (prevents $ne/$gt injection) or blank.
 */
function safeString(value) {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

/**
 * Recursively remove MongoDB operator keys ($...) and dotted keys from plain objects.
 */
function stripOperators(value, depth = 0) {
  if (depth > 8 || value == null) return value;
  if (Array.isArray(value)) return value.map((item) => stripOperators(item, depth + 1));
  if (typeof value !== 'object' || value instanceof Date || Buffer.isBuffer(value)) return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith('$') || k.includes('.')) continue;
    out[k] = stripOperators(v, depth + 1);
  }
  return out;
}

/**
 * Express middleware that strips $ and dotted keys from req.body, req.query, and req.params.
 */
function sanitizeRequest(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = stripOperators(req.body);
  if (req.query && typeof req.query === 'object') req.query = stripOperators(req.query);
  if (req.params && typeof req.params === 'object') req.params = stripOperators(req.params);
  next();
}

module.exports = { isValidId, assertValidId, safeString, stripOperators, sanitizeRequest };
