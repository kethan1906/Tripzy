/** Budget totals, and an alert each time spending crosses 90% or 100% of a trip's budget. */

const { Expense, Alert } = require('../models/ExpenseAlert');

const LEVELS = [
  { at: 1, severity: 'danger', title: (t) => `Budget exceeded: ${t}`, message: (left) => `You are $${(-left).toFixed(2)} over budget.` },
  { at: 0.9, severity: 'warning', title: (t) => `90% of budget used: ${t}`, message: (left) => `$${left.toFixed(2)} remaining.` }
];

const totalSpent = async (tripId, userId) => {
  const [row] = await Expense.aggregate([
    { $match: { trip: tripId, user: userId } },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);
  return row?.total || 0;
};

/** Call after spending rose by `added`. Only the highest threshold crossed by this change is reported. */
const alertOnThreshold = async (trip, userId, added) => {
  const budget = trip.budget?.total;
  if (!budget || added <= 0) return;
  const spent = await totalSpent(trip._id, userId);
  const crossed = LEVELS.find(({ at }) => spent >= budget * at && spent - added < budget * at);
  if (!crossed) return;
  await Alert.create({
    user: userId, trip: trip._id, type: 'system', severity: crossed.severity,
    title: crossed.title(trip.title), message: crossed.message(budget - spent),
    action: { label: 'View expenses', url: `/expenses/${trip._id}` }
  });
};

module.exports = { totalSpent, alertOnThreshold };
