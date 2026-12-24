const IORedis = require('ioredis');
const env = require('./env');

const redisConnectionOptions = {
  host: env.redis.host,
  port: env.redis.port,
  password: env.redis.password,
  maxRetriesPerRequest: null,
};

function createRedisClient() {
  return new IORedis(redisConnectionOptions);
}

const redisClient = createRedisClient();

redisClient.on('error', (err) => {
  if (env.nodeEnv !== 'test') {
    console.error('[Redis] Connection error:', err.message);
  }
});

module.exports = {
  redisConnectionOptions,
  redisClient,
  createRedisClient,
};
