const express = require('express');
const { body } = require('express-validator');
const groups = require('../controllers/groupController');
const { protect } = require('../middleware/auth');
const { validate } = require('../utils/http');

const router = express.Router();
router.use(protect);
router.route('/').get(groups.getGroups).post(groups.createGroup);
router.post('/join/:code', groups.joinByCode);
router.route('/:id').get(groups.getGroup).put(groups.updateGroup).delete(groups.deleteGroup);
router.post('/:id/leave', groups.leaveGroup);
router.post('/:id/polls', validate([
  body('question').isString().trim().isLength({ min: 1, max: 200 }).withMessage('A question is required.'),
  body('options').isArray({ min: 2, max: 10 }).withMessage('A poll needs 2 to 10 options.'),
  body('options.*').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Options cannot be empty.')
]), groups.createPoll);
router.post('/:id/polls/:pollId/vote', groups.vote);
router.put('/:id/polls/:pollId/close', groups.closePoll);
router.post('/:id/expenses', validate([
  body('title').isString().trim().isLength({ min: 1, max: 120 }).withMessage('A title is required.'),
  body('amount').isFloat({ min: 0.01, max: 1e7 }).withMessage('Amount must be greater than zero.').toFloat(),
  body('splitBetween').optional().isArray().withMessage('splitBetween must be a list of members.')
]), groups.addGroupExpense);
router.get('/:id/balances', groups.getBalances);
router.post('/:id/settle', validate([body('memberId').isMongoId().withMessage('Choose a member.')]), groups.settleUp);
router.post('/:id/messages', validate([
  body('message').isString().trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be 1 to 1000 characters.')
]), groups.sendMessage);

module.exports = router;
