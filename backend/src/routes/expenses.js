const express = require('express');
const { getExpenses, createExpense, updateExpense, deleteExpense, getBudgetAnalysis } = require('../controllers/expenseController');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.get('/all', getExpenses);
router.get('/:tripId', getExpenses);
router.get('/:tripId/analysis', getBudgetAnalysis);
router.post('/', createExpense);
router.route('/:id').put(updateExpense).delete(deleteExpense);

module.exports = router;
