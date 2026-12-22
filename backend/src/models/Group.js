/**
 * Group Model
 * Members, shared trip and itinerary, polls, split expenses and chat.
 */
const crypto = require('crypto');
const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const memberSchema = new mongoose.Schema({
  user: { type: ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['owner', 'member'], default: 'member' },
  joinedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['active', 'left'], default: 'active' }
}, { _id: false });

const pollSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true, maxlength: 200 },
  options: [{ label: { type: String, required: true, trim: true, maxlength: 100 }, votes: [{ type: ObjectId, ref: 'User' }] }],
  createdBy: { type: ObjectId, ref: 'User' },
  isOpen: { type: Boolean, default: true },
  allowMultiple: { type: Boolean, default: false }
}, { timestamps: true });

const groupExpenseSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  amount: { type: Number, required: true, min: 0.01 },
  currency: { type: String, default: 'USD' },
  category: { type: String, default: 'misc' },
  paidBy: { type: ObjectId, ref: 'User', required: true },
  splits: [{
    user: { type: ObjectId, ref: 'User' },
    amount: Number,
    settled: { type: Boolean, default: false },
    _id: false
  }]
}, { timestamps: true });

const groupSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Group name is required'], trim: true, maxlength: 100 },
  description: { type: String, maxlength: 500 },
  trip: { type: ObjectId, ref: 'Trip' },
  itinerary: { type: ObjectId, ref: 'Itinerary' },
  members: [memberSchema],
  polls: [pollSchema],
  groupExpenses: [groupExpenseSchema],
  inviteCode: { type: String, unique: true, sparse: true },
  chatMessages: [{
    user: { type: ObjectId, ref: 'User' },
    message: String,
    timestamp: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

groupSchema.index({ 'members.user': 1 });

groupSchema.pre('save', function setInviteCode() {
  if (!this.inviteCode) this.inviteCode = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
});

module.exports = mongoose.model('Group', groupSchema);
