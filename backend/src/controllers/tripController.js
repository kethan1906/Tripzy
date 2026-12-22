/** Trip CRUD and per-trip statistics. */

const Trip = require('../models/Trip');
const Booking = require('../models/Booking');
const Itinerary = require('../models/Itinerary');
const LiveTrip = require('../models/LiveTrip');
const Group = require('../models/Group');
const { Expense, Alert } = require('../models/ExpenseAlert');
const { HttpError, asyncHandler, pick, paging } = require('../utils/http');

const EDITABLE = ['title', 'description', 'destinations', 'startDate', 'endDate', 'budget', 'interests', 'travelStyle', 'status', 'notes'];
const SORTS = ['startDate', '-startDate', 'createdAt', '-createdAt', 'title'];

/** Load a trip the user owns, or fail with 404. Shared with other controllers. */
const findOwnTrip = async (tripId, userId) => {
  const trip = await Trip.findOne({ _id: tripId, user: userId });
  if (!trip) throw new HttpError(404, 'Trip not found.');
  return trip;
};

const getTrips = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req.query, 10);
  const filter = { user: req.user._id, ...(req.query.status && { status: String(req.query.status) }) };
  const sort = SORTS.includes(req.query.sort) ? req.query.sort : '-createdAt';
  const [trips, total] = await Promise.all([
    Trip.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Trip.countDocuments(filter)
  ]);
  res.json({ success: true, trips, pagination: { total, page, pages: Math.ceil(total / limit) } });
});

const getTrip = asyncHandler(async (req, res) => {
  res.json({ success: true, trip: await findOwnTrip(req.params.id, req.user._id) });
});

const createTrip = asyncHandler(async (req, res) => {
  const trip = await Trip.create({ ...pick(req.body, EDITABLE), user: req.user._id });
  res.status(201).json({ success: true, trip });
});

const updateTrip = asyncHandler(async (req, res) => {
  const trip = await findOwnTrip(req.params.id, req.user._id);
  trip.set(pick(req.body, EDITABLE));
  await trip.save();
  res.json({ success: true, trip });
});

/** Deleting a trip also deletes what belongs to it. */
const deleteTrip = asyncHandler(async (req, res) => {
  const { _id } = await findOwnTrip(req.params.id, req.user._id);
  const itineraryIds = await Itinerary.distinct('_id', { trip: _id });
  await Promise.all([
    ...[Expense, Alert, Booking, Itinerary, LiveTrip].map((Model) => Model.deleteMany({ trip: _id })),
    Group.updateMany({ trip: _id }, { $unset: { trip: 1 } }),
    Group.updateMany({ itinerary: { $in: itineraryIds } }, { $unset: { itinerary: 1 } })
  ]);
  await Trip.deleteOne({ _id });
  res.json({ success: true, message: 'Trip deleted.' });
});

const getTripStats = asyncHandler(async (req, res) => {
  const trip = await findOwnTrip(req.params.id, req.user._id);
  const byCategory = await Expense.aggregate([
    { $match: { trip: trip._id } },
    { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } }
  ]);
  res.json({
    success: true,
    stats: {
      expenseByCategory: byCategory,
      totalSpent: byCategory.reduce((sum, c) => sum + c.total, 0),
      expenseCount: byCategory.reduce((sum, c) => sum + c.count, 0)
    }
  });
});

module.exports = { findOwnTrip, getTrips, getTrip, createTrip, updateTrip, deleteTrip, getTripStats };
