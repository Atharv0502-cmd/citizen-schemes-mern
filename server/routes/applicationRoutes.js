'use strict';
const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/applicationController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
router.use(protect);
const a = (f) => `applicant.${f}`;
router.post('/',
  body('schemeId').isString().trim().notEmpty().withMessage('Scheme is required'),
  body(a('fullName')).isString().trim().isLength({ min: 3, max: 80 }).withMessage('Enter your full name (at least 3 characters)'),
  body(a('fatherName')).optional({ values: 'falsy' }).isString().isLength({ max: 80 }),
  body(a('dob')).optional({ values: 'falsy' }).isISO8601().withMessage('Enter a valid date of birth').custom((v) => new Date(v) < new Date()).withMessage('Date of birth must be in the past'),
  body(a('gender')).optional({ values: 'falsy' }).isIn(['female', 'male', 'other']).withMessage('Select a valid gender'),
  body(a('phone')).matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit mobile number'),
  body(a('email')).optional({ values: 'falsy' }).isEmail().withMessage('Enter a valid email address'),
  body(a('address')).isString().trim().isLength({ min: 10, max: 300 }).withMessage('Enter your full address (at least 10 characters)'),
  body(a('state')).isString().trim().notEmpty().withMessage('Select your state'),
  body(a('district')).optional({ values: 'falsy' }).isString().isLength({ max: 60 }),
  body(a('pincode')).matches(/^[1-9]\d{5}$/).withMessage('Enter a valid 6-digit PIN code'),
  body(a('aadhaarLast4')).optional({ values: 'falsy' }).matches(/^\d{4}$/).withMessage('Enter only the last 4 digits of Aadhaar'),
  body(a('annualIncome')).optional({ values: 'falsy' }).isFloat({ min: 0, max: 1e9 }).withMessage('Enter a valid annual income'),
  body(a('bankAccountLast4')).optional({ values: 'falsy' }).matches(/^\d{4}$/).withMessage('Enter only the last 4 digits of the account number'),
  body(a('ifsc')).optional({ values: 'falsy' }).matches(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/).withMessage('Enter a valid IFSC code'),
  body('notes').optional({ values: 'falsy' }).isString().isLength({ max: 500 }).withMessage('Notes must be under 500 characters'),
  body('declaration').custom((v) => v === true).withMessage('You must accept the declaration'),
  validate, c.create);
router.get('/my', c.mine);
router.get('/reference/:reference', c.byReference);
router.get('/:id', param('id').isMongoId().withMessage('Invalid application id'), validate, c.byId);
router.post('/:id/withdraw', param('id').isMongoId().withMessage('Invalid application id'), validate, c.withdraw);
module.exports = router;
