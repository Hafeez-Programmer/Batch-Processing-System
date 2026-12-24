const logger = require('../../utils/logger');
const { getAllPartialResults, getBatchStartTime } = require('../../services/partialStore.service');

/**
 * Reduce step (Section 10: Aggregator parent job):
 * Runs only after all child chunk jobs finish (fork-join).
 * Reads all partials from Redis, combines count/sum/min/max/mean, and persists final result.
 */
async function processAggregatorJob(job) {
  const { batchId } = job.data;
  logger.info(`[Aggregator] Reducing partial results for batch=${batchId}`);

  const partials = await getAllPartialResults(batchId);
  const startedAt = await getBatchStartTime(batchId);
  const totalTimeSec = startedAt ? (Date.now() - startedAt) / 1000 : null;

  // TODO (Phase 05): Combine column statistics across all partials and save to MySQL results table
  return {
    batchId,
    partialCount: partials.length,
    totalTimeSec,
    status: 'completed',
  };
}

module.exports = {
  processAggregatorJob,
};
