'use strict';
/* Integration tests: real Express app + real Mongoose models against a MongoDB-compatible server.
   Uses a throw-away database (citizen_schemes_test) that is dropped at the end. Run: npm test */
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/citizen_schemes_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-test-jwt-secret-test-jwt';
process.env.ADMIN_JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'test-admin-secret-test-admin-secret-xx';
process.env.BCRYPT_ROUNDS = '4';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Scheme = require('../models/Scheme');
const Application = require('../models/Application');
const { deriveScheme, parseRows } = require('../utils/deriveScheme');
const svc = require('../services/schemeService');

const api = request(app);
const PW = 'Sup3rSecret1';
const ADMIN_PW = 'AdminPassw0rd!x';
let userToken, adminToken, userId, appId, ref, slug;

before(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Scheme.init(), Application.init()]);
  // a diverse sample of the real dataset: first 5 central + first 5 of several states + female-targeted + PwD-targeted
  const rows = parseRows(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tableConvert.com_s8ei9w.json'), 'utf8')));
  const pick = [], seen = {};
  for (const [g, r] of rows) { const k = g || 'x'; seen[k] = (seen[k] || 0) + 1; if (seen[k] <= 3) pick.push([g, r]); }
  const docs = pick.slice(0, 120).map(([g, r]) => deriveScheme(g, r));
  await Scheme.insertMany(docs);
  slug = docs[0].slug;
  await User.create({ name: 'Test Admin', email: 'admin@example.test', password: ADMIN_PW, role: 'admin' });
});
after(async () => { await mongoose.connection.dropDatabase(); await disconnectDB(); });

test('health endpoint reports db connected and sets security headers', async () => {
  const r = await api.get('/api/health').expect(200);
  assert.equal(r.body.db, 'connected');
  assert.ok(r.headers['x-content-type-options']);
  assert.equal(r.headers['x-powered-by'], undefined);
});

test('registration validates input', async () => {
  const bad = await api.post('/api/auth/register').send({ name: 'A', email: 'nope', password: 'short' }).expect(400);
  assert.equal(bad.body.success, false); assert.ok(bad.body.errors.length >= 2);
  await api.post('/api/auth/register').send({ name: 'Asha Rao', email: 'asha@example.test', password: 'alllettersonly' }).expect(400);
});

test('registration creates user, hashes password with bcrypt, never returns it', async () => {
  const r = await api.post('/api/auth/register').send({ name: 'Asha Rao', email: 'Asha@Example.test', phone: '9876543210', password: PW }).expect(201);
  assert.ok(r.body.token); assert.equal(r.body.user.email, 'asha@example.test'); assert.equal(r.body.user.password, undefined);
  userToken = r.body.token; userId = r.body.user._id;
  const raw = await User.findById(userId).select('+password');
  assert.match(raw.password, /^\$2[aby]\$/); assert.notEqual(raw.password, PW);
});

test('duplicate email is rejected (case-insensitive)', async () => {
  const r = await api.post('/api/auth/register').send({ name: 'Other', email: 'ASHA@example.test', password: PW }).expect(409);
  assert.match(r.body.message, /already exists/);
});

test('login: wrong password 401, NoSQL operator injection 400, success returns token', async () => {
  await api.post('/api/auth/login').send({ email: 'asha@example.test', password: 'Wrong123x' }).expect(401);
  await api.post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } }).expect(400);
  const r = await api.post('/api/auth/login').send({ email: 'asha@example.test', password: PW }).expect(200);
  assert.ok(r.body.token); userToken = r.body.token;
});

test('protected route needs a valid token', async () => {
  await api.get('/api/auth/me').expect(401);
  await api.get('/api/auth/me').set('Authorization', 'Bearer garbage').expect(401);
  const r = await api.get('/api/auth/me').set('Authorization', `Bearer ${userToken}`).expect(200);
  assert.equal(r.body.user.name, 'Asha Rao');
});

test('admin and citizen authentication are fully separate', async () => {
  // admin credentials do not work on the citizen login
  await api.post('/api/auth/login').send({ email: 'admin@example.test', password: ADMIN_PW }).expect(401);
  // citizen credentials do not work on admin login
  await api.post('/api/admin/login').send({ email: 'asha@example.test', password: PW }).expect(401);
  // citizen token cannot reach admin APIs
  await api.get('/api/admin/dashboard').set('Authorization', `Bearer ${userToken}`).expect(401);
  await api.get('/api/admin/dashboard').expect(401);
  // admin login works; admin token cannot be used on citizen APIs
  const a = await api.post('/api/admin/login').send({ email: 'admin@example.test', password: ADMIN_PW }).expect(200);
  adminToken = a.body.token; assert.equal(a.body.admin.role, 'admin');
  await api.get('/api/auth/me').set('Authorization', `Bearer ${adminToken}`).expect(401);
  await api.post('/api/applications').set('Authorization', `Bearer ${adminToken}`).send({}).expect(401);
});

