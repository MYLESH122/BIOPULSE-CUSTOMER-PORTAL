const express = require('express');
const { rateLimit } = require('express-rate-limit');
const inquiryController = require('../controllers/inquiryController');
const { optionalAuth, requireAuth, requireSuperAdmin } = require('../middleware/auth');
const {
  validateBody,
  validateUuidParam,
  inquiryCreateSchema,
  inquiryStatusSchema,
} = require('../middleware/validate');

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages sent recently. Please try again shortly.' },
});

router.post('/', contactLimiter, optionalAuth, validateBody(inquiryCreateSchema), inquiryController.submitInquiry);
router.get('/', requireAuth, inquiryController.listInquiries);
router.patch('/:id/status', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(inquiryStatusSchema), inquiryController.updateInquiryStatus);
router.delete('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), inquiryController.deleteInquiry);

module.exports = router;
