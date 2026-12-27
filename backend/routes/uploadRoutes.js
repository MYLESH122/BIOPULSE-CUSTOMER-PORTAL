const express = require('express');
const uploadController = require('../controllers/uploadController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { uploadImage, uploadDocument } = require('../middleware/upload');

const router = express.Router();

router.post('/', requireAuth, requireSuperAdmin, uploadImage.single('file'), uploadController.uploadMedia);
router.post('/file', requireAuth, requireSuperAdmin, uploadDocument.single('file'), uploadController.uploadProjectFile);
router.delete('/', requireAuth, requireSuperAdmin, uploadController.deleteMedia);

module.exports = router;
