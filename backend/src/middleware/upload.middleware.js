const fs = require('fs');
const path = require('path');
const multer = require('multer');
const env = require('../config/env');

const uploadDir = path.resolve(process.cwd(), env.upload.dir);
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

function csvFileFilter(_req, file, cb) {
  const isCsvExt = path.extname(file.originalname).toLowerCase() === '.csv';
  const isCsvMime = ['text/csv', 'application/vnd.ms-excel', 'text/plain'].includes(file.mimetype);

  if (isCsvExt || isCsvMime) {
    return cb(null, true);
  }
  const err = new Error('Only CSV files are allowed');
  err.statusCode = 400;
  return cb(err, false);
}

const uploadCsv = multer({
  storage,
  fileFilter: csvFileFilter,
  limits: {
    fileSize: env.upload.maxFileSizeMb * 1024 * 1024,
  },
});

module.exports = {
  uploadCsv,
};
