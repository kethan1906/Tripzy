/**
 * Trip Model
 * Core trip planning data structure
 */

const mongoose = require('mongoose');

const destinationSchema = new mongoose.Schema({
  name: { type: String, required: true },
  city: String,
  country: String,
  coordinates: {
    lat: Number,
    lng: Number
  },
  arrivalDate: Date,
  departureDate: Date,
  nights: Number
}, { _id: false });

const tripSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: [true, 'Trip title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: String,
  destinations: [destinationSchema],
  startDate: {
    type: Date,
    required: [true, 'Start date is required']
  },
  endDate: {
    type: Date,
    required: [true, 'End date is required']
  },
  duration: Number,  // days, set before saving
  budget: {
    total: { type: Number, required: [true, 'Budget is required'], min: [0, 'Budget cannot be negative'] },
    currency: { type: String, default: 'USD' }
  },
  interests: [{
    type: String,
    enum: ['culture', 'nature', 'adventure', 'food', 'shopping', 'history', 'photography', 'nightlife', 'wellness', 'sports']
  }],
  travelStyle: {
    type: String,
    enum: ['budget', 'comfort', 'luxury'],
    default: 'comfort'
  },
  status: {
    type: String,
    enum: ['planning', 'confirmed', 'ongoing', 'completed', 'cancelled'],
    default: 'planning'
  },
  notes: { type: String, maxlength: [2000, 'Notes cannot exceed 2000 characters'] }
}, {
  timestamps: true
});

tripSchema.path('endDate').validate(function endsAfterStart(value) {
  return !this.startDate || value >= this.startDate;
}, 'End date cannot be before the start date');

// Duration counts both the first and the last day.
tripSchema.pre('save', function setDuration() {
  this.duration = Math.round((this.endDate - this.startDate) / 86400000) + 1;
});

// Index for efficient queries
tripSchema.index({ user: 1, status: 1 });
tripSchema.index({ startDate: 1 });

module.exports = mongoose.model('Trip', tripSchema);
