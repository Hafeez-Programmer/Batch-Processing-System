const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

const SCHEMA_PATH = path.resolve(__dirname, '../../sql/schema.sql');

async function initPostgres() {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  await pool.query(schemaSql);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM users');
  if (rows[0].cnt === 0) {
    const adminHash = await bcrypt.hash('admin123', 10);
    const operatorHash = await bcrypt.hash('operator123', 10);
    await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4), ($5, $6, $7, $8)`,
      [
        'System Admin',
        'admin@batch.local',
        adminHash,
        'admin',
        'Default Operator',
        'operator@batch.local',
        operatorHash,
        'operator',
      ]
    );
  }
}

const postgresStore = {
  driver: 'postgres',
  init: initPostgres,

  async findUserByEmail(email) {
    const { rows } = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    return rows[0] || null;
  },

  async findUserById(id) {
    const { rows } = await pool.query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [id]
    );
    return rows[0] || null;
  },

  async listUsers() {
    const { rows } = await pool.query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY id ASC'
    );
    return rows;
  },

  async createUser({ name, email, passwordHash, role = 'operator' }) {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash, role]
    );
    return rows[0];
  },

  async updateUser(id, { name, role, passwordHash }) {
    const fields = [];
    const values = [];
    let idx = 1;

    if (name !== undefined) {
      fields.push(`name = $${idx++}`);
      values.push(name);
    }
    if (role !== undefined) {
      fields.push(`role = $${idx++}`);
      values.push(role);
    }
    if (passwordHash !== undefined) {
      fields.push(`password = $${idx++}`);
      values.push(passwordHash);
    }

    if (fields.length > 0) {
      values.push(id);
      await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = $${idx}`, values);
    }
    return this.findUserById(id);
  },

  async deleteUser(id) {
    const { rowCount } = await pool.query('DELETE FROM users WHERE id = $1', [id]);
    return rowCount > 0;
  },

  async createDataset({ userId, fileName, filePath, totalRows }) {
    const { rows } = await pool.query(
      `INSERT INTO datasets (user_id, file_name, file_path, total_rows)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [userId, fileName, filePath, totalRows]
    );
    return rows[0];
  },

  async findDatasetById(id) {
    const { rows } = await pool.query('SELECT * FROM datasets WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async listDatasets({ userId, isAdmin }) {
    if (isAdmin) {
      const { rows } = await pool.query(
        `SELECT d.*, u.name AS uploaded_by
         FROM datasets d
         LEFT JOIN users u ON d.user_id = u.id
         ORDER BY d.uploaded_at DESC`
      );
      return rows;
    }
    const { rows } = await pool.query(
      `SELECT d.*, u.name AS uploaded_by
       FROM datasets d
       LEFT JOIN users u ON d.user_id = u.id
       WHERE d.user_id = $1
       ORDER BY d.uploaded_at DESC`,
      [userId]
    );
    return rows;
  },

  async deleteDataset(id) {
    const { rowCount } = await pool.query('DELETE FROM datasets WHERE id = $1', [id]);
    return rowCount > 0;
  },

  async createBatch({ datasetId, chunkSize, totalJobs }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `INSERT INTO batches (dataset_id, chunk_size, total_jobs, completed_jobs, status, started_at)
         VALUES ($1, $2, $3, 0, 'running', NOW())
         RETURNING id`,
        [datasetId, chunkSize, totalJobs]
      );
      const batchId = rows[0].id;

      if (totalJobs > 0) {
        await client.query(
          `INSERT INTO batch_jobs (batch_id, chunk_index, status)
           SELECT $1, g, 'waiting' FROM generate_series(0, $2::int - 1) AS g`,
          [batchId, totalJobs]
        );
      }

      await client.query('COMMIT');
      return this.findBatchById(batchId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  async findBatchById(id) {
    const { rows } = await pool.query(
      `SELECT b.*, d.file_name, d.file_path, d.total_rows, d.user_id
       FROM batches b
       JOIN datasets d ON b.dataset_id = d.id
       WHERE b.id = $1`,
      [id]
    );
    return rows[0] || null;
  },

  async listBatches({ userId, isAdmin }) {
    const baseSql = `
      SELECT b.*, d.file_name, d.total_rows, d.user_id, u.name AS owner_name,
        (SELECT COUNT(DISTINCT worker_id)::int FROM batch_jobs bj WHERE bj.batch_id = b.id AND bj.worker_id IS NOT NULL) AS worker_count
      FROM batches b
      JOIN datasets d ON b.dataset_id = d.id
      LEFT JOIN users u ON d.user_id = u.id
    `;
    if (isAdmin) {
      const { rows } = await pool.query(`${baseSql} ORDER BY b.id DESC`);
      return rows;
    }
    const { rows } = await pool.query(`${baseSql} WHERE d.user_id = $1 ORDER BY b.id DESC`, [userId]);
    return rows;
  },

  async updateBatchStatus(batchId, status, { finished = false } = {}) {
    if (finished) {
      await pool.query('UPDATE batches SET status = $1, finished_at = NOW() WHERE id = $2', [
        status,
        batchId,
      ]);
    } else {
      await pool.query('UPDATE batches SET status = $1 WHERE id = $2', [status, batchId]);
    }
  },

  async deleteBatch(batchId) {
    const { rowCount } = await pool.query('DELETE FROM batches WHERE id = $1', [batchId]);
    return rowCount > 0;
  },

  async updateBatchJob(batchId, chunkIndex, { status, workerId, startedAt, finishedAt }) {
    const fields = ['status = $1'];
    const values = [status];
    let idx = 2;

    if (workerId !== undefined) {
      fields.push(`worker_id = $${idx++}`);
      values.push(workerId);
    }
    if (startedAt) {
      fields.push(`started_at = $${idx++}`);
      values.push(new Date(startedAt));
    }
    if (finishedAt) {
      fields.push(`finished_at = $${idx++}`);
      values.push(new Date(finishedAt));
    }

    values.push(batchId, chunkIndex);
    await pool.query(
      `UPDATE batch_jobs SET ${fields.join(', ')} WHERE batch_id = $${idx} AND chunk_index = $${idx + 1}`,
      values
    );

    if (status === 'completed') {
      await pool.query(
        `UPDATE batches SET completed_jobs = (
          SELECT COUNT(*)::int FROM batch_jobs WHERE batch_id = $1 AND status = 'completed'
        ) WHERE id = $1`,
        [batchId]
      );
    }
  },

  async listBatchJobs(batchId) {
    const { rows } = await pool.query(
      'SELECT * FROM batch_jobs WHERE batch_id = $1 ORDER BY chunk_index ASC',
      [batchId]
    );
    return rows;
  },

  async saveResult(batchId, finalResult) {
    const { rows } = await pool.query(
      `INSERT INTO results (batch_id, final_result)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (batch_id) DO UPDATE SET final_result = EXCLUDED.final_result
       RETURNING *`,
      [batchId, JSON.stringify(finalResult)]
    );
    return rows[0];
  },

  async getResultByBatchId(batchId) {
    const { rows } = await pool.query('SELECT * FROM results WHERE batch_id = $1', [batchId]);
    return rows[0] || null;
  },

  async createBenchmarkRun({ datasetId, workerCount, totalTimeSec, speedup, efficiency }) {
    const { rows } = await pool.query(
      `INSERT INTO benchmark_runs (dataset_id, worker_count, total_time_sec, speedup, efficiency)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [datasetId, workerCount, totalTimeSec, speedup, efficiency]
    );
    return rows[0];
  },

  async listBenchmarkRuns({ userId, isAdmin, datasetId }) {
    const conditions = [];
    const params = [];
    let idx = 1;

    if (!isAdmin) {
      conditions.push(`d.user_id = $${idx++}`);
      params.push(userId);
    }
    if (datasetId) {
      conditions.push(`br.dataset_id = $${idx++}`);
      params.push(datasetId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT br.*, d.file_name, d.total_rows
       FROM benchmark_runs br
       JOIN datasets d ON br.dataset_id = d.id
       ${whereClause}
       ORDER BY br.worker_count ASC, br.created_at DESC`,
      params
    );
    return rows;
  },
};

module.exports = postgresStore;
