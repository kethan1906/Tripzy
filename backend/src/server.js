/** Entry point: checks configuration, connects to MongoDB, then starts HTTP and the alert schedule. */

require('dotenv').config();
const cron = require('node-cron');
const app = require('./app');
const connectDB = require('./config/database');
const logger = require('./utils/logger');
const { generateAllAlerts } = require('./services/alertService');

const start = async () => {
  const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}. See .env.example.`);

  await connectDB();
  const port = process.env.PORT || 5000;
  app.listen(port, () => logger.info(`Tripzy API listening on port ${port}`));

  cron.schedule('5 * * * *', () => {
    generateAllAlerts().catch((err) => logger.error(`Alert job failed: ${err.message}`));
  });
};

start().catch((err) => {
  logger.error(err.message);
  process.exitCode = 1;
});
