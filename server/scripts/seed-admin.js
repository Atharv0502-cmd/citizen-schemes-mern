'use strict';
/* Creates (or updates the password of) the first admin from ADMIN_EMAIL / ADMIN_PASSWORD in server/.env.
   There is NO public admin registration; this script is the only way to create an admin. */
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');

(async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Portal Administrator').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Set a valid ADMIN_EMAIL in server/.env');
  if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters (set it in server/.env)');
  await connectDB();
  let u = await User.findOne({ email }).select('+password');
  if (u && u.role !== 'admin') throw new Error('That email already belongs to a citizen account. Use a different ADMIN_EMAIL.');
  if (u) { u.password = password; u.name = name; u.isActive = true; u.tokenVersion = (u.tokenVersion || 0) + 1; await u.save(); console.log('Admin already existed: password reset and sessions revoked ->', email); }
  else { await User.create({ name, email, password, role: 'admin' }); console.log('Admin created ->', email); }
  await disconnectDB();
})().catch((e) => { console.error('seed:admin failed:', e.message); process.exit(1); });
