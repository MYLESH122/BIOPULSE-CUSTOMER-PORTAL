const express = require('express');
const achievementController = require('../controllers/achievementController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, validateUuidParam, achievementSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/', achievementController.listAchievements);
router.post('/', requireAuth, requireSuperAdmin, validateBody(achievementSchema), achievementController.createAchievement);
router.put('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(achievementSchema), achievementController.updateAchievement);
router.delete('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), achievementController.deleteAchievement);

module.exports = router;
