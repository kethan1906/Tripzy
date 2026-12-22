/** MongoDB connection (Mongoose). */

const mongoose = require('mongoose');
const logger = require('../utils/logger');

mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));

const connectDB = async () => {
  const conn = await mongoose.connect(process.env.MONGODB_URI);
  logger.info(`MongoDB connected: ${conn.connection.host}`);
};

module.exports = connectDB;
