const multer = require('multer');

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_DOC_MIME = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  ...ALLOWED_IMAGE_MIME,
]);

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB matches biopulse-media bucket
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      const err = new Error('Only JPEG, PNG, WEBP, or GIF images are allowed.');
      err.status = 400;
      return cb(err, false);
    }
    cb(null, true);
  },
});

const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB matches file buckets
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOC_MIME.has(file.mimetype)) {
      const err = new Error('Unsupported file type. Allowed: PDF, PPT, PPTX, DOC, DOCX, XLS, XLSX, TXT, CSV, or images.');
      err.status = 400;
      return cb(err, false);
    }
    cb(null, true);
  },
});

module.exports = { uploadImage, uploadDocument, ALLOWED_IMAGE_MIME, ALLOWED_DOC_MIME };
