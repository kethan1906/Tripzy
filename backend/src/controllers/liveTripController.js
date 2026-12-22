/** Live trips: step through an itinerary with progress, position and cab estimates. */

const LiveTrip = require('../models/LiveTrip');
const Trip = require('../models/Trip');
const { getDestination } = require('../data/destinations');
const { estimateCabs } = require('../services/cabService');
const { haversineKm, zonedInstant, isoDate } = require('../utils/geo');
const { HttpError, asyncHandler } = require('../utils/http');
const { findOwnItinerary } = require('./itineraryController');

const HISTORY_LIMIT = 200;
const MIN_MOVE_KM = 0.01;     // ignore GPS jitter below 10 m

const findOwnLiveTrip = async (id, userId) => {
  const liveTrip = await LiveTrip.findOne({ _id: id, user: userId });
  if (!liveTrip) throw new HttpError(404, 'Live trip not found.');
  return liveTrip;
};

const stepsFrom = (itinerary) => itinerary.days.flatMap((day) => {
  const timeZone = getDestination(day.location)?.timezone || 'UTC';
  return day.activities.map((activity) => ({
    day: day.day, time: activity.time, scheduledTime: zonedInstant(isoDate(day.date), activity.time, timeZone),
    title: activity.title, description: activity.description, city: day.location,
    type: activity.category === 'food' ? 'meal' : 'activity',
    location: activity.toObject().location, crowdLevel: activity.crowdLevel
  }));
}).map((step, order) => ({ ...step, order, status: order === 0 ? 'active' : 'upcoming' }));

const pauseOthers = (userId, exceptId) => LiveTrip.updateMany(
  { user: userId, status: 'active', _id: { $ne: exceptId } }, { status: 'paused' }
);

const startLiveTrip = asyncHandler(async (req, res) => {
  const itinerary = await findOwnItinerary(req.body.itineraryId, req.user._id);
  const steps = stepsFrom(itinerary);
  if (steps.length === 0) throw new HttpError(422, 'This itinerary has no activities.');

  const liveTrip = await LiveTrip.create({
    user: req.user._id, trip: itinerary.trip, itinerary: itinerary._id, steps, stats: { startedAt: new Date() }
  });
  await pauseOthers(req.user._id, liveTrip._id);
  if (itinerary.trip) await Trip.updateOne({ _id: itinerary.trip, user: req.user._id }, { status: 'ongoing' });
  res.status(201).json({ success: true, liveTrip });
});

const getActiveTrip = asyncHandler(async (req, res) => {
  const liveTrip = await LiveTrip.findOne({ user: req.user._id, status: { $in: ['active', 'paused'] } })
    .sort('status -updatedAt')   // "active" sorts before "paused"
    .select('-locationHistory')
    .populate('itinerary', 'title');
  res.json({ success: true, liveTrip });
});

/** Finish the current step as completed or skipped, then move to the next one. */
const finishStep = (status) => asyncHandler(async (req, res) => {
  const liveTrip = await findOwnLiveTrip(req.params.id, req.user._id);
  if (liveTrip.status !== 'active') throw new HttpError(409, 'Resume the trip first.');
  const index = Number(req.params.stepIndex);
  if (index !== liveTrip.currentStepIndex) throw new HttpError(409, 'That is not the current stop.');

  liveTrip.steps[index].status = status;
  liveTrip.steps[index].actualTime = new Date();
  liveTrip.stats.stepsCompleted = liveTrip.steps.filter((s) => s.status === 'completed').length;
  const next = liveTrip.steps[index + 1];
  if (next) {
    next.status = 'active';
    liveTrip.currentStepIndex = index + 1;
  } else {
    liveTrip.status = 'completed';
    liveTrip.stats.completedAt = new Date();
  }
  await liveTrip.save();
  if (!next && liveTrip.trip) await Trip.updateOne({ _id: liveTrip.trip, user: req.user._id }, { status: 'completed' });
  res.json({ success: true, liveTrip, nextStep: next || null });
});

const updateLocation = asyncHandler(async (req, res) => {
  const { lat, lng, accuracy } = req.body;
  const liveTrip = await findOwnLiveTrip(req.params.id, req.user._id);
  if (liveTrip.status !== 'active') throw new HttpError(409, 'Resume the trip first.');
  const last = liveTrip.currentLocation;
  const moved = last?.lat !== undefined ? haversineKm(last, { lat, lng }) : null;
  if (moved === null || moved >= MIN_MOVE_KM) {
    const point = { lat, lng, accuracy, timestamp: new Date() };
    await LiveTrip.updateOne({ _id: liveTrip._id }, {
      $set: { currentLocation: point },
      $inc: { 'stats.totalDistance': moved || 0 },
      $push: { locationHistory: { $each: [point], $slice: -HISTORY_LIMIT } }
    });
  }
  res.json({ success: true });
});

const setStatus = (status) => asyncHandler(async (req, res) => {
  const liveTrip = await findOwnLiveTrip(req.params.id, req.user._id);
  if (liveTrip.status === 'completed') throw new HttpError(409, 'This trip has already ended.');
  liveTrip.status = status;
  if (status === 'completed') liveTrip.stats.completedAt = new Date();
  await liveTrip.save();
  if (status === 'active') await pauseOthers(req.user._id, liveTrip._id);
  res.json({ success: true, liveTrip });
});

const getTransportOptions = asyncHandler(async (req, res) => {
  const [fromLat, fromLng, toLat, toLng] = ['fromLat', 'fromLng', 'toLat', 'toLng'].map((k) => parseFloat(req.query[k]));
  if ([fromLat, fromLng, toLat, toLng].some(Number.isNaN)) throw new HttpError(400, 'fromLat, fromLng, toLat and toLng are required.');
  await findOwnLiveTrip(req.params.id, req.user._id);
  res.json({ success: true, ...estimateCabs({ lat: fromLat, lng: fromLng }, { lat: toLat, lng: toLng }) });
});

module.exports = { startLiveTrip, getActiveTrip, finishStep, updateLocation, setStatus, getTransportOptions };
