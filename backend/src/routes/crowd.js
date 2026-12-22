const express = require('express');
const { body, query } = require('express-validator');
const { predictCrowd, getCrowdHotspots } = require('../controllers/weatherCrowdController');
const { protect } = require('../middleware/auth');
const { validate } = require('../utils/http');

const router = express.Router();
router.use(protect);
router.post('/predict', validate([
  body('location').isString().trim().isLength({ min: 1, max: 100 }).withMessage('location is required.'),
  body('datetime').optional().isISO8601().withMessage('datetime is not valid.')
]), predictCrowd);
router.get('/hotspots', validate([
  query('datetime').optional().isISO8601().withMessage('datetime is not valid.')
]), getCrowdHotspots);

module.exports = router;
