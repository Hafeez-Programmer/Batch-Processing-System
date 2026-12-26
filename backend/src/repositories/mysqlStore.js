const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const env = require('../config/env');
const mysql = require('mysql2/promise');

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('operator', 'admin') NOT NULL DEFAULT 'operator',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS datasets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    total_rows INT NOT NULL DEFAULT 0,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_datasets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS batches (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dataset_id INT NOT NULL,
    chunk_size INT NOT NULL,
    total_jobs INT NOT NULL DEFAULT 0,
    completed_jobs INT NOT NULL DEFAULT 0,
    status ENUM('waiting', 'running', 'completed', 'failed', 'cancelled') NOT NULL DEFAULT 'waiting',
    started_at DATETIME NULL,
    finished_at DATETIME NULL,
    CONSTRAINT fk_batches_dataset FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS batch_jobs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    batch_id INT NOT NULL,
    chunk_index INT NOT NULL,
    status ENUM('waiting', 'running', 'completed', 'failed') NOT NULL DEFAULT 'waiting',
    worker_id VARCHAR(100) NULL,
    started_at DATETIME NULL,
    finished_at DATETIME NULL,
    UNIQUE KEY uq_batch_chunk (batch_id, chunk_index),
    CONSTRAINT fk_batch_jobs_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    batch_id INT NOT NULL UNIQUE,
    final_result JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_results_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS benchmark_runs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dataset_id INT NOT NULL,
    worker_count INT NOT NULL,
    total_time_sec DECIMAL(10, 4) NOT NULL,
    speedup DECIMAL(10, 4) NULL,
    efficiency DECIMAL(10, 4) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_benchmarks_dataset FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
  )`,
];

async function initMysql() {
  const adminConn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
  });
  await adminConn.query(`CREATE DATABASE IF NOT EXISTS \`${env.db.database}\``);
  await adminConn.end();

  for (const sql of SCHEMA_STATEMENTS) {
    await pool.query(sql);
  }

  const [existing] = await pool.query('SELECT COUNT(*) AS cnt FROM users');
  if (existing[0].cnt === 0) {
    const adminHash = await bcrypt.hash('admin123', 10);
    const operatorHash = await bcrypt.hash('operator123', 10);
    await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?), (?, ?, ?, ?)',
      ['System Admin', 'admin@batch.local', adminHash, 'admin', 'Default Operator', 'operator@batch.local', operatorHash, 'operator']
    );
  }
}

