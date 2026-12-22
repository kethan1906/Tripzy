/**
 * Booking Model
 * A booked offer from the simulated inventory (see services/searchService.js).
 */
const crypto = require('crypto');
const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', index: true },
  type: { type: String, enum: ['flight', 'train', 'bus', 'hotel', 'tour_guide'], required: true },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
  bookingReference: { type: String, unique: true },

  // Flights, trains and buses. Times are the local clock times shown in the search results.
  transport: {
    from: String, to: String, departureTime: Date, arrivalTime: Date, duration: String,
    carrier: String, number: String, class: String, passengers: Number, _id: false
  },
  hotel: {
    name: String, city: String, checkIn: Date, checkOut: Date, nights: Number,
    roomType: String, rooms: Number, guests: Number, stars: Number, _id: false
  },
  tourGuide: { name: String, city: String, date: Date, hours: Number, _id: false },

  pricing: {
    basePrice: { type: Number, required: true },
    taxes: { type: Number, default: 0 },
    totalPrice: { type: Number, required: true },
    currency: { type: String, default: 'USD' }
  }
}, { timestamps: true });

bookingSchema.pre('validate', function setReference() {
  if (!this.bookingReference) {
    this.bookingReference = `TZ-${(this.type || '').slice(0, 3).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  }
});

bookingSchema.index({ user: 1, type: 1, status: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
