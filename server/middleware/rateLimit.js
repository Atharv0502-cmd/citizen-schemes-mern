'use strict';
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const mk = (windowMs, max, message) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, skip: () => env.isTest, message: { success: false, message } });
module.exports = {
  authLimiter: mk(15 * 60 * 1000, 30, 'Too many attempts. Please try again in a few minutes.'),
  adminLoginLimiter: mk(15 * 60 * 1000, 8, 'Too many admin login attempts. Try again later.'),
  apiLimiter: mk(60 * 1000, 300, 'Too many requests. Slow down.'),
  supportLimiter: mk(60 * 60 * 1000, 10, 'Too many support requests. Try again later.')
};