test('public admin registration is impossible (role in body is ignored)', async () => {
  const r = await api.post('/api/auth/register').send({ name: 'Sneaky', email: 'sneaky@example.test', password: PW, role: 'admin' }).expect(201);
  assert.equal(r.body.user.role, 'user');
  await api.get('/api/admin/me').set('Authorization', `Bearer ${r.body.token}`).expect(401);
});

test('schemes: list, search, meta, detail, by-slugs', async () => {
  const list = await api.get('/api/schemes?limit=5').expect(200);
  assert.equal(list.body.items.length, 5); assert.ok(list.body.total >= 50);
  const first = list.body.items[0];
  const word = first.name.split(' ').find((w) => w.length > 4) || first.name;
  const s = await api.get('/api/schemes').query({ q: word }).expect(200);
  assert.ok(s.body.items.some((i) => i.id === first.id));
  const sug = await api.get('/api/schemes/search').query({ q: word }).expect(200);
  assert.ok(sug.body.items.length >= 1);
  const meta = await api.get('/api/schemes/meta').expect(200);
  assert.ok(meta.body.total >= 50 && meta.body.states.length > 1);
  const d = await api.get(`/api/schemes/${slug}`).expect(200);
  assert.equal(d.body.scheme.id, slug); assert.ok(d.body.scheme.details.length > 20);
  await api.get('/api/schemes/does-not-exist').expect(404);
  const b = await api.post('/api/schemes/by-slugs').send({ slugs: [slug, 'nope'] }).expect(200);
  assert.equal(b.body.items.length, 1);
});

test('schemes: category + state filtering', async () => {
  const meta = (await api.get('/api/schemes/meta')).body;
  const st = meta.states[0];
  const r = await api.get('/api/schemes').query({ state: st, limit: 100 }).expect(200);
  assert.ok(r.body.items.length > 0 && r.body.items.every((i) => i.stateName === st));
  const cat = Object.keys(meta.categories)[0];
  const c = await api.get('/api/schemes').query({ category: cat, limit: 100 }).expect(200);
  assert.ok(c.body.items.every((i) => i.categories.includes(cat)));
});

test('eligibility match: hard rules remove schemes; percent between 50 and 99', async () => {
  const profile = { age: '30', gender: 'female', state: 'Kerala', area: 'urban', occupation: 'salaried', category: 'general', pwd: 'no', income: 'b5', objectives: [] };
  const r = await api.post('/api/schemes/match').send({ profile, pageSize: 100 }).expect(200);
  assert.ok(r.body.total > 0 && r.body.summary.count === r.body.total);
  for (const it of r.body.items) {
    assert.ok(it.percent >= 50 && it.percent <= 99);
    assert.ok(it.scheme.eligibleStates.includes('All') || it.scheme.eligibleStates.includes('Kerala'));
    assert.ok(!(it.scheme.minimumAge > 30) && !(it.scheme.maximumAge < 30));
    assert.equal(it.scheme.pwdOnly, false);
  }
  const sorted = r.body.items.map((i) => i.percent); assert.deepEqual(sorted, [...sorted].sort((a, b) => b - a));
  const cat = Object.keys(r.body.facets.categories)[0];
  const f = await api.post('/api/schemes/match').send({ profile, filters: { categories: [cat] }, pageSize: 100 }).expect(200);
  assert.ok(f.body.items.every((i) => i.scheme.categories.includes(cat)));
  const ev = await api.post('/api/schemes/evaluate').send({ slug, profile }).expect(200);
  assert.equal(typeof ev.body.result.eligible, 'boolean');
});

const APPLICANT = { fullName: 'Asha Rao', phone: '9876543210', address: '12 MG Road, Kochi, Kerala', state: 'Kerala', pincode: '682001', dob: '1996-05-04', gender: 'female', annualIncome: 120000 };

test('application: auth required, validated, created with reference', async () => {
  await api.post('/api/applications').send({}).expect(401);
  const bad = await api.post('/api/applications').set('Authorization', `Bearer ${userToken}`).send({ schemeId: slug, applicant: { fullName: 'A' }, declaration: false }).expect(400);
  assert.ok(bad.body.errors.length >= 4);
  const ok = await api.post('/api/applications').set('Authorization', `Bearer ${userToken}`).send({ schemeId: slug, applicant: APPLICANT, declaration: true }).expect(201);
  appId = ok.body.application.id; ref = ok.body.application.reference;
  assert.match(ref, /^[A-Z]{2}\d{14}$/); assert.equal(ok.body.application.status, 'submitted');
  await api.post('/api/applications').set('Authorization', `Bearer ${userToken}`).send({ schemeId: 'missing-scheme', applicant: APPLICANT, declaration: true }).expect(404);
});

