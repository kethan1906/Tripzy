/**
 * Creates (or recreates) one demo account with trips, a booking, expenses, an itinerary and a group.
 * Only data belonging to the demo accounts is removed; other users are left alone.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Trip = require('../models/Trip');
const Booking = require('../models/Booking');
const Itinerary = require('../models/Itinerary');
const LiveTrip = require('../models/LiveTrip');
const Group = require('../models/Group');
const { Expense, Alert } = require('../models/ExpenseAlert');
const { search } = require('../services/searchService');
const { buildItinerary } = require('../services/itineraryService');
const { splitEqually } = require('../services/splitService');
const { isoDate, addDays } = require('./geo');

const DEMO = { name: 'Alex Traveler', email: 'demo@tripzy.com', password: 'demo1234' };
const FRIEND = { name: 'Priya Rao', email: 'priya@tripzy.com', password: 'demo1234' };

const removeDemoData = async () => {
  const users = await User.find({ email: { $in: [DEMO.email, FRIEND.email] } }).distinct('_id');
  await Promise.all([Trip, Booking, Itinerary, LiveTrip, Expense, Alert].map((M) => M.deleteMany({ user: { $in: users } })));
  await Group.deleteMany({ 'members.user': { $in: users } });
  await User.deleteMany({ _id: { $in: users } });
};

const seed = async () => {
  await removeDemoData();
  const [user, friend] = [await User.create(DEMO), await User.create(FRIEND)];
  const today = isoDate(new Date());
  const day = (offset) => new Date(isoDate(addDays(today, offset)));

  const hyderabad = await Trip.create({
    user: user._id, title: 'Hyderabad long weekend', description: 'Forts, lakes and biryani.',
    destinations: [{ name: 'Hyderabad', country: 'India' }], startDate: day(5), endDate: day(8),
    budget: { total: 900 }, interests: ['history', 'food', 'photography'], travelStyle: 'comfort', status: 'confirmed'
  });
  await Trip.create({
    user: user._id, title: 'Tokyo in spring', destinations: [{ name: 'Tokyo', country: 'Japan' }],
    startDate: day(95), endDate: day(103), budget: { total: 4500 }, interests: ['culture', 'food', 'shopping'], status: 'planning'
  });
  const mumbai = await Trip.create({
    user: user._id, title: 'Mumbai weekend', destinations: [{ name: 'Mumbai', country: 'India' }],
    startDate: day(-32), endDate: day(-30), budget: { total: 700 }, interests: ['food', 'photography'], status: 'completed'
  });

  const plan = await buildItinerary({
    destinations: ['Hyderabad'], duration: hyderabad.duration, budget: 900, interests: hyderabad.interests, startDate: hyderabad.startDate
  });
  const itinerary = await Itinerary.create({ ...plan, user: user._id, trip: hyderabad._id });

  const [hotel] = search('hotel', { city: 'Hyderabad', checkIn: isoDate(day(5)), checkOut: isoDate(day(8)), guests: '2' }).filter((h) => h.stars === 4);
  const taxes = Math.round(hotel.price * 10) / 100;
  const booking = await Booking.create({
    user: user._id, trip: hyderabad._id, type: 'hotel', hotel,
    pricing: { basePrice: hotel.price, taxes, totalPrice: hotel.price + taxes }
  });
  await Expense.create({
    user: user._id, trip: hyderabad._id, booking: booking._id, category: 'accommodation', title: hotel.name,
    amount: booking.pricing.totalPrice, paymentMethod: 'online'
  });

  await Expense.insertMany([
    ['transport', 'Return train tickets', 96, -32], ['accommodation', 'Guesthouse, 2 nights', 150, -32], ['food', 'Seafood dinner', 42, -32],
    ['activities', 'Elephanta ferry and entry', 38, -31], ['food', 'Street food walk', 18, -31], ['shopping', 'Colaba market', 55, -31],
    ['transport', 'Cabs', 34, -30], ['food', 'Brunch', 26, -30]
  ].map(([category, title, amount, offset]) => ({ user: user._id, trip: mumbai._id, category, title, amount, date: day(offset) })));

  const people = [user._id, friend._id];
  const splits = (amount, paidBy) => splitEqually(amount, 2).map((share, i) => ({ user: people[i], amount: share, settled: people[i] === paidBy }));
  await Group.create({
    name: 'Hyderabad crew', description: 'Planning the long weekend together.', trip: hyderabad._id, itinerary: itinerary._id,
    members: [{ user: user._id, role: 'owner' }, { user: friend._id }],
    polls: [{
      question: 'Where should we have dinner on day one?', createdBy: user._id,
      options: [{ label: 'Near Charminar', votes: [friend._id] }, { label: 'Lakeside', votes: [] }]
    }],
    groupExpenses: [
      { title: 'Hotel deposit', amount: 120, category: 'accommodation', paidBy: user._id, splits: splits(120, user._id) },
      { title: 'Fort tickets', amount: 25, category: 'activities', paidBy: friend._id, splits: splits(25, friend._id) }
    ],
    chatMessages: [
      { user: friend._id, message: 'Booked my train, reaching by 8 am.' },
      { user: user._id, message: 'Great. Vote on dinner when you can.' }
    ]
  });
};

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set. Copy .env.example to .env first.');
  await mongoose.connect(process.env.MONGODB_URI);
  await seed();
  console.log(`Demo data ready. Sign in with ${DEMO.email} / ${DEMO.password}`);
};

if (require.main === module) {
  run()
    .catch((err) => { console.error(`Seeding failed: ${err.message}`); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}

module.exports = { seed, DEMO, FRIEND };
