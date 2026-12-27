const express = require('express');
const teamController = require('../controllers/teamController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, validateUuidParam, teamMemberSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/', teamController.listTeam);
router.post('/', requireAuth, requireSuperAdmin, validateBody(teamMemberSchema), teamController.createMember);
router.put('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(teamMemberSchema), teamController.updateMember);
router.delete('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), teamController.deleteMember);

module.exports = router;
