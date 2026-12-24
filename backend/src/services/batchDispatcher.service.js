const {
  CHUNK_QUEUE_NAME,
  AGGREGATOR_QUEUE_NAME,
  flowProducer,
} = require('../queues/batch.queue');
const { setBatchStartTime } = require('./partialStore.service');

/**
 * Splits totalRows into chunk ranges and dispatches a BullMQ fork-join flow:
 * - Parent job: aggregator (runs only after all child chunk jobs finish)
 * - Child jobs: one per chunk
 */
async function dispatchBatchFlow({ batchId, datasetId, filePath, totalRows, chunkSize }) {
  const totalJobs = Math.ceil(totalRows / chunkSize);
  const children = [];

  for (let chunkIndex = 0; chunkIndex < totalJobs; chunkIndex += 1) {
    const startRow = chunkIndex * chunkSize;
    const endRow = Math.min(startRow + chunkSize - 1, totalRows - 1);

    children.push({
      name: `chunk-${batchId}-${chunkIndex}`,
      queueName: CHUNK_QUEUE_NAME,
      data: {
        batchId,
        datasetId,
        filePath,
        chunkIndex,
        startRow,
        endRow,
      },
    });
  }

  await setBatchStartTime(batchId, Date.now());

  const flow = await flowProducer.add({
    name: `aggregate-${batchId}`,
    queueName: AGGREGATOR_QUEUE_NAME,
    data: { batchId, datasetId, totalJobs },
    children,
  });

  return {
    totalJobs,
    flowJobId: flow.job.id,
  };
}

module.exports = {
  dispatchBatchFlow,
};
