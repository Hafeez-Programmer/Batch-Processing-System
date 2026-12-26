const env = require('../config/env');
const { checkDatabaseConnection } = require('../config/db');
const postgresStore = require('./postgresStore');
const redisStore = require('./redisStore');
const logger = require('../utils/logger');

let activeStore = null;
let initPromise = null;

async function initStore() {
  if (activeStore) return activeStore;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const preferred = env.db.driver;

    if (preferred !== 'redis') {
      try {
        await checkDatabaseConnection();
        await postgresStore.init();
        activeStore = postgresStore;
        logger.info(
          `[Store] Connected to PostgreSQL database "${env.db.database}" at ${env.db.host}:${env.db.port}`
        );
        return activeStore;
      } catch (err) {
        if (preferred === 'postgres') {
          logger.error(
            `[Store] Failed to connect to PostgreSQL (${err.code || err.message}). Check DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME in backend/.env`
          );
          throw err;
        }
        logger.warn(
          `[Store] PostgreSQL unavailable (${err.code || err.message}) — using shared Redis store fallback.`
        );
      }
    }

    await redisStore.init();
    activeStore = redisStore;
    logger.info('[Store] Initialized shared Redis store fallback');
    return activeStore;
  })();

  return initPromise;
}

function getStore() {
  if (!activeStore) {
    throw new Error('Data store has not been initialized yet. Call initStore() first.');
  }
  return activeStore;
}

module.exports = {
  initStore,
  getStore,
};
