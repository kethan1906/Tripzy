const express = require('express');
const { query } = require('express-validator');
const { getCurrentWeather, getForecast } = require('../controllers/weatherCrowdController');
const { protect } = require('../middleware/auth');
const { validate } = require('../utils/http');

const router = express.Router();
const place = validate([
  query('city').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('city is not valid.'),
  query('lat').optional().isFloat({ min: -90, max: 90 }).withMessage('lat is not valid.'),
  query('lon').optional().isFloat({ min: -180, max: 180 }).withMessage('lon is not valid.')
]);
router.use(protect);
router.get('/current', place, getCurrentWeather);
router.get('/forecast', place, getForecast);

module.exports = router;
