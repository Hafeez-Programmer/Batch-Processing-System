const logger = require('../../utils/logger');
const { getAllPartialResults, getBatchStartTime } = require('../../services/partialStore.service');
const { getStore } = require('../../repositories/store');

/**
 * Reduce step (Section 10: Aggregator parent job):
 * Runs only after all child chunk jobs finish (fork-join).
 * Reads all partials from Redis, combines count/sum/min/max, computes mean = sum / count,
 * saves final result to the database, and marks the batch completed.
 */
async function processAggregatorJob(job) {
  const { batchId, totalJobs } = job.data;
  const store = getStore();

  const batch = await store.findBatchById(batchId);
  if (batch && (batch.status === 'cancelled' || batch.status === 'failed')) {
    logger.info(`[Aggregator] Skipping batch=${batchId} because status=${batch.status}`);
    return { batchId, status: batch.status };
  }

  logger.info(`[Aggregator] Reducing partial results for batch=${batchId}`);

  const partials = await getAllPartialResults(batchId);
  const startedAt = await getBatchStartTime(batchId);
  const totalTimeSec = startedAt ? Number(((Date.now() - startedAt) / 1000).toFixed(4)) : 0;

  const combined = {};
  let totalRowsProcessed = 0;
  const workersUsed = new Set();

  for (const { data } of partials) {
    totalRowsProcessed += data.rowsProcessed || 0;
    if (data.workerId) workersUsed.add(data.workerId);

    for (const [col, stats] of Object.entries(data.columns || {})) {
      if (!combined[col]) {
        combined[col] = {
          count: stats.count,
          sum: stats.sum,
          min: stats.min,
          max: stats.max,
        };
      } else {
        combined[col].count += stats.count;
        combined[col].sum += stats.sum;
        if (stats.min < combined[col].min) combined[col].min = stats.min;
        if (stats.max > combined[col].max) combined[col].max = stats.max;
      }
    }
  }

  const columns = Object.entries(combined).map(([column, stats]) => ({
    column,
    count: stats.count,
    sum: Number(stats.sum.toFixed(4)),
    min: Number(stats.min.toFixed(4)),
    max: Number(stats.max.toFixed(4)),
    mean: stats.count > 0 ? Number((stats.sum / stats.count).toFixed(4)) : 0,
  }));

  const finalResult = {
    batchId: Number(batchId),
    totalRowsProcessed,
    totalJobs: totalJobs || partials.length,
    workerCount: workersUsed.size,
    workers: Array.from(workersUsed),
    totalTimeSec,
    columns,
  };

  await store.saveResult(batchId, finalResult);
  await store.updateBatchStatus(batchId, 'completed', { finished: true });

  logger.info(
    `[Aggregator] Batch=${batchId} completed in ${totalTimeSec}s (${totalRowsProcessed} rows, ${workersUsed.size} worker(s))`
  );

  return finalResult;
}

module.exports = {
  processAggregatorJob,
};
