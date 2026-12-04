const fs = require('fs');
const path = require('path');
const ProjectDocument = require('../models/Document');
const crud = require('../utils/crudFactory');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const scopes = require('../utils/scopes');
const { UPLOAD_DIR } = require('../middleware/upload');

const removeFile = (name) => { if (name) fs.unlink(path.join(UPLOAD_DIR, name), () => {}); };

const base = crud(ProjectDocument, {
  populate: [{ path: 'project', select: 'name code' }, { path: 'uploadedBy', select: 'name' }],
  searchFields: ['title', 'category', 'originalName'],
  filterFields: ['project', 'category'],
  scope: scopes.documents,
  beforeCreate: async (req, body) => {
    if (!req.file) throw httpError(400, 'Please choose a file to upload');
    body.file = req.file.filename;
    body.originalName = req.file.originalname;
    body.fileSize = req.file.size;
    body.uploadedBy = req.user._id;
    if (!body.project) delete body.project;
  },
  beforeUpdate: async (req, body, doc) => {
    if (req.file) {
      removeFile(doc.file);
      body.file = req.file.filename; body.originalName = req.file.originalname; body.fileSize = req.file.size;
    } else { delete body.file; }
    if (body.project === '') body.project = null;
  },
  afterDelete: async (doc) => removeFile(doc.file),
});
Object.assign(exports, base);

// Authenticated download (files are never exposed as public static files)
exports.download = asyncHandler(async (req, res) => {
  const doc = await ProjectDocument.findOne({ ...(await scopes.documents(req)), _id: req.params.id });
  if (!doc) throw httpError(404, 'Document not found');
  const full = path.join(UPLOAD_DIR, doc.file);
  if (!fs.existsSync(full)) throw httpError(404, 'File is missing on the server');
  res.download(full, doc.originalName || doc.file);
});
