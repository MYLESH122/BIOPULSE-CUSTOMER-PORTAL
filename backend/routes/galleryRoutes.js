const express = require('express');
const galleryController = require('../controllers/galleryController');
const { optionalAuth, requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, validateUuidParam, albumSchema, galleryItemSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/albums', optionalAuth, galleryController.listAlbums);
router.post('/albums', requireAuth, requireSuperAdmin, validateBody(albumSchema), galleryController.createAlbum);
router.put('/albums/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(albumSchema), galleryController.updateAlbum);
router.delete('/albums/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), galleryController.deleteAlbum);

router.get('/items', optionalAuth, galleryController.listItems);
router.post('/items', requireAuth, requireSuperAdmin, validateBody(galleryItemSchema), galleryController.createItem);
router.put('/items/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(galleryItemSchema), galleryController.updateItem);
router.delete('/items/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), galleryController.deleteItem);

module.exports = router;
