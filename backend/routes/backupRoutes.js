const express = require('express');
const backupController = require('../controllers/backupController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/export', requireAuth, requireSuperAdmin, backupController.exportBackup);
router.post('/restore', requireAuth, requireSuperAdmin, backupController.restoreBackup);

module.exports = router;