test('application: duplicate active application is blocked', async () => {
  await api.post('/api/applications').set('Authorization', `Bearer ${userToken}`).send({ schemeId: slug, applicant: APPLICANT, declaration: true }).expect(409);
});

test('application: user sees own, not others', async () => {
  const mine = await api.get('/api/applications/my').set('Authorization', `Bearer ${userToken}`).expect(200);
  assert.equal(mine.body.items.length, 1);
  await api.get(`/api/applications/reference/${ref}`).set('Authorization', `Bearer ${userToken}`).expect(200);
  const other = await api.post('/api/auth/register').send({ name: 'Other Person', email: 'other@example.test', password: PW }).expect(201);
  await api.get(`/api/applications/${appId}`).set('Authorization', `Bearer ${other.body.token}`).expect(404);
  await api.get(`/api/applications/reference/${ref}`).set('Authorization', `Bearer ${other.body.token}`).expect(404);
});

test('admin sees real data: dashboard, users search, user detail with applications, applications list', async () => {
  const auth = { Authorization: `Bearer ${adminToken}` };
  const d = await api.get('/api/admin/dashboard').set(auth).expect(200);
  assert.equal(d.body.stats.totalUsers, 3); assert.equal(d.body.stats.totalApplications, 1);
  assert.equal(d.body.stats.totalSchemes, await Scheme.countDocuments()); assert.equal(d.body.stats.byStatus.submitted, 1);
  assert.equal(d.body.recentRegistrations.length, 3);
  assert.equal(d.body.registrationsLast7Days.reduce((a, b) => a + b.count, 0), 3);
  const u = await api.get('/api/admin/users').query({ q: 'asha' }).set(auth).expect(200);
  assert.equal(u.body.total, 1); assert.equal(u.body.items[0].applications, 1); assert.equal(u.body.items[0].password, undefined);
  const byMail = await api.get('/api/admin/users').query({ q: 'other@example' }).set(auth).expect(200);
  assert.equal(byMail.body.total, 1);
  const det = await api.get(`/api/admin/users/${userId}`).set(auth).expect(200);
  assert.equal(det.body.applications.length, 1); assert.equal(det.body.user.password, undefined);
  const apps = await api.get('/api/admin/applications').set(auth).expect(200);
  assert.equal(apps.body.items[0].reference, ref); assert.equal(apps.body.items[0].user.email, 'asha@example.test');
  const ad = await api.get(`/api/admin/applications/${appId}`).set(auth).expect(200);
  assert.equal(ad.body.application.applicant.fullName, 'Asha Rao');
});

test('admin updates application status; user sees it; rejection needs reason', async () => {
  const auth = { Authorization: `Bearer ${adminToken}` };
  await api.patch(`/api/admin/applications/${appId}/status`).set(auth).send({ status: 'bogus' }).expect(400);
  await api.patch(`/api/admin/applications/${appId}/status`).set(auth).send({ status: 'rejected' }).expect(400);
  await api.patch(`/api/admin/applications/${appId}/status`).set(auth).send({ status: 'document_verification', note: 'Documents received' }).expect(200);
  const r = await api.get(`/api/applications/${appId}`).set('Authorization', `Bearer ${userToken}`).expect(200);
  assert.equal(r.body.application.status, 'document_verification'); assert.equal(r.body.application.statusHistory.length, 2);
  await api.patch(`/api/admin/applications/${appId}/status`).set({ Authorization: `Bearer ${userToken}` }).send({ status: 'approved' }).expect(401);
});

test('user can withdraw an in-progress application; then may re-apply', async () => {
  const r = await api.post(`/api/applications/${appId}/withdraw`).set('Authorization', `Bearer ${userToken}`).expect(200);
  assert.equal(r.body.application.status, 'withdrawn');
  await api.post(`/api/applications/${appId}/withdraw`).set('Authorization', `Bearer ${userToken}`).expect(409);
  await api.post('/api/applications').set('Authorization', `Bearer ${userToken}`).send({ schemeId: slug, applicant: APPLICANT, declaration: true }).expect(201);
});

test('bookmarks and eligibility profile persist per user', async () => {
  const h = { Authorization: `Bearer ${userToken}` };
  const b = await api.put('/api/users/me/bookmarks').set(h).send({ bookmarks: [slug, 'not-a-scheme'] }).expect(200);
  assert.deepEqual(b.body.bookmarks, [slug]);
  const g = await api.get('/api/users/me/bookmarks').set(h).expect(200); assert.deepEqual(g.body.bookmarks, [slug]);
  const p = await api.put('/api/users/me/profile').set(h).send({ profile: { age: 30, gender: 'female', state: 'Kerala', pwd: 'no', objectives: ['education'] } }).expect(200);
  assert.equal(p.body.profile.state, 'Kerala');
  const me = await api.get('/api/auth/me').set(h).expect(200); assert.equal(me.body.user.profile.age, 30);
});

