'use strict';
const mongoose = require('mongoose');

const STATUSES = ['submitted', 'document_verification', 'department_verification', 'approved', 'rejected', 'payment_processed', 'withdrawn'];

const applicationSchema = new mongoose.Schema({
  reference: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  scheme: { type: mongoose.Schema.Types.ObjectId, ref: 'Scheme', required: true, index: true },
  schemeName: String,
  schemeSlug: String,
  applicant: {
    fullName: { type: String, required: true }, fatherName: String, dob: Date, gender: String,
    phone: { type: String, required: true }, email: String, address: { type: String, required: true },
    state: { type: String, required: true }, district: String, pincode: { type: String, required: true },
    aadhaarLast4: String, annualIncome: Number, category: String, occupation: String, bankAccountLast4: String, ifsc: String
  },
  declaration: { type: Boolean, required: true },
  notes: String,
  status: { type: String, enum: STATUSES, default: 'submitted', index: true },
  adminRemarks: String,
  statusHistory: [{ status: String, note: String, at: { type: Date, default: Date.now }, _id: false }]
}, { timestamps: true });

applicationSchema.index({ user: 1, scheme: 1 });
applicationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
