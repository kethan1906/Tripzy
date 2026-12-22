/**
 * LiveTrip Model
 * One run through an itinerary: its stops, progress and the traveller's position.
 */
const mongoose = require('mongoose');

const locationPointSchema = new mongoose.Schema({
  lat: Number,
  lng: Number,
  timestamp: { type: Date, default: Date.now },
  accuracy: Number
}, { _id: false });

const tripStepSchema = new mongoose.Schema({
  order: Number,
  day: Number,
  time: String,             // local clock time at the destination, e.g. "09:00"
  scheduledTime: Date,      // the same moment as an instant
  actualTime: Date,
  title: String,
  description: String,
  city: String,
  type: { type: String, enum: ['activity', 'meal'], default: 'activity' },
  location: {
    name: String,
    address: String,
    coordinates: { lat: Number, lng: Number }
  },
  status: { type: String, enum: ['upcoming', 'active', 'completed', 'skipped'], default: 'upcoming' },
  crowdLevel: { type: String, enum: ['low', 'medium', 'high'] }
}, { _id: true });

const liveTripSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip' },
  itinerary: { type: mongoose.Schema.Types.ObjectId, ref: 'Itinerary' },
  status: { type: String, enum: ['active', 'paused', 'completed'], default: 'active' },
  currentStepIndex: { type: Number, default: 0 },
  steps: [tripStepSchema],
  locationHistory: [locationPointSchema],
  currentLocation: locationPointSchema,
  stats: {
    startedAt: Date,
    completedAt: Date,
    totalDistance: { type: Number, default: 0 },   // km travelled while tracking
    stepsCompleted: { type: Number, default: 0 }
  }
}, { timestamps: true });

liveTripSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model('LiveTrip', liveTripSchema);
