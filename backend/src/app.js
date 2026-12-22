/** Express application. Kept separate from server.js so tests can load it without a port or database. */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const isTest = process.env.NODE_ENV === 'test';

// Behind the bundled Nginx proxy, rate limits must use the client's address, not the proxy's.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000' }));
app.use(express.json({ limit: '1mb' }));
if (!isTest) app.use(morgan('dev'));

const limiter = (windowMs, max) => rateLimit({
  windowMs, max, standardHeaders: true, legacyHeaders: false, skip: () => isTest,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter(
  parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  parseInt(process.env.RATE_LIMIT_MAX, 10) || 1000
));
// Password guessing gets a much smaller allowance than ordinary use.
app.use(['/api/auth/login', '/api/auth/register'], limiter(15 * 60 * 1000, 20));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'tripzy-backend' });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/destinations', require('./routes/destinations'));
app.use('/api/trips', require('./routes/trips'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/itinerary', require('./routes/itinerary'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/weather', require('./routes/weather'));
app.use('/api/crowd', require('./routes/crowd'));
app.use('/api/groups', require('./routes/groups'));
app.use('/api/livetrip', require('./routes/livetrip'));

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(errorHandler);

module.exports = app;
