const { redisClient } = require('../config/redis');

function partialsKey(batchId) {
  return `batch:${batchId}:partials`;
}

function startedKey(batchId) {
  return `batch:${batchId}:started`;
}

async function savePartialResult(batchId, chunkIndex, partialStats) {
  await redisClient.hset(partialsKey(batchId), String(chunkIndex), JSON.stringify(partialStats));
}

async function getAllPartialResults(batchId) {
  const rawMap = await redisClient.hgetall(partialsKey(batchId));
  return Object.entries(rawMap).map(([chunkIndex, payload]) => ({
    chunkIndex: Number(chunkIndex),
    data: JSON.parse(payload),
  }));
}

async function setBatchStartTime(batchId, timestampMs = Date.now()) {
  await redisClient.set(startedKey(batchId), String(timestampMs));
}

async function getBatchStartTime(batchId) {
  const value = await redisClient.get(startedKey(batchId));
  return value ? Number(value) : null;
}

module.exports = {
  partialsKey,
  startedKey,
  savePartialResult,
  getAllPartialResults,
  setBatchStartTime,
  getBatchStartTime,
};
