'use strict';
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signUserToken } = require('../utils/token');
const { clean } = require('../utils/text');
const Scheme = require('../models/Scheme');

exports.updateProfile = asyncHandler(async (req, res) => {
  const u = req.user;
  if (req.body.name !== undefined) u.name = clean(req.body.name, 80);
  if (req.body.phone !== undefined) u.phone = clean(req.body.phone, 15);
  await u.save();
  res.json({ success: true, message: 'Profile updated', user: u.toSafe() });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const u = await User.findById(req.user._id).select('+password');
  if (!(await u.comparePassword(req.body.currentPassword))) throw new ApiError(400, 'Current password is incorrect');
  u.password = req.body.newPassword; u.tokenVersion = (u.tokenVersion || 0) + 1; await u.save();
  res.json({ success: true, message: 'Password changed', token: signUserToken(u) });
});

exports.setEligibilityProfile = asyncHandler(async (req, res) => {
  const b = req.body.profile || {};
  req.user.profile = {
    age: b.age === '' || b.age == null ? undefined : Number(b.age), gender: clean(b.gender, 20), state: clean(b.state, 60), area: clean(b.area, 20),
    occupation: clean(b.occupation, 30), category: clean(b.category, 20), income: clean(b.income, 10), disability: b.pwd === 'yes' || b.disability === true,
    objectives: Array.isArray(b.objectives) ? b.objectives.slice(0, 12).map((x) => clean(x, 30)) : []
  };
  await req.user.save();
  res.json({ success: true, profile: req.user.profile });
});

exports.getBookmarks = asyncHandler(async (req, res) => res.json({ success: true, bookmarks: req.user.bookmarks }));

exports.setBookmarks = asyncHandler(async (req, res) => {
  const slugs = [...new Set(req.body.bookmarks.map((s) => String(s)))].slice(0, 500);
  const valid = await Scheme.find({ slug: { $in: slugs } }).select('slug').lean();
  const ok = new Set(valid.map((v) => v.slug));
  req.user.bookmarks = slugs.filter((s) => ok.has(s));
  await req.user.save();
  res.json({ success: true, bookmarks: req.user.bookmarks });
});
