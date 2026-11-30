'use strict';
const User = require('../models/User');
const Scheme = require('../models/Scheme');
const Application = require('../models/Application');
const SupportRequest = require('../models/SupportRequest');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signAdminToken } = require('../utils/token');
const { clean, escapeRegex } = require('../utils/text');
const { view } = require('./applicationController');
const svc = require('../services/schemeService');

const int = (v, d, min, max) => { const n = parseInt(v, 10); return Number.isNaN(n) ? d : Math.min(max, Math.max(min, n)); };
const GENERIC = 'Invalid admin credentials';

exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase().trim() }).select('+password');
  /* Citizen accounts get exactly the same failure as a wrong password. */
  if (!user || user.role !== 'admin' || !(await user.comparePassword(req.body.password))) throw new ApiError(401, GENERIC);
  if (!user.isActive) throw new ApiError(403, 'This admin account is disabled');
  user.lastLoginAt = new Date(); await user.save();
  res.json({ success: true, message: 'Admin logged in', token: signAdminToken(user), admin: user.toSafe() });
});

exports.me = asyncHandler(async (req, res) => res.json({ success: true, admin: req.user.toSafe() }));

exports.dashboard = asyncHandler(async (req, res) => {
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 6);
  const [totalUsers, activeUsers, totalSchemes, totalApplications, recent, recentApps, byStatusRows, last7, openSupport, appsPerScheme] = await Promise.all([
    User.countDocuments({ role: 'user' }), User.countDocuments({ role: 'user', isActive: true }), Scheme.countDocuments({}), Application.countDocuments({}),
    User.find({ role: 'user' }).sort({ createdAt: -1 }).limit(8).select('name email phone createdAt isActive').lean(),
    Application.find({}).sort({ createdAt: -1 }).limit(8).lean(),
    Application.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    User.find({ role: 'user', createdAt: { $gte: since } }).select('createdAt').lean(),
    SupportRequest.countDocuments({ status: 'open' }),
    Application.aggregate([{ $group: { _id: '$schemeName', n: { $sum: 1 } } }])
  ]);
  const byStatus = {}; byStatusRows.forEach((r) => { byStatus[r._id] = r.n; });
  const days = []; for (let i = 0; i < 7; i++) { const d = new Date(since); d.setDate(since.getDate() + i); days.push({ date: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-IN', { weekday: 'short' }), count: 0, _d: d.toDateString() }); }
  last7.forEach((u) => { const k = new Date(u.createdAt).toDateString(); const row = days.find((d) => d._d === k); if (row) row.count++; });
  const all = await svc.getAll();
  const bySector = svc.CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: all.filter((s) => s.categories.includes(c.id)).length }));
  res.json({
    success: true,
    stats: { totalUsers, activeUsers, inactiveUsers: totalUsers - activeUsers, totalSchemes, totalApplications, openSupport, byStatus },
    registrationsLast7Days: days.map(({ _d, ...r }) => r),
    recentRegistrations: recent.map((u) => ({ id: String(u._id), name: u.name, email: u.email, phone: u.phone, isActive: u.isActive, createdAt: u.createdAt })),
    recentApplications: recentApps.map((a) => ({ id: String(a._id), reference: a.reference, schemeName: a.schemeName, applicant: a.applicant.fullName, status: a.status, createdAt: a.createdAt })),
    topSchemes: appsPerScheme.sort((a, b) => b.n - a.n).slice(0, 5).map((r) => ({ schemeName: r._id, count: r.n })),
    schemesBySector: bySector
  });
});

/* ---- users ---- */
exports.users = asyncHandler(async (req, res) => {
  const page = int(req.query.page, 1, 1, 100000), size = int(req.query.limit, 10, 1, 100);
  const filter = { role: 'user' };
  const q = clean(req.query.q || '', 80);
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ name: rx }, { email: rx }, { phone: rx }]; }
  if (req.query.status === 'active') filter.isActive = true; else if (req.query.status === 'inactive') filter.isActive = false;
  const sorts = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, name: { name: 1 } };
  const [total, users] = await Promise.all([User.countDocuments(filter), User.find(filter).sort(sorts[req.query.sort] || sorts.newest).skip((page - 1) * size).limit(size).lean()]);
  const counts = await Application.aggregate([{ $match: { user: { $in: users.map((u) => u._id) } } }, { $group: { _id: '$user', n: { $sum: 1 } } }]);
  const cm = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({
    success: true, total, page, pageSize: size, pages: Math.max(1, Math.ceil(total / size)),
    items: users.map((u) => ({ id: String(u._id), name: u.name, email: u.email, phone: u.phone, isActive: u.isActive, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt || null, applications: cm.get(String(u._id)) || 0 }))
  });
});

