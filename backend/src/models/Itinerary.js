/**
 * Itinerary Model
 * Day-by-day plans produced by services/itineraryService.js
 */

const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  time: String,       // e.g. "09:00"
  title: String,
  description: String,
  location: {
    name: String,
    address: String,
    coordinates: { lat: Number, lng: Number }
  },
  duration: Number,   // minutes
  category: {
    type: String,
    enum: ['sightseeing', 'food', 'transport', 'accommodation', 'activity', 'rest', 'shopping']
  },
  estimatedCost: Number,
  currency: { type: String, default: 'USD' },
  crowdLevel: { type: String, enum: ['low', 'medium', 'high'] },
  weatherDependant: { type: Boolean, default: false },
  tips: [String]
}, { _id: true });

const dayPlanSchema = new mongoose.Schema({
  day: Number,
  date: Date,
  theme: String,      // e.g. "Historical Sites & Culture"
  location: String,
  weather: {
    condition: String,
    temperature: Number,
    description: String
  },
  crowdForecast: {
    level: { type: String, enum: ['low', 'medium', 'high'] },
    score: Number,    // 0-100
    peakHours: [String],
    source: { type: String, enum: ['model', 'rules'] }
  },
  activities: [activitySchema],
  estimatedDayCost: Number
}, { _id: false });

const itinerarySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  trip: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Trip'
  },
  title: String,
  version: { type: Number, default: 1 },
  isActive: { type: Boolean, default: true },

  // Generation parameters
  params: {
    budget: Number,
    duration: Number,
    interests: [String],
    travelStyle: String,
    groupSize: Number,
    startDate: Date,
    destinations: [String]
  },

  days: [dayPlanSchema],

  summary: {
    totalDays: Number,
    totalEstimatedCost: Number,
    currency: { type: String, default: 'USD' },
    topAttractions: [String],
    withinBudget: Boolean
  },

  // Track dynamic updates
  updates: [{
    timestamp: { type: Date, default: Date.now },
    reason: { type: String, enum: ['conditions', 'manual_edit'] },
    changes: String,
    previousVersion: Number
  }]
}, {
  timestamps: true
});

itinerarySchema.index({ user: 1, trip: 1 });

module.exports = mongoose.model('Itinerary', itinerarySchema);
