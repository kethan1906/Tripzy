/**
 * Expense and Alert models
 */

const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  trip: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Trip',
    index: true
  },
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking'
  },
  category: {
    type: String,
    enum: ['transport', 'accommodation', 'food', 'activities', 'shopping', 'health', 'communication', 'misc'],
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  amount: {
    type: Number,
    required: true,
    min: [0.01, 'Amount must be greater than zero']
  },
  currency: {
    type: String,
    default: 'USD'
  },
  date: {
    type: Date,
    default: Date.now
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'online', 'other'],
    default: 'card'
  },
  notes: String
}, {
  timestamps: true
});

expenseSchema.index({ trip: 1, category: 1 });
expenseSchema.index({ user: 1, date: -1 });

const Expense = mongoose.model('Expense', expenseSchema);

// ─── Alert Model ──────────────────────────────────────────────────────────────

const alertSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  trip: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Trip'
  },
  type: {
    type: String,
    enum: ['weather', 'crowd', 'safety', 'booking', 'itinerary', 'system'],
    required: true
  },
  severity: {
    type: String,
    enum: ['info', 'warning', 'danger', 'critical'],
    default: 'info'
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  isRead: { type: Boolean, default: false },
  action: {
    label: String,
    url: String
  },
  dedupeKey: String   // set on generated alerts so they are created only once
}, {
  timestamps: true
});

alertSchema.index({ user: 1, isRead: 1, createdAt: -1 });
alertSchema.index({ trip: 1 });
alertSchema.index(
  { user: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } }
);

const Alert = mongoose.model('Alert', alertSchema);

module.exports = { Expense, Alert };
