const express = require('express');
const benchmarkController = require('../controllers/benchmark.controller');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();

router.get('/', requireAuth, benchmarkController.listBenchmarks);
router.post('/record', requireAuth, benchmarkController.recordBenchmark);

module.exports = router;
