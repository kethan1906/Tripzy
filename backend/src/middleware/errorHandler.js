/** Turns any error into a JSON response without leaking internals. */

const logger = require('../utils/logger');

// Express identifies error middleware by its four arguments.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: details[0] || 'Validation failed', details });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: `${Object.keys(err.keyValue)[0]} already exists.` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid ID format.' });
  }

  const statusCode = err.statusCode || err.status || 500;
  if (statusCode >= 500) logger.error(`${req.method} ${req.originalUrl}: ${err.stack}`);
  return res.status(statusCode).json({
    error: statusCode === 500 ? 'Internal server error' : err.message,
    ...(err.details && { details: err.details })
  });
};

module.exports = errorHandler;
