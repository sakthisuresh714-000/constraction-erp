// Local file storage (no cloud). Files are saved in backend/uploads and only served through
// the authenticated /api/documents/:id/download route.
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const httpError = require('../utils/httpError');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.dwg', '.dxf', '.zip', '.txt'];

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ALLOWED.includes(path.extname(file.originalname).toLowerCase())
      ? cb(null, true)
      : cb(httpError(400, `File type not allowed. Allowed: ${ALLOWED.join(' ')}`)),
});

module.exports = { upload, UPLOAD_DIR };
