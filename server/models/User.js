'use strict';
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const env = require('../config/env');

const profileSchema = new mongoose.Schema({
  age: Number, gender: String, state: String, area: String, occupation: String,
  category: String, income: String, disability: Boolean, objectives: [String]
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 15, default: '' },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  isActive: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
  profile: { type: profileSchema, default: undefined },
  bookmarks: { type: [String], default: [] },
  resetTokenHash: { type: String, select: false },
  resetTokenExpires: { type: Date, select: false },
  lastLoginAt: Date
}, { timestamps: true });

userSchema.index({ createdAt: -1 });
userSchema.index({ name: 1 });

userSchema.pre('save', async function hash(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, env.BCRYPT_ROUNDS);
  next();
});
userSchema.methods.comparePassword = function (plain) { return bcrypt.compare(plain, this.password); };
userSchema.methods.toSafe = function () {
  const o = this.toObject();
  delete o.password; delete o.resetTokenHash; delete o.resetTokenExpires; delete o.__v; delete o.tokenVersion;
  return o;
};

module.exports = mongoose.model('User', userSchema);
