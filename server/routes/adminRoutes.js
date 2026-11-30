'use strict';
const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/adminController');
const validate = require('../middleware/validate');
const { adminOnly } = require('../middleware/auth');
const { adminLoginLimiter } = require('../middleware/rateLimit');
const { STATUSES } = require('../models/Application');

router.post('/login', adminLoginLimiter, body('email').isEmail().withMessage('Enter a valid email address'), body('password').isString().notEmpty().withMessage('Password is required'), validate, c.login);

router.use(adminOnly);               // everything below requires a valid ADMIN token
const id = param('id').isMongoId().withMessage('Invalid id');
router.get('/me', c.me);
router.get('/dashboard', c.dashboard);
router.get('/users', c.users);
router.get('/users/:id', id, validate, c.userDetail);
router.patch('/users/:id/status', id, body('isActive').isBoolean().withMessage('isActive must be true or false'), validate, c.setUserStatus);
router.delete('/users/:id', id, validate, c.deleteUser);
router.get('/applications', c.applications);
router.get('/applications/:id', id, validate, c.applicationDetail);
router.patch('/applications/:id/status', id, body('status').isIn(STATUSES.filter((s) => s !== 'withdrawn')).withMessage('Invalid status'), body('note').optional().isString().isLength({ max: 300 }), validate, c.updateApplicationStatus);
router.get('/support', c.support);
router.patch('/support/:id', id, body('status').isIn(['open', 'resolved']).withMessage('Invalid status'), body('adminNote').optional().isString().isLength({ max: 500 }), validate, c.updateSupport);
module.exports = router;
