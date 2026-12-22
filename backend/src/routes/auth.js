const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe, updateProfile, changePassword } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validate } = require('../utils/http');

const router = express.Router();
const email = () => body('email').isString().bail().trim().toLowerCase().isEmail().withMessage('A valid email is required.');
// bcrypt only uses the first 72 bytes.
const newPassword = (field) => body(field).isString().isLength({ min: 6, max: 72 }).withMessage('Password must be 6 to 72 characters.');

router.post('/register', validate([
  body('name').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Name is required.'), email(), newPassword('password')
]), register);
router.post('/login', validate([email(), body('password').isString().notEmpty().withMessage('Password is required.')]), login);

router.use(protect);
router.get('/me', getMe);
router.put('/profile', validate([
  body('name').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('Name is required.'),
  body('preferences.travelStyle').optional().isIn(['budget', 'comfort', 'luxury']).withMessage('Unknown travel style.'),
  body('preferences.notifications.*').optional().isBoolean({ strict: true }).withMessage('Notification settings must be true or false.')
]), updateProfile);
router.put('/change-password', validate([
  body('currentPassword').isString().notEmpty().withMessage('Current password is required.'), newPassword('newPassword')
]), changePassword);

module.exports = router;
