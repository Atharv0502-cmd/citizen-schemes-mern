'use strict';
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyUserToken, verifyAdminToken } = require('../utils/token');

const bearer = (req) => { const h = req.headers.authorization || ''; return h.startsWith('Bearer ') ? h.slice(7).trim() : null; };

function make(verify, wantRole, label) {
  return asyncHandler(async (req, res, next) => {
    const t = bearer(req);
    if (!t) throw new ApiError(401, `${label} authentication required`);
    let payload;
    try { payload = verify(t); } catch (e) { throw new ApiError(401, e.name === 'TokenExpiredError' ? 'Session expired. Please log in again.' : 'Invalid authentication token'); }
    if (payload.role !== wantRole) throw new ApiError(403, 'Access denied');
    const user = await User.findById(payload.sub);
    if (!user || user.role !== wantRole || (user.tokenVersion || 0) !== payload.tv) throw new ApiError(401, 'Session is no longer valid. Please log in again.');
    if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');
    req.user = user;
    next();
  });
}
/* Citizen routes: only tokens signed with JWT_SECRET for role "user" are accepted. */
const protect = make(verifyUserToken, 'user', 'Citizen');
/* Admin routes: only tokens signed with ADMIN_JWT_SECRET for role "admin" are accepted (a citizen token can never pass). */
const adminOnly = make(verifyAdminToken, 'admin', 'Admin');

/* Attaches req.user when a valid citizen token is present, but never rejects. */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const t = bearer(req);
  if (t) { try { const p = verifyUserToken(t); const u = await User.findById(p.sub); if (u && u.isActive && u.role === 'user' && (u.tokenVersion || 0) === p.tv) req.user = u; } catch (e) { /* ignore */ } }
  next();
});
module.exports = { protect, adminOnly, optionalAuth };
