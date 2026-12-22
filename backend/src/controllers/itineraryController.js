/** Itineraries: generate, read, edit, adapt to conditions, delete. */

const Itinerary = require('../models/Itinerary');
const Group = require('../models/Group');
const { Alert } = require('../models/ExpenseAlert');
const { buildItinerary, adaptItinerary, summarise, costOf } = require('../services/itineraryService');
const { getForecast, isWet } = require('../services/weatherService');
const { HttpError, asyncHandler } = require('../utils/http');
const { findOwnTrip } = require('./tripController');

const FORECAST_DAYS = 14;

const findOwnItinerary = async (id, userId) => {
  const itinerary = await Itinerary.findOne({ _id: id, user: userId, isActive: true });
  if (!itinerary) throw new HttpError(404, 'Itinerary not found.');
  return itinerary;
};

const recordUpdate = (itinerary, reason, changes) => {
  itinerary.updates.push({ reason, changes, previousVersion: itinerary.version });
  itinerary.version += 1;
};

const generateItinerary = asyncHandler(async (req, res) => {
  const { tripId, destinations, duration, budget, interests, travelStyle, groupSize, startDate } = req.body;
  const trip = tripId ? await findOwnTrip(tripId, req.user._id) : null;
  const plan = await buildItinerary({ destinations, duration, budget, interests, travelStyle, groupSize, startDate });
  const itinerary = await Itinerary.create({ ...plan, user: req.user._id, trip: trip?._id });
  res.status(201).json({ success: true, itinerary });
});

/** GET /api/itinerary/:id accepts an itinerary id or a trip id (newest plan for that trip). */
const getItinerary = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const itinerary = await Itinerary.findOne({
    $or: [{ _id: id }, { trip: id }], user: req.user._id, isActive: true
  }).sort('-createdAt');
  if (!itinerary) throw new HttpError(404, 'Itinerary not found.');
  res.json({ success: true, itinerary });
});

const getAllItineraries = asyncHandler(async (req, res) => {
  const itineraries = await Itinerary.find({ user: req.user._id, isActive: true })
    .sort('-createdAt').limit(100).populate('trip', 'title').lean();
  res.json({ success: true, itineraries });
});

/** PUT /api/itinerary/:id: rename the plan, or remove one activity by id. */
const updateItinerary = asyncHandler(async (req, res) => {
  const { title, removeActivityId } = req.body;
  const itinerary = await findOwnItinerary(req.params.id, req.user._id);
  const changes = [];
  if (title && title !== itinerary.title) {
    itinerary.title = title;
    changes.push(`Renamed to "${title}"`);
  }
  if (removeActivityId) {
    const day = itinerary.days.find((d) => d.activities.id(removeActivityId));
    if (!day) throw new HttpError(404, 'Activity not found.');
    const activity = day.activities.id(removeActivityId);
    changes.push(`Day ${day.day}: removed ${activity.title}`);
    activity.deleteOne();
    day.estimatedDayCost = costOf(day.activities);
    itinerary.summary = summarise(itinerary.days, itinerary.params.budget);
  }
  if (changes.length) recordUpdate(itinerary, 'manual_edit', changes.join('. '));
  await itinerary.save();
  res.json({ success: true, itinerary });
});

/** PUT /api/itinerary/:id/adapt: use the live forecast to swap outdoor stops and refresh crowd levels. */
const adaptToConditions = asyncHandler(async (req, res) => {
  const itinerary = await findOwnItinerary(req.params.id, req.user._id);
  const cities = [...new Set(itinerary.days.map((d) => d.location))];
  const forecasts = new Map();
  for (const city of cities) {
    const { forecast } = await getForecast({ city }, FORECAST_DAYS);
    forecast.forEach((day) => forecasts.set(`${city}|${day.date}`, day));
  }
  const plan = itinerary.toObject();
  const daysCovered = plan.days.filter((d) => forecasts.has(`${d.location}|${d.date.toISOString().slice(0, 10)}`)).length;
  if (daysCovered === 0) {
    throw new HttpError(422, 'These dates are outside the forecast range. Try again closer to the trip.');
  }

  const changes = await adaptItinerary(plan, forecasts, isWet);
  itinerary.set({ days: plan.days, summary: plan.summary });
  if (changes.length) {
    recordUpdate(itinerary, 'conditions', changes.join('. '));
    await Alert.create({
      user: req.user._id, trip: itinerary.trip, type: 'itinerary', severity: 'info',
      title: `Itinerary updated: ${itinerary.title}`, message: `${changes.join('. ')}.`,
      action: { label: 'Open itinerary', url: `/itinerary/${itinerary._id}` }
    });
  }
  await itinerary.save();
  res.json({ success: true, itinerary, changes, daysCovered });
});

const deleteItinerary = asyncHandler(async (req, res) => {
  const itinerary = await findOwnItinerary(req.params.id, req.user._id);
  itinerary.isActive = false;
  await itinerary.save();
  await Group.updateMany({ itinerary: itinerary._id }, { $unset: { itinerary: 1 } });
  res.json({ success: true, message: 'Itinerary deleted.' });
});

module.exports = { findOwnItinerary, generateItinerary, getItinerary, getAllItineraries, updateItinerary, adaptToConditions, deleteItinerary };
