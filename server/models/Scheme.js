'use strict';
const mongoose = require('mongoose');

const schemeSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true, index: true },
  group: { type: String, enum: ['central', 'state'], required: true },
  level: { type: String },
  state: { type: String, default: null, index: true },
  sourceCategory: String,
  sourceSubCategory: String,
  categories: { type: [String], index: true },
  tags: [String],
  description: String,
  ministry: String,
  details: String,
  benefits: String,
  eligibility: String,
  application: String,
  documentsText: String,
  documents: [String],
  steps: [{ t: String, x: String, _id: false }],
  portalUrl: String,
  benefitType: { type: String, index: true },
  benefitText: String,
  benefitValue: { type: Number, default: 0 },
  applicationMethod: { type: String, index: true },
  rules: {
    minAge: { type: Number, default: 0 }, maxAge: { type: Number, default: 120 }, incomeLimit: { type: Number, default: null },
    genders: { type: [String], default: ['all'] }, occupations: { type: [String], default: ['all'] }, relatedOccupations: { type: [String], default: [] },
    castes: { type: [String], default: ['all'] }, areas: { type: [String], default: ['all'] }, pwdOnly: { type: Boolean, default: false }
  },
  searchText: { type: String, select: false }
}, { timestamps: true });

module.exports = mongoose.model('Scheme', schemeSchema);
