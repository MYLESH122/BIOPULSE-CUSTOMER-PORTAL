const express = require('express');
const quoteController = require('../controllers/quoteController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, validateUuidParam, quoteSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/', quoteController.listQuotes);
router.post('/', requireAuth, requireSuperAdmin, validateBody(quoteSchema), quoteController.createQuote);
router.put('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(quoteSchema), quoteController.updateQuote);
router.delete('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), quoteController.deleteQuote);

module.exports = router;
