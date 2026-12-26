const { Pool, Client } = require('pg');
const env = require('./env');

function buildPoolConfig(databaseOverride) {
  if (env.db.connectionString && !databaseOverride) {
    return {
      connectionString: env.db.connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    };
  }
  return {
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: databaseOverride || env.db.database,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };
}

const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
  console.error('[PostgreSQL] Unexpected pool error:', err.message);
});

async function ensureDatabaseExists() {
  if (env.db.connectionString) {
    // Assume managed/URI database already exists
    const client = await pool.connect();
    client.release();
    return;
  }

  const adminClient = new Client(buildPoolConfig('postgres'));
  await adminClient.connect();
  try {
    const dbName = env.db.database;
    const { rows } = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (rows.length === 0) {
      const safeIdent = `"${dbName.replace(/"/g, '""')}"`;
      await adminClient.query(`CREATE DATABASE ${safeIdent}`);
    }
  } finally {
    await adminClient.end();
  }
}

async function checkDatabaseConnection() {
  await ensureDatabaseExists();
  const client = await pool.connect();
  client.release();
  return true;
}

module.exports = {
  pool,
  ensureDatabaseExists,
  checkDatabaseConnection,
};
