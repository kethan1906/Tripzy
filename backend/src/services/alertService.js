/**
 * Smart alerts for upcoming and current trips: departure reminders, rain on trip days and busy itinerary days.
 * Each alert has a dedupe key, so running the job again never repeats it.
 */

const Trip = require('../models/Trip');
const Itinerary = require('../models/Itinerary');
const User = require('../models/User');
const { Alert } = require('../models/ExpenseAlert');
const { isoDate, addDays } = require('../utils/geo');
const { getForecast, isWet } = require('./weatherService');
const logger = require('../utils/logger');

const FORECAST_DAYS = 5;

/** Create the alert unless one with the same key exists. Returns true when it is new. */
const createOnce = async (userId, dedupeKey, fields) => {
  const result = await Alert.updateOne(
    { user: userId, dedupeKey },
    { $setOnInsert: { user: userId, dedupeKey, ...fields } },
    { upsert: true }
  );
  return result.upsertedCount === 1;
};

const reminderAlerts = (trip, today) => {
  const daysLeft = Math.round((Date.parse(isoDate(trip.startDate)) - Date.parse(today)) / 86400000);
  if (daysLeft < 0 || daysLeft > 7) return [];
  const stage = daysLeft <= 1 ? 'soon' : 'week';
  const when = daysLeft === 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`;
  return [{
    key: `reminder:${trip._id}:${stage}`, type: 'system', severity: 'info',
    title: `${trip.title} starts ${when}`, message: 'Check your bookings and itinerary before you go.',
    action: { label: 'Open trip', url: `/trips/${trip._id}` }
  }];
};

const weatherAlerts = async (trip, today) => {
  const city = trip.destinations[0]?.name;
  const last = isoDate(addDays(today, FORECAST_DAYS - 1));
  if (!city || isoDate(trip.startDate) > last) return [];
  let forecast;
  try {
    ({ forecast } = await getForecast({ city }, FORECAST_DAYS));
  } catch (err) {
    logger.warn(`No weather alert for trip ${trip._id}: ${err.message}`);
    return [];
  }
  return forecast
    .filter((d) => d.date >= isoDate(trip.startDate) && d.date <= isoDate(trip.endDate) && isWet(d.condition))
    .map((d) => ({
      key: `weather:${trip._id}:${d.date}`, type: 'weather', severity: d.condition === 'thunderstorm' ? 'danger' : 'warning',
      title: `${d.description} expected in ${city} on ${d.date}`,
      message: `${d.precipitation}% chance of precipitation. Open your itinerary and use "Adapt to conditions" to swap outdoor stops.`,
      action: { label: 'Open itinerary', url: `/itinerary/${trip._id}` }
    }));
};

const crowdAlerts = async (trip, today) => {
  const itinerary = await Itinerary.findOne({ trip: trip._id, isActive: true }).sort('-createdAt').lean();
  const until = isoDate(addDays(today, 2));
  return (itinerary?.days || [])
    .filter((d) => isoDate(d.date) >= today && isoDate(d.date) <= until && d.crowdForecast?.level === 'high')
    .map((d) => ({
      key: `crowd:${trip._id}:${isoDate(d.date)}`, type: 'crowd', severity: 'warning',
      title: `Busy day ahead: day ${d.day} in ${d.location}`,
      message: `High crowds predicted. Peak hours: ${(d.crowdForecast.peakHours || []).join(', ')}.`,
      action: { label: 'Open itinerary', url: `/itinerary/${itinerary._id}` }
    }));
};

/** Generate alerts for one user. Returns how many are new. */
const generateAlertsForUser = async (user, now = new Date()) => {
  const today = isoDate(now);
  const prefs = user.preferences?.notifications || {};
  const trips = await Trip.find({
    user: user._id, status: { $nin: ['completed', 'cancelled'] },
    endDate: { $gte: new Date(today) }, startDate: { $lte: addDays(today, 7) }
  }).lean();

  let created = 0;
  for (const trip of trips) {
    const alerts = [
      ...(prefs.tripReminders !== false ? reminderAlerts(trip, today) : []),
      ...(prefs.weatherAlerts !== false ? await weatherAlerts(trip, today) : []),
      ...(prefs.crowdAlerts !== false ? await crowdAlerts(trip, today) : [])
    ];
    for (const { key, ...fields } of alerts) {
      if (await createOnce(user._id, key, { ...fields, trip: trip._id })) created += 1;
    }
  }
  return created;
};

const generateAllAlerts = async (now = new Date()) => {
  const userIds = await Trip.distinct('user', { endDate: { $gte: new Date(isoDate(now)) }, startDate: { $lte: addDays(now, 7) } });
  let created = 0;
  for await (const user of User.find({ _id: { $in: userIds }, isActive: true }).cursor()) {
    created += await generateAlertsForUser(user, now);
  }
  logger.info(`Alert job created ${created} alert(s)`);
  return created;
};

module.exports = { generateAlertsForUser, generateAllAlerts };
