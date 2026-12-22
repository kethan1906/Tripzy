const express = require('express');
const { getTrips, getTrip, createTrip, updateTrip, deleteTrip, getTripStats } = require('../controllers/tripController');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.route('/').get(getTrips).post(createTrip);
router.route('/:id').get(getTrip).put(updateTrip).delete(deleteTrip);
router.get('/:id/stats', getTripStats);

module.exports = router;
