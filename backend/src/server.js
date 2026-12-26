const app = require('./app');
const env = require('./config/env');
const { initStore } = require('./repositories/store');
const logger = require('./utils/logger');

async function startServer() {
  const store = await initStore();
  app.listen(env.port, () => {
    logger.info(
      `Express server running on http://localhost:${env.port} (${env.nodeEnv}, store=${store.driver})`
    );
  });
}

startServer().catch((err) => {
  logger.error(`Failed to start server: ${err.message}`);
  process.exit(1);
});