exports.userDetail = asyncHandler(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: 'user' }).lean();
  if (!u) throw new ApiError(404, 'User not found');
  const apps = await Application.find({ user: u._id }).sort({ createdAt: -1 }).lean();
  res.json({
    success: true,
    user: { id: String(u._id), name: u.name, email: u.email, phone: u.phone, isActive: u.isActive, createdAt: u.createdAt, updatedAt: u.updatedAt, lastLoginAt: u.lastLoginAt || null, profile: u.profile || null, bookmarkCount: (u.bookmarks || []).length },
    applications: apps.map(view)
  });
});

exports.setUserStatus = asyncHandler(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: 'user' });
  if (!u) throw new ApiError(404, 'User not found');
  u.isActive = !!req.body.isActive; if (!u.isActive) u.tokenVersion = (u.tokenVersion || 0) + 1;
  await u.save();
  res.json({ success: true, message: u.isActive ? 'User activated' : 'User deactivated', user: { id: String(u._id), isActive: u.isActive } });
});

exports.deleteUser = asyncHandler(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) throw new ApiError(404, 'User not found');
  if (u.role === 'admin') throw new ApiError(403, 'Admin accounts cannot be deleted from the dashboard');
  const r = await Application.deleteMany({ user: u._id });
  await SupportRequest.updateMany({ user: u._id }, { $set: { user: null } });
  await u.deleteOne();
  res.json({ success: true, message: 'User and their applications were deleted', deletedApplications: r.deletedCount });
});

/* ---- applications ---- */
exports.applications = asyncHandler(async (req, res) => {
  const page = int(req.query.page, 1, 1, 100000), size = int(req.query.limit, 10, 1, 100);
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  const q = clean(req.query.q || '', 80);
  if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ reference: rx }, { schemeName: rx }, { 'applicant.fullName': rx }]; }
  const [total, items] = await Promise.all([Application.countDocuments(filter), Application.find(filter).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size).populate('user', 'name email').lean()]);
  res.json({ success: true, total, page, pageSize: size, pages: Math.max(1, Math.ceil(total / size)), items: items.map((a) => ({ ...view(a), user: a.user ? { id: String(a.user._id), name: a.user.name, email: a.user.email } : null })) });
});

exports.applicationDetail = asyncHandler(async (req, res) => {
  const a = await Application.findById(req.params.id).populate('user', 'name email phone').lean();
  if (!a) throw new ApiError(404, 'Application not found');
  res.json({ success: true, application: { ...view(a), user: a.user ? { id: String(a.user._id), name: a.user.name, email: a.user.email, phone: a.user.phone } : null } });
});

exports.updateApplicationStatus = asyncHandler(async (req, res) => {
  const a = await Application.findById(req.params.id);
  if (!a) throw new ApiError(404, 'Application not found');
  if (a.status === 'withdrawn') throw new ApiError(409, 'A withdrawn application cannot be changed');
  const note = clean(req.body.note || '', 300);
  if (req.body.status === 'rejected' && !note) throw new ApiError(400, 'Provide a reason when rejecting an application');
  a.status = req.body.status; a.adminRemarks = note || a.adminRemarks;
  a.statusHistory.push({ status: req.body.status, note: note || `Status changed to ${req.body.status.replace(/_/g, ' ')}`, at: new Date() });
  await a.save();
  res.json({ success: true, message: 'Status updated', application: view(a) });
});

/* ---- support ---- */
exports.support = asyncHandler(async (req, res) => {
  const page = int(req.query.page, 1, 1, 100000), size = int(req.query.limit, 10, 1, 100);
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  const [total, items] = await Promise.all([SupportRequest.countDocuments(filter), SupportRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size).lean()]);
  res.json({ success: true, total, page, pageSize: size, pages: Math.max(1, Math.ceil(total / size)), items: items.map((s) => ({ id: String(s._id), ticket: s.ticket, name: s.name, email: s.email, topic: s.topic, reference: s.reference, message: s.message, status: s.status, adminNote: s.adminNote || '', createdAt: s.createdAt })) });
});

exports.updateSupport = asyncHandler(async (req, res) => {
  const s = await SupportRequest.findById(req.params.id);
  if (!s) throw new ApiError(404, 'Support request not found');
  s.status = req.body.status; if (req.body.adminNote !== undefined) s.adminNote = clean(req.body.adminNote, 500);
  await s.save();
  res.json({ success: true, message: 'Support request updated' });
});
