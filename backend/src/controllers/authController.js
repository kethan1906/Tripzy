/** Registration, login and profile. */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { HttpError, asyncHandler } = require('../utils/http');
const logger = require('../utils/logger');

const generateToken = (userId) => jwt.sign({ id: userId }, process.env.JWT_SECRET, {
  expiresIn: process.env.JWT_EXPIRES_IN || '7d'
});

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw new HttpError(409, 'Email already registered.');
  const user = await User.create({ name, email, password });
  logger.info(`User registered: ${user._id}`);
  res.status(201).json({ success: true, token: generateToken(user._id), user });
});

const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await user.comparePassword(req.body.password))) throw new HttpError(401, 'Invalid email or password.');
  if (!user.isActive) throw new HttpError(403, 'Account deactivated.');
  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });
  res.json({ success: true, token: generateToken(user._id), user });
});

const getMe = (req, res) => res.json({ success: true, user: req.user });

const updateProfile = asyncHandler(async (req, res) => {
  const { name, preferences } = req.body;
  if (name !== undefined) req.user.name = name;
  if (preferences?.travelStyle !== undefined) req.user.set('preferences.travelStyle', preferences.travelStyle);
  ['tripReminders', 'weatherAlerts', 'crowdAlerts'].forEach((key) => {
    const value = preferences?.notifications?.[key];
    if (value !== undefined) req.user.set(`preferences.notifications.${key}`, value);
  });
  await req.user.save();
  res.json({ success: true, user: req.user });
});

const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.currentPassword))) throw new HttpError(400, 'Current password is incorrect.');
  user.password = req.body.newPassword;
  await user.save();
  res.json({ success: true, message: 'Password updated.' });
});

module.exports = { register, login, getMe, updateProfile, changePassword };
