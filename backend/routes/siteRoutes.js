const express = require('express');
const siteController = require('../controllers/siteController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, siteSettingsSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/bootstrap', siteController.getBootstrap);
router.get('/', siteController.getSite);
router.put('/', requireAuth, requireSuperAdmin, validateBody(siteSettingsSchema), siteController.updateSite);

module.exports = router;
