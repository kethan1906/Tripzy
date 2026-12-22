const express = require('express');
const { body } = require('express-validator');
const { startLiveTrip, getActiveTrip, finishStep, updateLocation, setStatus, getTransportOptions } = require('../controllers/liveTripController');
const { protect } = require('../middleware/auth');
const { validate } = require('../utils/http');

const router = express.Router();
router.use(protect);
router.post('/start', validate([body('itineraryId').isMongoId().withMessage('Choose an itinerary to start.')]), startLiveTrip);
router.get('/active', getActiveTrip);
router.put('/:id/step/:stepIndex/complete', finishStep('completed'));
router.put('/:id/step/:stepIndex/skip', finishStep('skipped'));
router.put('/:id/location', validate([
  body('lat').isFloat({ min: -90, max: 90 }).withMessage('lat is not valid.').toFloat(),
  body('lng').isFloat({ min: -180, max: 180 }).withMessage('lng is not valid.').toFloat()
]), updateLocation);
router.put('/:id/pause', setStatus('paused'));
router.put('/:id/resume', setStatus('active'));
router.put('/:id/end', setStatus('completed'));
router.get('/:id/transport-options', getTransportOptions);

module.exports = router;