const mysqlStore = {
  driver: 'mysql',
  init: initMysql,

  async findUserByEmail(email) {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  },

  async findUserById(id) {
    const [rows] = await pool.query('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async listUsers() {
    const [rows] = await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY id ASC');
    return rows;
  },

  async createUser({ name, email, passwordHash, role = 'operator' }) {
    const [res] = await pool.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, passwordHash, role]
    );
    return this.findUserById(res.insertId);
  },

  async updateUser(id, { name, role, passwordHash }) {
    const fields = [];
    const values = [];
    if (name !== undefined) {
      fields.push('name = ?');
      values.push(name);
    }
    if (role !== undefined) {
      fields.push('role = ?');
      values.push(role);
    }
    if (passwordHash !== undefined) {
      fields.push('password = ?');
      values.push(passwordHash);
    }
    if (fields.length > 0) {
      values.push(id);
      await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    }
    return this.findUserById(id);
  },

  async deleteUser(id) {
    const [res] = await pool.query('DELETE FROM users WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },

  async createDataset({ userId, fileName, filePath, totalRows }) {
    const [res] = await pool.query(
      'INSERT INTO datasets (user_id, file_name, file_path, total_rows) VALUES (?, ?, ?, ?)',
      [userId, fileName, filePath, totalRows]
    );
    return this.findDatasetById(res.insertId);
  },

  async findDatasetById(id) {
    const [rows] = await pool.query('SELECT * FROM datasets WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async listDatasets({ userId, isAdmin }) {
    if (isAdmin) {
      const [rows] = await pool.query(
        `SELECT d.*, u.name AS uploaded_by FROM datasets d
         LEFT JOIN users u ON d.user_id = u.id
         ORDER BY d.uploaded_at DESC`
      );
      return rows;
    }
    const [rows] = await pool.query(
      `SELECT d.*, u.name AS uploaded_by FROM datasets d
       LEFT JOIN users u ON d.user_id = u.id
       WHERE d.user_id = ?
       ORDER BY d.uploaded_at DESC`,
      [userId]
    );
    return rows;
  },

  async deleteDataset(id) {
    const [res] = await pool.query('DELETE FROM datasets WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },

  async createBatch({ datasetId, chunkSize, totalJobs }) {
    const [res] = await pool.query(
      `INSERT INTO batches (dataset_id, chunk_size, total_jobs, completed_jobs, status, started_at)
       VALUES (?, ?, ?, 0, 'running', NOW())`,
      [datasetId, chunkSize, totalJobs]
    );
    const batchId = res.insertId;
    if (totalJobs > 0) {
      const values = [];
      for (let i = 0; i < totalJobs; i += 1) {
        values.push([batchId, i, 'waiting']);
      }
      await pool.query('INSERT INTO batch_jobs (batch_id, chunk_index, status) VALUES ?', [values]);
    }
    return this.findBatchById(batchId);
  },

  async findBatchById(id) {
    const [rows] = await pool.query(
      `SELECT b.*, d.file_name, d.file_path, d.total_rows, d.user_id
       FROM batches b
       JOIN datasets d ON b.dataset_id = d.id
       WHERE b.id = ?`,
      [id]
    );
    return rows[0] || null;
  },

  async listBatches({ userId, isAdmin }) {
    const baseSql = `
      SELECT b.*, d.file_name, d.total_rows, d.user_id, u.name AS owner_name,
        (SELECT COUNT(DISTINCT worker_id) FROM batch_jobs bj WHERE bj.batch_id = b.id AND bj.worker_id IS NOT NULL) AS worker_count
      FROM batches b
      JOIN datasets d ON b.dataset_id = d.id
      LEFT JOIN users u ON d.user_id = u.id
    `;
    if (isAdmin) {
      const [rows] = await pool.query(`${baseSql} ORDER BY b.id DESC`);
      return rows;
    }
    const [rows] = await pool.query(`${baseSql} WHERE d.user_id = ? ORDER BY b.id DESC`, [userId]);
    return rows;
  },

  async updateBatchStatus(batchId, status, { finished = false } = {}) {
    if (finished) {
      await pool.query('UPDATE batches SET status = ?, finished_at = NOW() WHERE id = ?', [status, batchId]);
    } else {
      await pool.query('UPDATE batches SET status = ? WHERE id = ?', [status, batchId]);
    }
  },

  async deleteBatch(batchId) {
    const [res] = await pool.query('DELETE FROM batches WHERE id = ?', [batchId]);
    return res.affectedRows > 0;
  },

  async updateBatchJob(batchId, chunkIndex, { status, workerId, startedAt, finishedAt }) {
    const fields = ['status = ?'];
    const values = [status];
    if (workerId !== undefined) {
      fields.push('worker_id = ?');
      values.push(workerId);
    }
    if (startedAt) {
      fields.push('started_at = ?');
      values.push(new Date(startedAt));
    }
    if (finishedAt) {
      fields.push('finished_at = ?');
      values.push(new Date(finishedAt));
    }
    values.push(batchId, chunkIndex);
    await pool.query(`UPDATE batch_jobs SET ${fields.join(', ')} WHERE batch_id = ? AND chunk_index = ?`, values);

    if (status === 'completed') {
      await pool.query(
        `UPDATE batches SET completed_jobs = (
          SELECT COUNT(*) FROM batch_jobs WHERE batch_id = ? AND status = 'completed'
        ) WHERE id = ?`,
        [batchId, batchId]
      );
    }
  },

  async listBatchJobs(batchId) {
    const [rows] = await pool.query(
      'SELECT * FROM batch_jobs WHERE batch_id = ? ORDER BY chunk_index ASC',
      [batchId]
    );
    return rows;
  },

  async saveResult(batchId, finalResult) {
    const payload = JSON.stringify(finalResult);
    await pool.query(
      `INSERT INTO results (batch_id, final_result) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE final_result = VALUES(final_result)`,
      [batchId, payload]
    );
    return this.getResultByBatchId(batchId);
  },

  async getResultByBatchId(batchId) {
    const [rows] = await pool.query('SELECT * FROM results WHERE batch_id = ?', [batchId]);
    if (!rows[0]) return null;
    const row = rows[0];
    return {
      ...row,
      final_result: typeof row.final_result === 'string' ? JSON.parse(row.final_result) : row.final_result,
    };
  },

  async createBenchmarkRun({ datasetId, workerCount, totalTimeSec, speedup, efficiency }) {
    const [res] = await pool.query(
      `INSERT INTO benchmark_runs (dataset_id, worker_count, total_time_sec, speedup, efficiency)
       VALUES (?, ?, ?, ?, ?)`,
      [datasetId, workerCount, totalTimeSec, speedup, efficiency]
    );
    const [rows] = await pool.query('SELECT * FROM benchmark_runs WHERE id = ?', [res.insertId]);
    return rows[0];
  },

  async listBenchmarkRuns({ userId, isAdmin, datasetId }) {
    const conditions = [];
    const params = [];
    if (!isAdmin) {
      conditions.push('d.user_id = ?');
      params.push(userId);
    }
    if (datasetId) {
      conditions.push('br.dataset_id = ?');
      params.push(datasetId);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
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

module.exports = mysqlStore;
