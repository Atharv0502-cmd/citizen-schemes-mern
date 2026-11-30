'use strict';
const jwt = require('jsonwebtoken');
const env = require('../config/env');

/* Citizen tokens and admin tokens use DIFFERENT secrets and audiences, so one can never be accepted as the other. */
const signUserToken = (user) => jwt.sign({ sub: String(user._id), role: 'user', tv: user.tokenVersion || 0 }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN, audience: 'citizen' });
const signAdminToken = (user) => jwt.sign({ sub: String(user._id), role: 'admin', tv: user.tokenVersion || 0 }, env.ADMIN_JWT_SECRET, { expiresIn: env.ADMIN_JWT_EXPIRES_IN, audience: 'admin' });
const verifyUserToken = (t) => jwt.verify(t, env.JWT_SECRET, { audience: 'citizen' });
const verifyAdminToken = (t) => jwt.verify(t, env.ADMIN_JWT_SECRET, { audience: 'admin' });

module.exports = { signUserToken, signAdminToken, verifyUserToken, verifyAdminToken };
