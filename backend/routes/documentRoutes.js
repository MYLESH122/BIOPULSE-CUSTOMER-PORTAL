const express = require('express');
const documentController = require('../controllers/documentController');
const { optionalAuth, requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, validateUuidParam, cmsDocumentSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/', optionalAuth, documentController.listDocuments);
router.get('/:id/download', optionalAuth, validateUuidParam('id'), documentController.getDownloadUrl);
router.post('/', requireAuth, requireSuperAdmin, validateBody(cmsDocumentSchema), documentController.createDocument);
router.put('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(cmsDocumentSchema), documentController.updateDocument);
router.delete('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), documentController.deleteDocument);

module.exports = router;
