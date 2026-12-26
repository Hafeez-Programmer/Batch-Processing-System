const { getStore } = require('../repositories/store');
const { dispatchBatchFlow } = require('../services/batchDispatcher.service');
const { listOnlineWorkers } = require('../services/workerRegistry.service');

function canAccessBatch(batch, user) {
  return user.role === 'admin' || batch.user_id === user.id;
}

async function createBatch(req, res, next) {
  try {
    const { datasetId, chunkSize } = req.body || {};
    const parsedDatasetId = Number(datasetId);
    const parsedChunkSize = Number(chunkSize);

    if (!parsedDatasetId || !parsedChunkSize || parsedChunkSize < 1) {
      return res.status(400).json({ error: 'Valid datasetId and positive chunkSize are required' });
    }

    const store = getStore();
    const dataset = await store.findDatasetById(parsedDatasetId);
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found' });
    }
    if (req.session.user.role !== 'admin' && dataset.user_id !== req.session.user.id) {
      return res.status(403).json({ error: 'Forbidden: you do not own this dataset' });
    }

    const totalJobs = Math.ceil(dataset.total_rows / parsedChunkSize);
    const batch = await store.createBatch({
      datasetId: dataset.id,
      chunkSize: parsedChunkSize,
      totalJobs,
    });

    const { flowJobId } = await dispatchBatchFlow({
      batchId: batch.id,
      datasetId: dataset.id,
      filePath: dataset.file_path,
      totalRows: dataset.total_rows,
      chunkSize: parsedChunkSize,
    });

    return res.status(201).json({
      batch,
      totalJobs,
      flowJobId,
    });
  } catch (err) {
    return next(err);
  }
}

async function listBatches(req, res, next) {
  try {
    const store = getStore();
    const isAdmin = req.session.user.role === 'admin';
    const [batches, workers] = await Promise.all([
      store.listBatches({ userId: req.session.user.id, isAdmin }),
      listOnlineWorkers(),
    ]);

    const enriched = batches.map((b) => {
      let totalTimeSec = null;
      if (b.started_at && b.finished_at) {
        totalTimeSec = Number(
          ((new Date(b.finished_at).getTime() - new Date(b.started_at).getTime()) / 1000).toFixed(2)
        );
      }
      return {
        ...b,
        total_time_sec: totalTimeSec,
      };
    });

    const summary = {
      totalBatches: enriched.length,
      runningBatches: enriched.filter((b) => b.status === 'running' || b.status === 'waiting').length,
      completedBatches: enriched.filter((b) => b.status === 'completed').length,
      failedBatches: enriched.filter((b) => b.status === 'failed').length,
      workersOnline: workers.length,
    };

    return res.json({ batches: enriched, summary });
  } catch (err) {
    return next(err);
  }
}

async function getBatchProgress(req, res, next) {
  try {
    const batchId = Number(req.params.id);
    const store = getStore();
    const batch = await store.findBatchById(batchId);
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }
    if (!canAccessBatch(batch, req.session.user)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const jobs = await store.listBatchJobs(batchId);
    const counts = {
      total: batch.total_jobs,
      completed: 0,
      running: 0,
      waiting: 0,
      failed: 0,
    };

    const formattedJobs = jobs.map((job) => {
      if (counts[job.status] !== undefined) {
        counts[job.status] += 1;
      }
      const startRow = job.chunk_index * batch.chunk_size;
      const endRow = Math.min(startRow + batch.chunk_size - 1, batch.total_rows - 1);
      const rows = Math.max(0, endRow - startRow + 1);
      let durationSec = null;
      if (job.started_at && job.finished_at) {
        durationSec = Number(
          ((new Date(job.finished_at).getTime() - new Date(job.started_at).getTime()) / 1000).toFixed(2)
        );
      }
      return {
        ...job,
        rows,
        duration_sec: durationSec,
      };
    });

    const percent = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;

    return res.json({
      batch,
      percent,
      counts,
      jobs: formattedJobs,
    });
  } catch (err) {
    return next(err);
  }
}

async function getBatchResult(req, res, next) {
  try {
    const batchId = Number(req.params.id);
    const store = getStore();
    const batch = await store.findBatchById(batchId);
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }
    if (!canAccessBatch(batch, req.session.user)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const resultRecord = await store.getResultByBatchId(batchId);
    return res.json({
      batch,
      result: resultRecord ? resultRecord.final_result : null,
    });
  } catch (err) {
    return next(err);
  }
}

async function exportBatchResultCsv(req, res, next) {
  try {
    const batchId = Number(req.params.id);
    const store = getStore();
    const batch = await store.findBatchById(batchId);
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }
    if (!canAccessBatch(batch, req.session.user)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const resultRecord = await store.getResultByBatchId(batchId);
    if (!resultRecord || !resultRecord.final_result) {
      return res.status(404).json({ error: 'Final result not available yet' });
    }

    const columns = resultRecord.final_result.columns || [];
    const header = 'column,count,sum,min,max,mean';
    const lines = columns.map(
      (c) => `${JSON.stringify(c.column)},${c.count},${c.sum},${c.min},${c.max},${c.mean}`
    );
    const csvContent = [header, ...lines].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="batch-${batchId}-result.csv"`);
    return res.send(csvContent);
  } catch (err) {
    return next(err);
  }
}

async function cancelBatch(req, res, next) {
  try {
    const batchId = Number(req.params.id);
    const store = getStore();
    const batch = await store.findBatchById(batchId);
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }
    if (!canAccessBatch(batch, req.session.user)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await store.updateBatchStatus(batchId, 'cancelled', { finished: true });
    return res.json({ message: `Batch #${batchId} cancelled` });
  } catch (err) {
    return next(err);
  }
}

async function deleteBatch(req, res, next) {
  try {
    if (req.session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can delete batches' });
    }
    const store = getStore();
    const deleted = await store.deleteBatch(Number(req.params.id));
    if (!deleted) {
      return res.status(404).json({ error: 'Batch not found' });
    }
    return res.json({ message: 'Batch deleted' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createBatch,
  listBatches,
  getBatchProgress,
  getBatchResult,
  exportBatchResultCsv,
  cancelBatch,
  deleteBatch,
};
