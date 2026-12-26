const express = require('express');
const batchController = require('../controllers/batch.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', requireAuth, batchController.listBatches);
router.post('/', requireAuth, batchController.createBatch);
router.get('/:id/progress', requireAuth, batchController.getBatchProgress);
router.get('/:id/result', requireAuth, batchController.getBatchResult);
router.get('/:id/export', requireAuth, batchController.exportBatchResultCsv);
router.post('/:id/cancel', requireAuth, batchController.cancelBatch);
router.delete('/:id', requireAuth, batchController.deleteBatch);

module.exports = router;
