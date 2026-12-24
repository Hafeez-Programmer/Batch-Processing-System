// Batch controller (Phases 04 & 05: Dispatch, progress, results, cancel, export)

async function createBatch(_req, res, next) {
  try {
    // TODO (Phase 04): Insert batch + batch_jobs rows and call dispatchBatchFlow()
    return res.status(501).json({ message: 'Create batch endpoint initialized — pending Phase 04' });
  } catch (err) {
    return next(err);
  }
}

async function listBatches(_req, res, next) {
  try {
    // TODO (Phase 04/05): Query batches table
    return res.json({ batches: [] });
  } catch (err) {
    return next(err);
  }
}

async function getBatchProgress(req, res, next) {
  try {
    const { id } = req.params;
    // TODO (Phase 05): Return total, completed, running, waiting, failed counts + chunk job list
    return res.json({
      batchId: Number(id),
      status: 'waiting',
      counts: { total: 0, completed: 0, running: 0, waiting: 0, failed: 0 },
      jobs: [],
    });
  } catch (err) {
    return next(err);
  }
}

async function getBatchResult(req, res, next) {
  try {
    const { id } = req.params;
    // TODO (Phase 05): Query results table for batch_id
    return res.json({ batchId: Number(id), result: null });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createBatch,
  listBatches,
  getBatchProgress,
  getBatchResult,
};
