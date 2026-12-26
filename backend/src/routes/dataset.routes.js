const express = require('express');
const datasetController = require('../controllers/dataset.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { uploadCsv } = require('../middleware/upload.middleware');

const router = express.Router();

router.get('/', requireAuth, datasetController.listDatasets);
router.post('/upload', requireAuth, uploadCsv.single('file'), datasetController.uploadDataset);
router.delete('/:id', requireAuth, datasetController.deleteDataset);

module.exports = router;
