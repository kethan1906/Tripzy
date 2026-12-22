/** JWT authentication: attaches the signed-in user to `req.user`. */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { HttpError, asyncHandler } = require('../utils/http');

const protect = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Access denied. No token provided.');

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    throw new HttpError(401, err.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Invalid token.');
  }

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) throw new HttpError(401, 'User not found or deactivated.');
  req.user = user;
  next();
});

module.exports = { protect };
