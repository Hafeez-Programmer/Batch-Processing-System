const env = require('../../config/env');
const logger = require('../../utils/logger');
const { computeChunkStats } = require('../../services/csv.service');
const { savePartialResult } = require('../../services/partialStore.service');
const { getStore } = require('../../repositories/store');

/**
 * Map step (Section 10: Chunk job):
 * Receives { batchId, datasetId, filePath, chunkIndex, startRow, endRow }
 * Reads only the assigned row range, computes count/sum/min/max per numeric column,
 * and writes partial results to Redis under batch:{id}:partials[chunkIndex]
 * (overwriting any previous attempt so retries never double-count).
 */
async function processChunkJob(job) {
  const { batchId, filePath, chunkIndex, startRow, endRow } = job.data;
  const workerId = env.worker.id;
  const store = getStore();

  const batch = await store.findBatchById(batchId);
  if (batch && batch.status === 'cancelled') {
    logger.info(`[${workerId}] Skipping cancelled batch=${batchId} chunk=${chunkIndex}`);
    return { batchId, chunkIndex, status: 'cancelled' };
  }

  const startedAt = Date.now();
  await store.updateBatchJob(batchId, chunkIndex, {
    status: 'running',
    workerId,
    startedAt,
  });

  logger.info(
    `[${workerId}] Processing batch=${batchId} chunk=${chunkIndex} rows=${startRow}-${endRow}`
  );

  try {
    const { rowsProcessed, columns } = await computeChunkStats(filePath, startRow, endRow);

    await savePartialResult(batchId, chunkIndex, {
      chunkIndex,
      startRow,
      endRow,
      rowsProcessed,
      workerId,
      columns,
    });

    const finishedAt = Date.now();
    await store.updateBatchJob(batchId, chunkIndex, {
      status: 'completed',
      workerId,
      finishedAt,
    });

    return {
      batchId,
      chunkIndex,
      rowsProcessed,
      workerId,
      durationMs: finishedAt - startedAt,
      status: 'completed',
    };
  } catch (err) {
    const isFinalAttempt = job.attemptsMade + 1 >= (job.opts.attempts || 3);
    await store.updateBatchJob(batchId, chunkIndex, {
      status: isFinalAttempt ? 'failed' : 'waiting',
      workerId,
      finishedAt: isFinalAttempt ? Date.now() : null,
    });

    if (isFinalAttempt) {
      await store.updateBatchStatus(batchId, 'failed', { finished: true });
    }
    throw err;
  }
}

module.exports = {
  processChunkJob,
};
