const express = require('express');
const batchController = require('../controllers/batch.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', requireAuth, batchController.listBatches);
router.post('/', requireAuth, batchController.createBatch);
router.get('/:id/progress', requireAuth, batchController.getBatchProgress);
router.get('/:id/result', requireAuth, batchController.getBatchResult);

module.exports = router;
