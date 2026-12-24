const { Queue, FlowProducer } = require('bullmq');
const { redisConnectionOptions } = require('../config/redis');

const CHUNK_QUEUE_NAME = 'batch-chunks';
const AGGREGATOR_QUEUE_NAME = 'batch-aggregator';

const chunkQueue = new Queue(CHUNK_QUEUE_NAME, {
  connection: redisConnectionOptions,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
  },
});

const aggregatorQueue = new Queue(AGGREGATOR_QUEUE_NAME, {
  connection: redisConnectionOptions,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
  },
});

const flowProducer = new FlowProducer({
  connection: redisConnectionOptions,
});

module.exports = {
  CHUNK_QUEUE_NAME,
  AGGREGATOR_QUEUE_NAME,
  chunkQueue,
  aggregatorQueue,
  flowProducer,
};
