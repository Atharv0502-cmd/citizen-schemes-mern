'use strict';
const router = require('express').Router();
const { body } = require('express-validator');
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const email = body('email').isString().trim().isEmail().withMessage('Enter a valid email address').isLength({ max: 120 }).normalizeEmail({ gmail_remove_dots: false });
const password = (f = 'password') => body(f).isString().withMessage('Password is required').isLength({ min: 8, max: 72 }).withMessage('Password must be 8–72 characters')
  .matches(/[A-Za-z]/).withMessage('Password must contain a letter').matches(/\d/).withMessage('Password must contain a number');

router.post('/register', authLimiter, body('name').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Enter your full name (2–80 characters)'), email,
  body('phone').optional({ values: 'falsy' }).matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit Indian mobile number'), body('state').optional({ values: 'falsy' }).isString().isLength({ max: 60 }), password(), validate, c.register);
router.post('/login', authLimiter, email, body('password').isString().notEmpty().withMessage('Password is required'), validate, c.login);
router.get('/me', protect, c.me);
router.post('/logout', protect, c.logout);
router.post('/forgot-password', authLimiter, email, validate, c.forgotPassword);
router.post('/reset-password', authLimiter, email, body('token').isString().isLength({ min: 20, max: 100 }).withMessage('Enter the reset code'), password(), validate, c.resetPassword);
module.exports = router;
