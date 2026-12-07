const fs = require('fs');
const path = require('path');
const ProjectDocument = require('../models/Document');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const scopes = require('../utils/scopes');
const { UPLOAD_DIR, verifyMagicBytes } = require('../middleware/upload');
const { assertValidId } = require('../utils/sanitize');

const UPLOAD_ROOT = path.resolve(UPLOAD_DIR);
const removeFile = (name) => {
  if (!name) return;
  const target = path.resolve(UPLOAD_ROOT, path.basename(name));
  if (target.startsWith(UPLOAD_ROOT + path.sep)) fs.unlink(target, () => {});
};

const base = crud(ProjectDocument, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'uploadedBy', select: 'name' }],
  searchFields: ['title', 'category', 'originalName'],
  filterFields: ['project', 'category'],
  scope: scopes.documents,
  beforeCreate: async (req, body) => {
    if (!req.file) throw httpError(400, 'Please choose a file to upload');
    if (!verifyMagicBytes(req.file.path, req.file.originalname)) {
      throw httpError(400, 'Uploaded file content does not match its file extension');
    }
    body.file = req.file.filename;
    body.originalName = req.file.originalname;
    body.fileSize = req.file.size;
    body.uploadedBy = req.user._id;
    if (!body.project) delete body.project;
  },
  beforeUpdate: async (req, body, doc) => {
    if (req.file) {
      if (!verifyMagicBytes(req.file.path, req.file.originalname)) {
        throw httpError(400, 'Uploaded file content does not match its file extension');
      }
      req._oldFile = doc.file;
      body.file = req.file.filename;
      body.originalName = req.file.originalname;
      body.fileSize = req.file.size;
    } else {
      delete body.file;
    }
    if (body.project === '') body.project = null;
  },
  afterUpdate: async (doc, req) => {
    if (req._oldFile && req._oldFile !== doc.file) removeFile(req._oldFile);
  },
  afterDelete: async (doc) => removeFile(doc.file),
});
Object.assign(exports, base);

// Authenticated download (files are never exposed as public static files)
exports.download = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'document ID');
  const doc = await ProjectDocument.findOne({ ...(await scopes.documents(req)), _id: req.params.id });
  if (!doc) throw httpError(404, 'Document not found');
  const full = path.resolve(UPLOAD_ROOT, path.basename(doc.file));
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) throw httpError(403, 'Invalid file path');
  if (!fs.existsSync(full)) throw httpError(404, 'File is missing on the server');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(full, doc.originalName || path.basename(doc.file));
});
