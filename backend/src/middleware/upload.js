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

const ALLOWED_MIMES = {
  '.pdf': ['application/pdf'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
  '.doc': ['application/msword', 'application/octet-stream'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'],
  '.xls': ['application/vnd.ms-excel', 'application/octet-stream'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
  '.csv': ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
  '.dwg': ['application/acad', 'application/x-acad', 'application/dwg', 'image/vnd.dwg', 'application/octet-stream'],
  '.dxf': ['application/dxf', 'image/vnd.dxf', 'text/plain', 'application/octet-stream'],
  '.zip': ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
  '.txt': ['text/plain'],
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED.includes(ext)) {
      return cb(httpError(400, `File type not allowed. Allowed: ${ALLOWED.join(' ')}`));
    }
    const allowedMimes = ALLOWED_MIMES[ext] || [];
    if (file.mimetype && allowedMimes.length && !allowedMimes.includes(file.mimetype.toLowerCase())) {
      return cb(httpError(400, 'File MIME type does not match its extension'));
    }
    return cb(null, true);
  },
});

function verifyMagicBytes(filePath, originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    if (bytesRead === 0) return false;
    const head = buf.subarray(0, bytesRead);
    if (ext === '.pdf') return head.subarray(0, 5).toString('ascii') === '%PDF-';
    if (ext === '.png') return head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    if (ext === '.jpg' || ext === '.jpeg') return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (ext === '.webp') return head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WEBP';
    if (['.zip', '.docx', '.xlsx'].includes(ext)) return head[0] === 0x50 && head[1] === 0x4b;
    if (['.doc', '.xls'].includes(ext)) return head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;
    return true;
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { upload, UPLOAD_DIR, verifyMagicBytes };
