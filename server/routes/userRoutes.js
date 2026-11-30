'use strict';
const router = require('express').Router();
const { body } = require('express-validator');
const c = require('../controllers/userController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
router.use(protect);
router.put('/me', body('name').optional().isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters'),
  body('phone').optional({ values: 'falsy' }).matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit Indian mobile number'), validate, c.updateProfile);
router.put('/me/password', body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
  body('newPassword').isString().isLength({ min: 8, max: 72 }).withMessage('New password must be 8–72 characters').matches(/[A-Za-z]/).withMessage('Password must contain a letter').matches(/\d/).withMessage('Password must contain a number'), validate, c.changePassword);
router.put('/me/profile', body('profile').isObject().withMessage('Profile is required'), validate, c.setEligibilityProfile);
router.get('/me/bookmarks', c.getBookmarks);
router.put('/me/bookmarks', body('bookmarks').isArray({ max: 500 }).withMessage('bookmarks must be an array'), validate, c.setBookmarks);
module.exports = router;
