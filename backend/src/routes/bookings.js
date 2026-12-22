const express = require('express');
const { body } = require('express-validator');
const { searchOffers, getBookings, createBooking, getBooking, cancelBooking, getBookingSummary } = require('../controllers/bookingController');
const { protect } = require('../middleware/auth');
const { validate } = require('../utils/http');
const { SEARCH_TYPES } = require('../services/searchService');

const router = express.Router();
router.use(protect);
router.get('/search/:kind', searchOffers);
router.get('/summary', getBookingSummary);
router.route('/').get(getBookings).post(validate([
  body('type').isIn(SEARCH_TYPES).withMessage('Unknown booking type.'),
  body('offerId').isString().notEmpty().withMessage('offerId is required.'),
  body('params').isObject().withMessage('params must be the search that produced the offer.')
]), createBooking);
router.get('/:id', getBooking);
router.put('/:id/cancel', cancelBooking);

module.exports = router;
