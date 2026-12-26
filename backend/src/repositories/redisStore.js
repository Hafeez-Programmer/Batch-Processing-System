const bcrypt = require('bcryptjs');
const { redisClient } = require('../config/redis');

const KEYS = {
  userSeq: 'db:seq:users',
  datasetSeq: 'db:seq:datasets',
  batchSeq: 'db:seq:batches',
  jobSeq: 'db:seq:batch_jobs',
  resultSeq: 'db:seq:results',
  benchmarkSeq: 'db:seq:benchmark_runs',
  users: 'db:users',
  datasets: 'db:datasets',
  batches: 'db:batches',
  results: 'db:results',
  benchmarks: 'db:benchmark_runs',
  batchJobs: (batchId) => `db:batch_jobs:${batchId}`,
};

async function readHashAll(key) {
  const raw = await redisClient.hgetall(key);
  return Object.values(raw).map((v) => JSON.parse(v));
}

const redisStore = {
  driver: 'redis-fallback',

  async init() {
    const existing = await readHashAll(KEYS.users);
    if (existing.length === 0) {
      const adminHash = await bcrypt.hash('admin123', 10);
      const operatorHash = await bcrypt.hash('operator123', 10);
      await this.createUser({
        name: 'System Admin',
        email: 'admin@batch.local',
        passwordHash: adminHash,
        role: 'admin',
      });
      await this.createUser({
        name: 'Default Operator',
        email: 'operator@batch.local',
        passwordHash: operatorHash,
        role: 'operator',
      });
    }
  },

  async findUserByEmail(email) {
    const users = await readHashAll(KEYS.users);
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
  },

  async findUserById(id) {
    const raw = await redisClient.hget(KEYS.users, String(id));
    if (!raw) return null;
    const { password: _pw, ...safe } = JSON.parse(raw);
    return safe;
  },

  async listUsers() {
    const users = await readHashAll(KEYS.users);
    return users
      .map(({ password: _pw, ...safe }) => safe)
      .sort((a, b) => a.id - b.id);
  },

  async createUser({ name, email, passwordHash, role = 'operator' }) {
    const existing = await this.findUserByEmail(email);
    if (existing) {
      const err = new Error('Email already exists');
      err.statusCode = 409;
      throw err;
    }
    const id = await redisClient.incr(KEYS.userSeq);
    const user = {
      id,
      name,
      email,
      password: passwordHash,
      role,
      created_at: new Date().toISOString(),
    };
    await redisClient.hset(KEYS.users, String(id), JSON.stringify(user));
    const { password: _pw, ...safe } = user;
    return safe;
  },

  async updateUser(id, { name, role, passwordHash }) {
    const raw = await redisClient.hget(KEYS.users, String(id));
    if (!raw) return null;
    const user = JSON.parse(raw);
    if (name !== undefined) user.name = name;
    if (role !== undefined) user.role = role;
    if (passwordHash !== undefined) user.password = passwordHash;
    await redisClient.hset(KEYS.users, String(id), JSON.stringify(user));
    const { password: _pw, ...safe } = user;
    return safe;
  },

  async deleteUser(id) {
    const removed = await redisClient.hdel(KEYS.users, String(id));
    return removed > 0;
  },

  async createDataset({ userId, fileName, filePath, totalRows }) {
    const id = await redisClient.incr(KEYS.datasetSeq);
    const dataset = {
      id,
      user_id: Number(userId),
      file_name: fileName,
      file_path: filePath,
      total_rows: Number(totalRows),
      uploaded_at: new Date().toISOString(),
    };
    await redisClient.hset(KEYS.datasets, String(id), JSON.stringify(dataset));
    return dataset;
  },

  async findDatasetById(id) {
    const raw = await redisClient.hget(KEYS.datasets, String(id));
    return raw ? JSON.parse(raw) : null;
  },

  async listDatasets({ userId, isAdmin }) {
    const [datasets, users] = await Promise.all([readHashAll(KEYS.datasets), this.listUsers()]);
    const userMap = new Map(users.map((u) => [u.id, u.name]));
    return datasets
      .filter((d) => isAdmin || d.user_id === Number(userId))
      .map((d) => ({ ...d, uploaded_by: userMap.get(d.user_id) || 'Unknown' }))
      .sort((a, b) => new Date(b.uploaded_at) - new Date(a.uploaded_at));
  },

  async deleteDataset(id) {
    const removed = await redisClient.hdel(KEYS.datasets, String(id));
    return removed > 0;
  },

  async createBatch({ datasetId, chunkSize, totalJobs }) {
    const id = await redisClient.incr(KEYS.batchSeq);
    const batch = {
      id,
      dataset_id: Number(datasetId),
      chunk_size: Number(chunkSize),
      total_jobs: Number(totalJobs),
      completed_jobs: 0,
      status: 'running',
      started_at: new Date().toISOString(),
      finished_at: null,
    };
    await redisClient.hset(KEYS.batches, String(id), JSON.stringify(batch));

    if (totalJobs > 0) {
      const pipeline = redisClient.pipeline();
      for (let i = 0; i < totalJobs; i += 1) {
        const job = {
          id: i + 1,
          batch_id: id,
          chunk_index: i,
          status: 'waiting',
          worker_id: null,
          started_at: null,
          finished_at: null,
        };
        pipeline.hset(KEYS.batchJobs(id), String(i), JSON.stringify(job));
      }
      await pipeline.exec();
    }

    return this.findBatchById(id);
  },

  async findBatchById(id) {
    const raw = await redisClient.hget(KEYS.batches, String(id));
    if (!raw) return null;
    const batch = JSON.parse(raw);
    const dataset = await this.findDatasetById(batch.dataset_id);
    return {
      ...batch,
      file_name: dataset?.file_name || 'unknown.csv',
      file_path: dataset?.file_path || '',
      total_rows: dataset?.total_rows || 0,
      user_id: dataset?.user_id || null,
    };
  },

  async listBatches({ userId, isAdmin }) {
    const [batches, datasets, users] = await Promise.all([
      readHashAll(KEYS.batches),
      readHashAll(KEYS.datasets),
      this.listUsers(),
    ]);
    const datasetMap = new Map(datasets.map((d) => [d.id, d]));
    const userMap = new Map(users.map((u) => [u.id, u.name]));

    const enriched = await Promise.all(
      batches.map(async (b) => {
        const ds = datasetMap.get(b.dataset_id);
        const jobs = await this.listBatchJobs(b.id);
        const workers = new Set(jobs.map((j) => j.worker_id).filter(Boolean));
        return {
          ...b,
          file_name: ds?.file_name || 'unknown.csv',
          total_rows: ds?.total_rows || 0,
          user_id: ds?.user_id || null,
          owner_name: userMap.get(ds?.user_id) || 'Unknown',
          worker_count: workers.size,
        };
      })
    );

    return enriched
      .filter((b) => isAdmin || b.user_id === Number(userId))
      .sort((a, b) => b.id - a.id);
  },

  async updateBatchStatus(batchId, status, { finished = false } = {}) {
    const raw = await redisClient.hget(KEYS.batches, String(batchId));
    if (!raw) return;
    const batch = JSON.parse(raw);
    batch.status = status;
    if (finished) {
      batch.finished_at = new Date().toISOString();
    }
    await redisClient.hset(KEYS.batches, String(batchId), JSON.stringify(batch));
  },

  async deleteBatch(batchId) {
    const removed = await redisClient.hdel(KEYS.batches, String(batchId));
    await redisClient.del(KEYS.batchJobs(batchId));
    await redisClient.hdel(KEYS.results, String(batchId));
    return removed > 0;
  },

  async updateBatchJob(batchId, chunkIndex, { status, workerId, startedAt, finishedAt }) {
    const key = KEYS.batchJobs(batchId);
    const raw = await redisClient.hget(key, String(chunkIndex));
    const job = raw
      ? JSON.parse(raw)
      : {
          id: Number(chunkIndex) + 1,
          batch_id: Number(batchId),
          chunk_index: Number(chunkIndex),
          status: 'waiting',
          worker_id: null,
          started_at: null,
          finished_at: null,
        };

    job.status = status;
    if (workerId !== undefined) job.worker_id = workerId;
    if (startedAt) job.started_at = new Date(startedAt).toISOString();
    if (finishedAt) job.finished_at = new Date(finishedAt).toISOString();

    await redisClient.hset(key, String(chunkIndex), JSON.stringify(job));

    if (status === 'completed') {
      const jobs = await readHashAll(key);
      const completedCount = jobs.filter((j) => j.status === 'completed').length;
      const batchRaw = await redisClient.hget(KEYS.batches, String(batchId));
      if (batchRaw) {
        const batch = JSON.parse(batchRaw);
        batch.completed_jobs = completedCount;
        await redisClient.hset(KEYS.batches, String(batchId), JSON.stringify(batch));
      }
    }
  },

  async listBatchJobs(batchId) {
    const jobs = await readHashAll(KEYS.batchJobs(batchId));
    return jobs.sort((a, b) => a.chunk_index - b.chunk_index);
  },

  async saveResult(batchId, finalResult) {
    const id = await redisClient.incr(KEYS.resultSeq);
    const record = {
      id,
      batch_id: Number(batchId),
      final_result: finalResult,
      created_at: new Date().toISOString(),
    };
    await redisClient.hset(KEYS.results, String(batchId), JSON.stringify(record));
    return record;
  },

  async getResultByBatchId(batchId) {
    const raw = await redisClient.hget(KEYS.results, String(batchId));
    return raw ? JSON.parse(raw) : null;
  },

  async createBenchmarkRun({ datasetId, workerCount, totalTimeSec, speedup, efficiency }) {
    const id = await redisClient.incr(KEYS.benchmarkSeq);
    const run = {
      id,
      dataset_id: Number(datasetId),
      worker_count: Number(workerCount),
      total_time_sec: Number(totalTimeSec),
      speedup: speedup !== null ? Number(speedup) : null,
      efficiency: efficiency !== null ? Number(efficiency) : null,
      created_at: new Date().toISOString(),
    };
    await redisClient.hset(KEYS.benchmarks, String(id), JSON.stringify(run));
    return run;
  },

  async listBenchmarkRuns({ userId, isAdmin, datasetId }) {
    const [runs, datasets] = await Promise.all([readHashAll(KEYS.benchmarks), readHashAll(KEYS.datasets)]);
    const datasetMap = new Map(datasets.map((d) => [d.id, d]));

    return runs
      .map((r) => {
        const ds = datasetMap.get(r.dataset_id);
        return {
          ...r,
          file_name: ds?.file_name || 'unknown.csv',
          total_rows: ds?.total_rows || 0,
          user_id: ds?.user_id || null,
        };
      })
      .filter((r) => (isAdmin || r.user_id === Number(userId)) && (!datasetId || r.dataset_id === Number(datasetId)))
      .sort((a, b) => a.worker_count - b.worker_count || new Date(b.created_at) - new Date(a.created_at));
  },
};

module.exports = redisStore;
