const express = require('express');
const innovationController = require('../controllers/innovationController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');
const { validateBody, validateUuidParam, innovationSchema } = require('../middleware/validate');

const router = express.Router();

router.get('/', innovationController.listInnovations);
router.post('/', requireAuth, requireSuperAdmin, validateBody(innovationSchema), innovationController.createInnovation);
router.put('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), validateBody(innovationSchema), innovationController.updateInnovation);
router.delete('/:id', requireAuth, requireSuperAdmin, validateUuidParam('id'), innovationController.deleteInnovation);

module.exports = router;
