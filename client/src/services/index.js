import { api, adminApi } from './api.js';

const d = (p) => p.then((r) => r.data);

export const authService = {
  register: (b) => d(api.post('/auth/register', b)),
  login: (b) => d(api.post('/auth/login', b)),
  me: () => d(api.get('/auth/me')),
  logout: () => d(api.post('/auth/logout')),
  forgotPassword: (email) => d(api.post('/auth/forgot-password', { email })),
  resetPassword: (b) => d(api.post('/auth/reset-password', b))
};
export const userService = {
  updateMe: (b) => d(api.put('/users/me', b)),
  changePassword: (b) => d(api.put('/users/me/password', b)),
  saveProfile: (profile) => d(api.put('/users/me/profile', { profile })),
  getBookmarks: () => d(api.get('/users/me/bookmarks')),
  setBookmarks: (bookmarks) => d(api.put('/users/me/bookmarks', { bookmarks }))
};
export const schemeService = {
  list: (params) => d(api.get('/schemes', { params })),           // { items, total, page, pages, facets }
  suggest: (q, limit = 8) => d(api.get('/schemes/search', { params: { q, limit } })),
  meta: () => d(api.get('/schemes/meta')),                          // { total, categories, states, facets... }
  bySlugs: (slugs) => d(api.post('/schemes/by-slugs', { slugs })),
  match: (body) => d(api.post('/schemes/match', body)),             // { profile, filters, sort, page, pageSize } -> { items:[{scheme,percent,fit,checks}], summary, facets, total, pages }
  evaluate: (slug, profile) => d(api.post('/schemes/evaluate', { slug, profile })),
  detail: (id) => d(api.get('/schemes/' + encodeURIComponent(id)))  // { scheme }
};
export const applicationService = {
  create: (b) => d(api.post('/applications', b)),
  mine: () => d(api.get('/applications/my')),
  byId: (id) => d(api.get('/applications/' + id)),
  byReference: (ref) => d(api.get('/applications/reference/' + encodeURIComponent(ref))),
  withdraw: (id) => d(api.post('/applications/' + id + '/withdraw'))
};
export const supportService = { create: (b) => d(api.post('/support', b)) };
export const adminService = {
  login: (b) => d(adminApi.post('/admin/login', b)),
  me: () => d(adminApi.get('/admin/me')),
  dashboard: () => d(adminApi.get('/admin/dashboard')),
  users: (params) => d(adminApi.get('/admin/users', { params })),
  user: (id) => d(adminApi.get('/admin/users/' + id)),
  setUserStatus: (id, isActive) => d(adminApi.patch('/admin/users/' + id + '/status', { isActive })),
  deleteUser: (id) => d(adminApi.delete('/admin/users/' + id)),
  applications: (params) => d(adminApi.get('/admin/applications', { params })),
  application: (id) => d(adminApi.get('/admin/applications/' + id)),
  setApplicationStatus: (id, status, note) => d(adminApi.patch('/admin/applications/' + id + '/status', { status, note })),
  support: (params) => d(adminApi.get('/admin/support', { params })),
  updateSupport: (id, body) => d(adminApi.patch('/admin/support/' + id, body))
};
