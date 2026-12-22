/** Expense-splitting arithmetic, done in whole cents so shares always add up to the total. */

/** Split an amount equally; leftover cents go to the first people. */
const splitEqually = (amount, people) => {
  const cents = Math.round(amount * 100);
  const share = Math.floor(cents / people);
  return Array.from({ length: people }, (_, i) => (share + (i < cents % people ? 1 : 0)) / 100);
};

/**
 * Net position of each member and who owes whom, from unsettled shares.
 * Debts in both directions between two people are netted into one.
 */
const summariseDebts = (expenses) => {
  const balances = {};
  const pairs = new Map();
  const add = (map, key, cents) => { map[key] = (map[key] || 0) + cents; };

  expenses.forEach((expense) => expense.splits.forEach((split) => {
    const debtor = String(split.user);
    const creditor = String(expense.paidBy);
    if (split.settled || debtor === creditor) return;
    const cents = Math.round(split.amount * 100);
    add(balances, creditor, cents);
    add(balances, debtor, -cents);
    const [a, b] = [debtor, creditor].sort();
    const key = `${a}|${b}`;
    pairs.set(key, (pairs.get(key) || 0) + (debtor === a ? cents : -cents));
  }));

  const debts = [...pairs].filter(([, cents]) => cents !== 0).map(([key, cents]) => {
    const [a, b] = key.split('|');
    return cents > 0 ? { from: a, to: b, amount: cents / 100 } : { from: b, to: a, amount: -cents / 100 };
  });
  return { balances: Object.fromEntries(Object.entries(balances).map(([k, v]) => [k, v / 100])), debts };
};

module.exports = { splitEqually, summariseDebts };
