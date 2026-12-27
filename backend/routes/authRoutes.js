const express = require('express');
const { rateLimit } = require('express-rate-limit');
const authController = require('../controllers/authController');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const {
  validateBody,
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  changePasswordSchema,
  profileUpdateSchema,
} = require('../middleware/validate');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in a few minutes.' },
});

router.post('/register', authLimiter, validateBody(registerSchema), authController.register);
router.post('/login', authLimiter, validateBody(loginSchema), authController.login);
router.post('/forgot-password', authLimiter, validateBody(forgotPasswordSchema), authController.forgotPassword);
router.post('/logout', optionalAuth, authController.logout);
router.get('/me', requireAuth, authController.me);
router.put('/profile', requireAuth, validateBody(profileUpdateSchema), authController.updateProfile);
router.put('/password', requireAuth, validateBody(changePasswordSchema), authController.changePassword);

module.exports = router;
