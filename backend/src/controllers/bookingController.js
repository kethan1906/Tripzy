/** Search and booking over the simulated inventory. */

const Booking = require('../models/Booking');
const Itinerary = require('../models/Itinerary');
const { Expense } = require('../models/ExpenseAlert');
const { getDestination } = require('../data/destinations');
const { search, findOffer, stayFor } = require('../services/searchService');
const { buildItinerary } = require('../services/itineraryService');
const { alertOnThreshold } = require('../services/budgetService');
const { HttpError, asyncHandler, paging } = require('../utils/http');
const { findOwnTrip } = require('./tripController');
const logger = require('../utils/logger');

const TAX_RATE = 0.1;
const CATEGORY = { flight: 'transport', train: 'transport', bus: 'transport', hotel: 'accommodation', tour_guide: 'activities' };
const URL_TYPES = { flights: 'flight', trains: 'train', buses: 'bus', hotels: 'hotel', guides: 'tour_guide' };

/** GET /api/bookings/search/:kind */
const searchOffers = asyncHandler(async (req, res) => {
  const type = URL_TYPES[req.params.kind];
  if (!type) throw new HttpError(404, 'Unknown search type.');
  res.json({ success: true, simulated: true, offers: search(type, req.query) });
});

const detailsFor = (offer) => {
  if (offer.type === 'hotel') return { hotel: offer };
  if (offer.type === 'tour_guide') return { tourGuide: offer };
  return { transport: offer };
};
const titleFor = (offer) => (offer.name || `${offer.carrier}: ${offer.from} to ${offer.to}`);

/** A first itinerary for the stay, when the city has attraction data and the trip has no plan yet. */
const planStay = async (offer, trip, user) => {
  const stay = stayFor(offer);
  if (!stay || !getDestination(stay.city)) return null;
  if (trip && await Itinerary.exists({ trip: trip._id, isActive: true })) return null;
  try {
    const plan = await buildItinerary({
      destinations: [stay.city], duration: stay.duration, startDate: stay.startDate,
      budget: trip?.budget.total || 150 * stay.duration, interests: trip?.interests || [],
      travelStyle: trip?.travelStyle || user.preferences.travelStyle, groupSize: offer.passengers || offer.guests || 1
    });
    return await Itinerary.create({ ...plan, user: user._id, trip: trip?._id });
  } catch (err) {
    // The booking itself succeeded; a missing plan must not undo it.
    logger.error(`Itinerary for booking failed: ${err.message}`);
    return null;
  }
};

/** POST /api/bookings { type, offerId, params, trip } */
const createBooking = asyncHandler(async (req, res) => {
  const { type, offerId, params } = req.body;
  const offer = findOffer(type, params, offerId);
  const trip = req.body.trip ? await findOwnTrip(req.body.trip, req.user._id) : null;

  const taxes = Math.round(offer.price * TAX_RATE * 100) / 100;
  const booking = await Booking.create({
    user: req.user._id, trip: trip?._id, type, ...detailsFor(offer),
    pricing: { basePrice: offer.price, taxes, totalPrice: offer.price + taxes, currency: offer.currency }
  });
  await Expense.create({
    user: req.user._id, trip: trip?._id, booking: booking._id, category: CATEGORY[type],
    title: titleFor(offer), amount: booking.pricing.totalPrice, currency: offer.currency, paymentMethod: 'online'
  });
  if (trip) await alertOnThreshold(trip, req.user._id, booking.pricing.totalPrice);

  res.status(201).json({ success: true, booking, itinerary: await planStay(offer, trip, req.user) });
});

const getBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req.query, 20);
  const filter = { user: req.user._id };
  if (req.query.type) filter.type = String(req.query.type);
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.tripId) filter.trip = String(req.query.tripId);
  const [bookings, total] = await Promise.all([
    Booking.find(filter).sort('-createdAt').skip(skip).limit(limit).populate('trip', 'title'),
    Booking.countDocuments(filter)
  ]);
  res.json({ success: true, bookings, pagination: { total, page, pages: Math.ceil(total / limit) } });
});

const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id }).populate('trip', 'title');
  if (!booking) throw new HttpError(404, 'Booking not found.');
  res.json({ success: true, booking });
});

/** Cancelling also removes the expense, so budgets reflect what was really spent. */
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, status: 'confirmed' }, { status: 'cancelled' }, { new: true }
  );
  if (!booking) throw new HttpError(404, 'Booking not found or already cancelled.');
  await Expense.deleteMany({ booking: booking._id });
  res.json({ success: true, booking });
});

const getBookingSummary = asyncHandler(async (req, res) => {
  const summary = await Booking.aggregate([
    { $match: { user: req.user._id, status: 'confirmed' } },
    { $group: { _id: '$type', count: { $sum: 1 }, totalSpent: { $sum: '$pricing.totalPrice' } } }
  ]);
  res.json({ success: true, summary });
});

module.exports = { searchOffers, getBookings, createBooking, getBooking, cancelBooking, getBookingSummary };
