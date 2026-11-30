'use strict';
const Application = require('../models/Application');
const Scheme = require('../models/Scheme');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { newReference, REFERENCE_RE } = require('../utils/reference');
const { clean } = require('../utils/text');

const WITHDRAWABLE = ['submitted', 'document_verification', 'department_verification'];
const ACTIVE = ['submitted', 'document_verification', 'department_verification', 'approved', 'payment_processed'];

/* Citizen-facing view (no admin-only fields beyond remarks) */
const view = (a) => ({
  id: String(a._id), reference: a.reference, schemeId: a.schemeSlug, schemeName: a.schemeName, status: a.status, adminRemarks: a.adminRemarks || '',
  statusHistory: a.statusHistory, applicant: a.applicant, notes: a.notes || '', createdAt: a.createdAt, updatedAt: a.updatedAt
});

exports.create = asyncHandler(async (req, res) => {
  const b = req.body;
  const scheme = await Scheme.findOne({ slug: String(b.schemeId) }).select('slug name state').lean();
  if (!scheme) throw new ApiError(404, 'Scheme not found');
  if (await Application.exists({ user: req.user._id, scheme: scheme._id, status: { $in: ACTIVE } })) throw new ApiError(409, 'You already have an active application for this scheme');
  const a = b.applicant || {};
  const state = clean(a.state, 60);
  let doc;
  for (let i = 0; i < 5 && !doc; i++) {          // retry on the (very unlikely) reference collision
    try {
      doc = await Application.create({
        reference: newReference(state), user: req.user._id, scheme: scheme._id, schemeName: scheme.name, schemeSlug: scheme.slug,
        applicant: {
          fullName: clean(a.fullName, 80), fatherName: clean(a.fatherName, 80), dob: a.dob ? new Date(a.dob) : undefined, gender: clean(a.gender, 20),
          phone: clean(a.phone, 15), email: clean(a.email || req.user.email, 120), address: clean(a.address, 300), state, district: clean(a.district, 60), pincode: clean(a.pincode, 6),
          aadhaarLast4: clean(a.aadhaarLast4, 4), annualIncome: a.annualIncome === '' || a.annualIncome == null ? undefined : Number(a.annualIncome),
          category: clean(a.category, 20), occupation: clean(a.occupation, 30), bankAccountLast4: clean(a.bankAccountLast4, 4), ifsc: clean(a.ifsc, 11).toUpperCase()
        },
        declaration: true, notes: clean(b.notes, 500), status: 'submitted',
        statusHistory: [{ status: 'submitted', note: 'Application recorded in CitizenSchemes', at: new Date() }]
      });
    } catch (e) { if (!(e.code === 11000 && /reference/.test(e.message))) throw e; }
  }
  if (!doc) throw new ApiError(500, 'Could not generate a reference number. Please try again.');
  res.status(201).json({ success: true, message: 'Application submitted', application: view(doc) });
});

exports.mine = asyncHandler(async (req, res) => {
  const items = await Application.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, items: items.map(view) });
});

exports.byId = asyncHandler(async (req, res) => {
  const a = await Application.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!a) throw new ApiError(404, 'Application not found');
  res.json({ success: true, application: view(a) });
});

/* Look up by reference number — only the owner can see it */
exports.byReference = asyncHandler(async (req, res) => {
  const ref = String(req.params.reference).toUpperCase();
  if (!REFERENCE_RE.test(ref)) throw new ApiError(400, 'Reference must be 2 letters followed by 14 digits');
  const a = await Application.findOne({ reference: ref, user: req.user._id }).lean();
  if (!a) throw new ApiError(404, 'No application with this reference number was found on your account');
  res.json({ success: true, application: view(a) });
});

exports.withdraw = asyncHandler(async (req, res) => {
  const a = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!a) throw new ApiError(404, 'Application not found');
  if (!WITHDRAWABLE.includes(a.status)) throw new ApiError(409, 'This application can no longer be withdrawn');
  a.status = 'withdrawn'; a.statusHistory.push({ status: 'withdrawn', note: 'Withdrawn by applicant', at: new Date() });
  await a.save();
  res.json({ success: true, message: 'Application withdrawn', application: view(a) });
});
exports.view = view;
