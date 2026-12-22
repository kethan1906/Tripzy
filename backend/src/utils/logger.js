const winston = require('winston');
const path = require('path');

const isTest = process.env.NODE_ENV === 'test';

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack }) => `${timestamp} [${level.toUpperCase()}]: ${stack || message}`)
);

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  silent: isTest,
  format: logFormat,
  transports: [new winston.transports.Console()]
});

if (!isTest) {
  const logFile = (name) => path.join(__dirname, '../../logs', name);
  logger.add(new winston.transports.File({ filename: logFile('error.log'), level: 'error' }));
  logger.add(new winston.transports.File({ filename: logFile('combined.log') }));
}

module.exports = logger;
