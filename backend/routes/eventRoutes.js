const express = require('express');
const eventController = require('../controllers/eventController');
const { optionalAuth, requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, validateUuidParam, eventSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/', optionalAuth, eventController.listEvents);
router.post('/', requireAuth, requireSuperAdmin, validateBody(eventSchema), eventController.createEvent);
router.put('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(eventSchema), eventController.updateEvent);
router.delete('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), eventController.deleteEvent);

module.exports = router;
