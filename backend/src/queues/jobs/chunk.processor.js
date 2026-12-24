const logger = require('../../utils/logger');
const { savePartialResult } = require('../../services/partialStore.service');

/**
 * Map step (Section 10: Chunk job):
 * Receives { batchId, datasetId, filePath, chunkIndex, startRow, endRow }
 * Reads only the assigned row range, computes count/sum/min/max per numeric column,
 * and writes partial results to Redis under batch:{id}:partials[chunkIndex].
 */
async function processChunkJob(job) {
  const { batchId, chunkIndex, startRow, endRow } = job.data;
  logger.info(`[Chunk Worker] Processing batch=${batchId} chunk=${chunkIndex} rows=${startRow}-${endRow}`);

  // TODO (Phase 04): Stream CSV rows in [startRow, endRow] and compute column stats
  const partialStats = {
    chunkIndex,
    startRow,
    endRow,
    columns: {},
  };

  await savePartialResult(batchId, chunkIndex, partialStats);
  return { batchId, chunkIndex, status: 'completed' };
}

module.exports = {
  processChunkJob,
};
