const express = require('express');
const { body } = require('express-validator');
const {
  generateItinerary, getItinerary, getAllItineraries, updateItinerary, adaptToConditions, deleteItinerary
} = require('../controllers/itineraryController');
const { protect } = require('../middleware/auth');
const { validate } = require('../utils/http');

const router = express.Router();
router.use(protect);
router.get('/', getAllItineraries);
router.post('/generate', validate([
  body('destinations').isArray({ min: 1, max: 5 }).withMessage('Choose between 1 and 5 destinations.'),
  body('destinations.*').isString().trim().notEmpty().withMessage('Destination names cannot be empty.'),
  body('duration').isInt({ min: 1, max: 14 }).withMessage('Duration must be 1 to 14 days.').toInt(),
  body('budget').isFloat({ min: 1, max: 1e7 }).withMessage('Budget must be a positive number.').toFloat(),
  body('groupSize').optional().isInt({ min: 1, max: 20 }).withMessage('Group size must be 1 to 20.').toInt(),
  body('interests').optional().isArray().withMessage('interests must be a list.'),
  body('travelStyle').optional().isIn(['budget', 'comfort', 'luxury']).withMessage('Unknown travel style.'),
  body('startDate').optional().isISO8601().withMessage('Start date is not valid.')
]), generateItinerary);
router.route('/:id').get(getItinerary).delete(deleteItinerary).put(validate([
  body('title').optional().isString().trim().isLength({ min: 1, max: 120 }).withMessage('Title must be 1 to 120 characters.'),
  body('removeActivityId').optional().isMongoId().withMessage('Invalid activity.')
]), updateItinerary);
router.put('/:id/adapt', adaptToConditions);

module.exports = router;