test('support: public create validated, admin can list and resolve', async () => {
  await api.post('/api/support').send({ name: 'X', email: 'bad', topic: '', message: 'short' }).expect(400);
  const r = await api.post('/api/support').send({ name: 'Asha Rao', email: 'asha@example.test', topic: 'Documents', message: 'I need help with my documents please.' }).expect(201);
  assert.match(r.body.ticket, /^SR/);
  const auth = { Authorization: `Bearer ${adminToken}` };
  const l = await api.get('/api/admin/support').set(auth).expect(200); assert.equal(l.body.total, 1);
  await api.patch(`/api/admin/support/${l.body.items[0].id}`).set(auth).send({ status: 'resolved' }).expect(200);
});

test('password change revokes old tokens; forgot/reset flow works', async () => {
  const reg = await api.post('/api/auth/register').send({ name: 'Reset Me', email: 'reset@example.test', password: PW }).expect(201);
  const old = reg.body.token;
  const ch = await api.put('/api/users/me/password').set('Authorization', `Bearer ${old}`).send({ currentPassword: 'WrongOne1', newPassword: 'NewPassw0rd' }).expect(400);
  assert.match(ch.body.message, /incorrect/);
  await api.put('/api/users/me/password').set('Authorization', `Bearer ${old}`).send({ currentPassword: PW, newPassword: 'NewPassw0rd' }).expect(200);
  await api.get('/api/auth/me').set('Authorization', `Bearer ${old}`).expect(401);
  const f = await api.post('/api/auth/forgot-password').send({ email: 'reset@example.test' }).expect(200);
  assert.ok(f.body.devResetToken);
  await api.post('/api/auth/reset-password').send({ email: 'reset@example.test', token: 'x'.repeat(48), password: 'Another1pass' }).expect(400);
  await api.post('/api/auth/reset-password').send({ email: 'reset@example.test', token: f.body.devResetToken, password: 'Another1pass' }).expect(200);
  await api.post('/api/auth/login').send({ email: 'reset@example.test', password: 'Another1pass' }).expect(200);
  const unknown = await api.post('/api/auth/forgot-password').send({ email: 'nobody@example.test' }).expect(200);
  assert.equal(unknown.body.devResetToken, undefined);
});

test('logout revokes the token', async () => {
  const l = await api.post('/api/auth/login').send({ email: 'other@example.test', password: PW }).expect(200);
  const h = { Authorization: `Bearer ${l.body.token}` };
  await api.post('/api/auth/logout').set(h).expect(200);
  await api.get('/api/auth/me').set(h).expect(401);
});

test('admin can deactivate (login blocked) then delete a user with their applications; cannot delete admin', async () => {
  const auth = { Authorization: `Bearer ${adminToken}` };
  await api.patch(`/api/admin/users/${userId}/status`).set(auth).send({ isActive: false }).expect(200);
  const r = await api.post('/api/auth/login').send({ email: 'asha@example.test', password: PW }).expect(403);
  assert.match(r.body.message, /deactivated/);
  await api.get('/api/auth/me').set('Authorization', `Bearer ${userToken}`).expect(401);   // old token revoked
  await api.patch(`/api/admin/users/${userId}/status`).set(auth).send({ isActive: true }).expect(200);
  await api.post('/api/auth/login').send({ email: 'asha@example.test', password: PW }).expect(200);
  const del = await api.delete(`/api/admin/users/${userId}`).set(auth).expect(200);
  assert.equal(del.body.deletedApplications, 2);
  assert.equal(await Application.countDocuments({ user: userId }), 0);
  await api.get(`/api/admin/users/${userId}`).set(auth).expect(404);
  const adm = await User.findOne({ role: 'admin' });
  await api.delete(`/api/admin/users/${adm._id}`).set(auth).expect(403);
});

test('unknown API route returns JSON 404; malformed JSON returns 400', async () => {
  const r = await api.get('/api/nope').expect(404); assert.equal(r.body.success, false);
  await api.post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json').expect(400);
});

test('derivation: dataset parity checks on real rows', () => {
  const rows = parseRows(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tableConvert.com_s8ei9w.json'), 'utf8')));
  assert.equal(rows.length, 3397);
  assert.equal(new Set(rows.map(([, r]) => r.slug)).size, 3397);
  const kisan = rows.map(([g, r]) => deriveScheme(g, r)).find((s) => /Kisan Samman Nidhi/i.test(s.name));
  assert.ok(kisan && kisan.group === 'central');
  assert.ok(svc.search([{ id: 'x', _hay: 'pradhan mantri kisan samman nidhi', _name: 'pradhan mantri kisan samman nidhi' }], 'PM Kisan').length === 1);
});
