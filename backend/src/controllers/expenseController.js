/** Expense tracking and budget analysis. */

const { Expense } = require('../models/ExpenseAlert');
const { alertOnThreshold } = require('../services/budgetService');
const { isoDate } = require('../utils/geo');
const { HttpError, asyncHandler, pick, paging } = require('../utils/http');
const { findOwnTrip } = require('./tripController');

const EDITABLE = ['title', 'amount', 'category', 'date', 'paymentMethod', 'notes'];
const round = (value) => Math.round(value * 100) / 100;

/** GET /api/expenses/all and GET /api/expenses/:tripId */
const getExpenses = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req.query, 50);
  const filter = { user: req.user._id };
  if (req.params.tripId) filter.trip = (await findOwnTrip(req.params.tripId, req.user._id))._id;
  if (req.query.category) filter.category = String(req.query.category);

  const [expenses, total, summary] = await Promise.all([
    Expense.find(filter).sort('-date -createdAt').skip(skip).limit(limit).populate('booking', 'bookingReference type status'),
    Expense.countDocuments(filter),
    Expense.aggregate([
      { $match: filter },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } }
    ])
  ]);
  res.json({
    success: true, expenses, summary,
    totalSpent: round(summary.reduce((sum, c) => sum + c.total, 0)),
    pagination: { total, page, pages: Math.ceil(total / limit) }
  });
});

const createExpense = asyncHandler(async (req, res) => {
  const trip = req.body.trip ? await findOwnTrip(req.body.trip, req.user._id) : null;
  const expense = await Expense.create({ ...pick(req.body, EDITABLE), user: req.user._id, trip: trip?._id });
  if (trip) await alertOnThreshold(trip, req.user._id, expense.amount);
  res.status(201).json({ success: true, expense });
});

const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id });
  if (!expense) throw new HttpError(404, 'Expense not found.');
  const before = expense.amount;
  expense.set(pick(req.body, EDITABLE));
  await expense.save();
  if (expense.trip) await alertOnThreshold(await findOwnTrip(expense.trip, req.user._id), req.user._id, expense.amount - before);
  res.json({ success: true, expense });
});

const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!expense) throw new HttpError(404, 'Expense not found.');
  res.json({ success: true, message: 'Expense deleted.' });
});

const getBudgetAnalysis = asyncHandler(async (req, res) => {
  const trip = await findOwnTrip(req.params.tripId, req.user._id);
  const expenses = await Expense.find({ trip: trip._id, user: req.user._id }).lean();
  const spent = round(expenses.reduce((sum, e) => sum + e.amount, 0));
  const budget = trip.budget.total;

  const groupSum = (keyOf) => expenses.reduce((totals, e) => {
    const key = keyOf(e);
    return { ...totals, [key]: round((totals[key] || 0) + e.amount) };
  }, {});
  const dailySpending = groupSum((e) => isoDate(e.date));
  const daysWithSpending = Object.keys(dailySpending).length;
  const averageDay = daysWithSpending ? spent / daysWithSpending : 0;

  res.json({
    success: true,
    analysis: {
      totalBudget: budget, totalSpent: spent, remaining: round(budget - spent),
      percentUsed: budget > 0 ? Math.round((spent / budget) * 100) : 0,
      isOverBudget: spent > budget,
      byCategory: groupSum((e) => e.category), dailySpending,
      averagePerSpendingDay: round(averageDay),
      expenseCount: expenses.length
    }
  });
});

module.exports = { getExpenses, createExpense, updateExpense, deleteExpense, getBudgetAnalysis };
