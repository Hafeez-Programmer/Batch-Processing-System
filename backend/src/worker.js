const { Worker } = require('bullmq');
const env = require('./config/env');
const { redisConnectionOptions } = require('./config/redis');
const { CHUNK_QUEUE_NAME, AGGREGATOR_QUEUE_NAME } = require('./queues/batch.queue');
const { processChunkJob } = require('./queues/jobs/chunk.processor');
const { processAggregatorJob } = require('./queues/jobs/aggregator.processor');
const logger = require('./utils/logger');

const chunkWorker = new Worker(CHUNK_QUEUE_NAME, processChunkJob, {
  connection: redisConnectionOptions,
  concurrency: env.worker.concurrency,
});

const aggregatorWorker = new Worker(AGGREGATOR_QUEUE_NAME, processAggregatorJob, {
  connection: redisConnectionOptions,
  concurrency: 1,
});

chunkWorker.on('completed', (job) => {
  logger.info(`[${env.worker.id}] Completed chunk job ${job.id}`);
});

chunkWorker.on('failed', (job, err) => {
  logger.error(`[${env.worker.id}] Failed chunk job ${job?.id}: ${err.message}`);
});

aggregatorWorker.on('completed', (job) => {
  logger.info(`[${env.worker.id}] Completed aggregator job ${job.id}`);
});

aggregatorWorker.on('failed', (job, err) => {
  logger.error(`[${env.worker.id}] Failed aggregator job ${job?.id}: ${err.message}`);
});

logger.info(
  `Worker "${env.worker.id}" listening on queues "${CHUNK_QUEUE_NAME}" (concurrency=${env.worker.concurrency}) and "${AGGREGATOR_QUEUE_NAME}"`
);

async function shutdown() {
  logger.info(`Shutting down worker "${env.worker.id}"...`);
  await Promise.all([chunkWorker.close(), aggregatorWorker.close()]);
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
