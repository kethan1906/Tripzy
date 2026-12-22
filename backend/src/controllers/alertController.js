/** Alert inbox and on-demand alert generation. */

const { Alert } = require('../models/ExpenseAlert');
const { generateAlertsForUser } = require('../services/alertService');
const { HttpError, asyncHandler, pick, paging } = require('../utils/http');
const { findOwnTrip } = require('./tripController');

const getAlerts = asyncHandler(async (req, res) => {
  const { limit, skip } = paging(req.query, 30);
  const filter = { user: req.user._id };
  if (req.query.type) filter.type = String(req.query.type);
  if (req.query.isRead !== undefined) filter.isRead = req.query.isRead === 'true';
  const [alerts, unreadCount] = await Promise.all([
    Alert.find(filter).sort('-createdAt').skip(skip).limit(limit).populate('trip', 'title'),
    Alert.countDocuments({ user: req.user._id, isRead: false })
  ]);
  res.json({ success: true, alerts, unreadCount });
});

/** POST /api/alerts/refresh: run the hourly checks now for this user. */
const refreshAlerts = asyncHandler(async (req, res) => {
  res.json({ success: true, created: await generateAlertsForUser(req.user) });
});

const createAlert = asyncHandler(async (req, res) => {
  if (req.body.trip) await findOwnTrip(req.body.trip, req.user._id);
  const alert = await Alert.create({ ...pick(req.body, ['trip', 'type', 'severity', 'title', 'message']), user: req.user._id });
  res.status(201).json({ success: true, alert });
});

const markRead = asyncHandler(async (req, res) => {
  const alert = await Alert.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true }, { new: true });
  if (!alert) throw new HttpError(404, 'Alert not found.');
  res.json({ success: true, alert });
});

const markAllRead = asyncHandler(async (req, res) => {
  const result = await Alert.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  res.json({ success: true, updated: result.modifiedCount });
});

const deleteAlert = asyncHandler(async (req, res) => {
  const alert = await Alert.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!alert) throw new HttpError(404, 'Alert not found.');
  res.json({ success: true });
});

module.exports = { getAlerts, refreshAlerts, createAlert, markRead, markAllRead, deleteAlert };
