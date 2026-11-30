'use strict';
const crypto = require('crypto');
const SupportRequest = require('../models/SupportRequest');
const asyncHandler = require('../utils/asyncHandler');
const { clean } = require('../utils/text');

exports.create = asyncHandler(async (req, res) => {
  const b = req.body;
  const doc = await SupportRequest.create({
    ticket: 'SR' + Date.now().toString().slice(-6) + crypto.randomInt(100, 999), user: req.user ? req.user._id : null,
    name: clean(b.name, 80), email: clean(b.email, 120).toLowerCase(), topic: clean(b.topic, 60), reference: clean(b.ref || '', 16).toUpperCase(), message: clean(b.message, 1500)
  });
  res.status(201).json({ success: true, message: 'Support request received', ticket: doc.ticket });
});
