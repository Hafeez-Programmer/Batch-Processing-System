const os = require('os');
const { redisClient } = require('../config/redis');

const WORKER_HEARTBEAT_PREFIX = 'workers:heartbeat:';
const WORKER_TTL_SEC = 15;

async function sendWorkerHeartbeat({ workerId, concurrency, activeJobs = 0 }) {
  const payload = {
    workerId,
    concurrency,
    activeJobs,
    pid: process.pid,
    hostname: os.hostname(),
    lastSeen: new Date().toISOString(),
  };
  await redisClient.set(
    `${WORKER_HEARTBEAT_PREFIX}${workerId}`,
    JSON.stringify(payload),
    'EX',
    WORKER_TTL_SEC
  );
  return payload;
}

async function removeWorkerHeartbeat(workerId) {
  await redisClient.del(`${WORKER_HEARTBEAT_PREFIX}${workerId}`);
}

async function listOnlineWorkers() {
  const keys = await redisClient.keys(`${WORKER_HEARTBEAT_PREFIX}*`);
  if (!keys.length) return [];
  const rawValues = await redisClient.mget(keys);
  return rawValues
    .filter(Boolean)
    .map((val) => JSON.parse(val))
    .sort((a, b) => a.workerId.localeCompare(b.workerId));
}

module.exports = {
  sendWorkerHeartbeat,
  removeWorkerHeartbeat,
  listOnlineWorkers,
};
