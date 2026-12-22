/** Group travel: members, shared plan, polls, split expenses and chat. */

const Group = require('../models/Group');
const { splitEqually, summariseDebts } = require('../services/splitService');
const { HttpError, asyncHandler } = require('../utils/http');
const { findOwnTrip } = require('./tripController');
const { findOwnItinerary } = require('./itineraryController');

const MAX_MESSAGES = 500;
const same = (a, b) => String(a) === String(b);
const activeMembers = (group) => group.members.filter((m) => m.status === 'active');
const ownerOf = (group) => group.members.find((m) => m.role === 'owner').user;

/** Load a group the user is an active member of, or fail with 404. */
const findGroup = async (id, userId) => {
  const group = await Group.findOne({ _id: id, members: { $elemMatch: { user: userId, status: 'active' } } });
  if (!group) throw new HttpError(404, 'Group not found.');
  return group;
};

const requireOwner = (group, userId) => {
  if (!same(ownerOf(group), userId)) throw new HttpError(403, 'Only the group owner can do that.');
};

/** Check that a trip and itinerary belong to the user before sharing them with a group. */
const sharedPlan = async ({ tripId, itineraryId }, userId) => ({
  ...(tripId !== undefined && { trip: tripId ? (await findOwnTrip(tripId, userId))._id : undefined }),
  ...(itineraryId !== undefined && { itinerary: itineraryId ? (await findOwnItinerary(itineraryId, userId))._id : undefined })
});

const getGroups = asyncHandler(async (req, res) => {
  const groups = await Group.find({ members: { $elemMatch: { user: req.user._id, status: 'active' } } })
    .select('name description inviteCode members trip createdAt')
    .populate('members.user', 'name').populate('trip', 'title startDate endDate').sort('-createdAt');
  res.json({ success: true, groups });
});

const createGroup = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const group = await Group.create({
    name, description, ...(await sharedPlan(req.body, req.user._id)), members: [{ user: req.user._id, role: 'owner' }]
  });
  res.status(201).json({ success: true, group });
});

const getGroup = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  await group.populate([
    { path: 'members.user', select: 'name' }, { path: 'trip', select: 'title startDate endDate destinations' },
    { path: 'itinerary', select: 'title days summary' }, { path: 'groupExpenses.paidBy', select: 'name' },
    { path: 'groupExpenses.splits.user', select: 'name' }, { path: 'chatMessages.user', select: 'name' }
  ]);
  res.json({ success: true, group });
});

/** PUT /api/groups/:id: the owner edits details or shares a trip and itinerary. */
const updateGroup = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  requireOwner(group, req.user._id);
  const { name, description } = req.body;
  group.set({ ...(name !== undefined && { name }), ...(description !== undefined && { description }), ...(await sharedPlan(req.body, req.user._id)) });
  await group.save();
  res.json({ success: true, group });
});

const deleteGroup = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  requireOwner(group, req.user._id);
  await group.deleteOne();
  res.json({ success: true });
});

const joinByCode = asyncHandler(async (req, res) => {
  const group = await Group.findOne({ inviteCode: req.params.code.toUpperCase() });
  if (!group) throw new HttpError(404, 'Invalid invite code.');
  const existing = group.members.find((m) => same(m.user, req.user._id));
  if (existing?.status === 'active') throw new HttpError(409, 'You are already in this group.');
  if (existing) existing.status = 'active';
  else group.members.push({ user: req.user._id });
  await group.save();
  res.json({ success: true, group: { _id: group._id, name: group.name } });
});

const leaveGroup = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  if (same(ownerOf(group), req.user._id)) throw new HttpError(409, 'The owner cannot leave. Delete the group instead.');
  if (Math.abs(summariseDebts(group.groupExpenses).balances[req.user._id] || 0) >= 0.01) throw new HttpError(409, 'Settle your balance before leaving.');
  group.members.find((m) => same(m.user, req.user._id)).status = 'left';
  await group.save();
  res.json({ success: true });
});

