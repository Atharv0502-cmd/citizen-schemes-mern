'use strict';
const router = require('express').Router();
const { body } = require('express-validator');
const c = require('../controllers/supportController');
const validate = require('../middleware/validate');
const { optionalAuth } = require('../middleware/auth');
const { supportLimiter } = require('../middleware/rateLimit');
router.post('/', supportLimiter, optionalAuth,
  body('name').isString().trim().isLength({ min: 3, max: 80 }).withMessage('Enter your full name.'),
  body('email').isEmail().withMessage('Enter a valid email address.'),
  body('topic').isString().trim().notEmpty().withMessage('Select a topic.'),
  body('ref').optional({ values: 'falsy' }).matches(/^[A-Za-z]{2}\d{14}$/).withMessage('Reference must be 2 letters followed by 14 digits.'),
  body('message').isString().trim().isLength({ min: 15, max: 1500 }).withMessage('Please describe your issue in at least 15 characters.'), validate, c.create);
module.exports = router;
