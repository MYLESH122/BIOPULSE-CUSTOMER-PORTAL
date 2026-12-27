const express = require('express');
const superAdminController = require('../controllers/superAdminController');
const { requireAuth, requireSuperAdmin } = require('../middleware/auth');
const {
  validateBody,
  validateUuidParam,
  memberUpdateSchema,
  adminPermissionCreateSchema,
  adminPermissionToggleSchema,
} = require('../middleware/validate');

const router = express.Router();

// Every single route under /api/super-admin requires verified Super Admin access
router.use(requireAuth, requireSuperAdmin);

router.get('/stats', superAdminController.getDashboardStats);

router.get('/members', superAdminController.listMembers);
router.get('/members/export', superAdminController.exportMembersCsv);
router.patch('/members/:id', validateUuidParam('id'), validateBody(memberUpdateSchema), superAdminController.updateMember);

router.get('/admins', superAdminController.listAdmins);
router.post('/admins', validateBody(adminPermissionCreateSchema), superAdminController.addAdmin);
router.patch('/admins/:email', validateBody(adminPermissionToggleSchema), superAdminController.updateAdmin);
router.delete('/admins/:email', superAdminController.removeAdmin);

router.get('/audit-logs', superAdminController.listAuditLogs);

module.exports = router;