const createPoll = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  const { question, options, allowMultiple } = req.body;
  group.polls.push({ question, options: options.map((label) => ({ label })), allowMultiple, createdBy: req.user._id });
  await group.save();
  res.status(201).json({ success: true, poll: group.polls.at(-1) });
});

const findPoll = (group, pollId) => {
  const poll = group.polls.id(pollId);
  if (!poll) throw new HttpError(404, 'Poll not found.');
  if (!poll.isOpen) throw new HttpError(409, 'This poll is closed.');
  return poll;
};

/** Vote for an option. Voting again for the same option takes the vote back. */
const vote = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  const poll = findPoll(group, req.params.pollId);
  const option = poll.options.id(req.body.optionId);
  if (!option) throw new HttpError(404, 'Option not found.');
  const hadVoted = option.votes.some((v) => same(v, req.user._id));
  (poll.allowMultiple ? [option] : poll.options).forEach((o) => o.votes.pull(req.user._id));
  if (!hadVoted) option.votes.push(req.user._id);
  await group.save();
  res.json({ success: true, poll });
});

const closePoll = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  const poll = findPoll(group, req.params.pollId);
  if (!same(poll.createdBy, req.user._id)) requireOwner(group, req.user._id);
  poll.isOpen = false;
  await group.save();
  res.json({ success: true, poll });
});

const addGroupExpense = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  const { title, amount, category } = req.body;
  const memberIds = activeMembers(group).map((m) => String(m.user));
  const splitBetween = [...new Set(req.body.splitBetween || memberIds)];
  if (splitBetween.length === 0 || splitBetween.some((id) => !memberIds.includes(id))) {
    throw new HttpError(400, 'Choose at least one active member to split with.');
  }
  const shares = splitEqually(amount, splitBetween.length);
  group.groupExpenses.push({
    title, amount, category, paidBy: req.user._id,
    splits: splitBetween.map((user, i) => ({ user, amount: shares[i], settled: same(user, req.user._id) }))
  });
  await group.save();
  res.status(201).json({ success: true, expense: group.groupExpenses.at(-1) });
});

const getBalances = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  await group.populate('members.user', 'name');
  const names = new Map(group.members.map((m) => [String(m.user._id), m.user.name]));
  const { balances, debts } = summariseDebts(group.groupExpenses);
  res.json({
    success: true,
    totalGroupSpend: group.groupExpenses.reduce((sum, e) => sum + e.amount, 0),
    balances: [...names].map(([user, name]) => ({ user, name, amount: balances[user] || 0 })),
    debts: debts.map((d) => ({ ...d, fromName: names.get(d.from), toName: names.get(d.to) }))
  });
});

/** POST /api/groups/:id/settle { memberId }: mark everything between you and that member as paid. */
const settleUp = asyncHandler(async (req, res) => {
  const group = await findGroup(req.params.id, req.user._id);
  const { memberId } = req.body;
  let settled = 0;
  group.groupExpenses.forEach((expense) => expense.splits.forEach((split) => {
    const between = (same(expense.paidBy, req.user._id) && same(split.user, memberId)) ||
      (same(expense.paidBy, memberId) && same(split.user, req.user._id));
    if (between && !split.settled) {
      split.settled = true;
      settled += 1;
    }
  }));
  if (settled === 0) throw new HttpError(409, 'There is nothing to settle with that member.');
  await group.save();
  res.json({ success: true, settled });
});

const sendMessage = asyncHandler(async (req, res) => {
  const { _id } = await findGroup(req.params.id, req.user._id);
  await Group.updateOne({ _id }, {
    $push: { chatMessages: { $each: [{ user: req.user._id, message: req.body.message }], $slice: -MAX_MESSAGES } }
  });
  res.status(201).json({ success: true });
});

module.exports = {
  getGroups, createGroup, getGroup, updateGroup, deleteGroup, joinByCode, leaveGroup, createPoll, vote, closePoll,
  addGroupExpense, getBalances, settleUp, sendMessage
};
