'use strict';
const crypto = require('crypto');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');
const { signUserToken } = require('../utils/token');
const { clean } = require('../utils/text');

const GENERIC = 'Invalid email or password';

exports.register = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase().trim();
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists');
  const user = await User.create({ name: clean(req.body.name, 80), email, phone: clean(req.body.phone || '', 15), password: req.body.password, ...(req.body.state ? { profile: { state: clean(req.body.state, 60) } } : {}) });
  res.status(201).json({ success: true, message: 'Account created successfully', token: signUserToken(user), user: user.toSafe() });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase().trim() }).select('+password');
  /* Admin accounts cannot sign in through the citizen portal: the response is identical to a wrong password. */
  if (!user || user.role !== 'user' || !(await user.comparePassword(req.body.password))) throw new ApiError(401, GENERIC);
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated. Contact support.');
  user.lastLoginAt = new Date(); await user.save();
  res.json({ success: true, message: 'Logged in successfully', token: signUserToken(user), user: user.toSafe() });
});

exports.me = asyncHandler(async (req, res) => res.json({ success: true, user: req.user.toSafe() }));

/* JWTs are stateless; logout bumps tokenVersion so the token is revoked server-side too. */
exports.logout = asyncHandler(async (req, res) => {
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1; await req.user.save();
  res.json({ success: true, message: 'Logged out' });
});

/* No email service is configured: in non-production the one-time token is returned in the response so the flow can be tested. */
exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase().trim(), role: 'user' });
  const out = { success: true, message: 'If an account exists for that email, a reset code has been issued.' };
  if (user && user.isActive) {
    const token = crypto.randomBytes(24).toString('hex');
    user.resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    user.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    if (!env.isProd) out.devResetToken = token;
  }
  res.json(out);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const hash = crypto.createHash('sha256').update(req.body.token).digest('hex');
  const user = await User.findOne({ email: req.body.email.toLowerCase().trim(), role: 'user', resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } }).select('+resetTokenHash +resetTokenExpires +password');
  if (!user) throw new ApiError(400, 'Reset code is invalid or has expired');
  user.password = req.body.password; user.resetTokenHash = undefined; user.resetTokenExpires = undefined; user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  res.json({ success: true, message: 'Password updated. You can log in now.' });
});
