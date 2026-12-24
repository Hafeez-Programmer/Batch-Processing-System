const express = require('express');
const authRoutes = require('./auth.routes');
const datasetRoutes = require('./dataset.routes');
const batchRoutes = require('./batch.routes');
const benchmarkRoutes = require('./benchmark.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'distributed-batch-processing-backend',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/datasets', datasetRoutes);
router.use('/batches', batchRoutes);
router.use('/benchmarks', benchmarkRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
