const { Worker } = require('bullmq');
const env = require('./config/env');
const { redisConnectionOptions } = require('./config/redis');
const { CHUNK_QUEUE_NAME, AGGREGATOR_QUEUE_NAME } = require('./queues/batch.queue');
const { processChunkJob } = require('./queues/jobs/chunk.processor');
const { processAggregatorJob } = require('./queues/jobs/aggregator.processor');
const { initStore } = require('./repositories/store');
const { sendWorkerHeartbeat, removeWorkerHeartbeat } = require('./services/workerRegistry.service');
const logger = require('./utils/logger');

async function startWorker() {
  await initStore();

  let activeJobs = 0;

  const chunkWorker = new Worker(
    CHUNK_QUEUE_NAME,
    async (job) => {
      activeJobs += 1;
      try {
        return await processChunkJob(job);
      } finally {
        activeJobs = Math.max(0, activeJobs - 1);
      }
    },
    {
      connection: redisConnectionOptions,
      concurrency: env.worker.concurrency,
    }
  );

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

  await sendWorkerHeartbeat({
    workerId: env.worker.id,
    concurrency: env.worker.concurrency,
    activeJobs,
  });

  const heartbeatTimer = setInterval(() => {
    sendWorkerHeartbeat({
      workerId: env.worker.id,
      concurrency: env.worker.concurrency,
      activeJobs,
    }).catch((err) => logger.warn(`Heartbeat error: ${err.message}`));
  }, 5000);

  logger.info(
    `Worker "${env.worker.id}" listening on queues "${CHUNK_QUEUE_NAME}" (concurrency=${env.worker.concurrency}) and "${AGGREGATOR_QUEUE_NAME}"`
  );

  async function shutdown() {
    logger.info(`Shutting down worker "${env.worker.id}"...`);
    clearInterval(heartbeatTimer);
    await Promise.all([
      chunkWorker.close(),
      aggregatorWorker.close(),
      removeWorkerHeartbeat(env.worker.id),
    ]);
    process.exit(0);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startWorker().catch((err) => {
  logger.error(`Worker failed to start: ${err.message}`);
  process.exit(1);
});
