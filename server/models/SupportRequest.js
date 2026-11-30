'use strict';
const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  ticket: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  name: { type: String, required: true }, email: { type: String, required: true },
  topic: { type: String, required: true }, reference: { type: String, default: '' },
  message: { type: String, required: true },
  status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
  adminNote: String
}, { timestamps: true });
schema.index({ createdAt: -1 });
module.exports = mongoose.model('SupportRequest', schema);
