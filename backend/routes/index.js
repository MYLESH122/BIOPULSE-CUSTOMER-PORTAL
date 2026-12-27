const express = require('express');
const authRoutes = require('./authRoutes');
const siteRoutes = require('./siteRoutes');
const teamRoutes = require('./teamRoutes');
const innovationRoutes = require('./innovationRoutes');
const achievementRoutes = require('./achievementRoutes');
const quoteRoutes = require('./quoteRoutes');
const inquiryRoutes = require('./inquiryRoutes');
const eventRoutes = require('./eventRoutes');
const galleryRoutes = require('./galleryRoutes');
const documentRoutes = require('./documentRoutes');
const uploadRoutes = require('./uploadRoutes');
const backupRoutes = require('./backupRoutes');
const superAdminRoutes = require('./superAdminRoutes');
const { createPublicClient } = require('../config/supabase');

const router = express.Router();

router.get('/health', async (_req, res) => {
  try {
    const client = createPublicClient();
    const { error } = await client.from('site_settings').select('id').eq('id', 1).maybeSingle();
    if (error) {
      return res.status(503).json({ status: 'degraded', database: 'error', message: error.message });
    }
    res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'degraded', database: 'unreachable', message: err.message });
  }
});

router.use('/auth', authRoutes);
router.use('/site', siteRoutes);
router.use('/team', teamRoutes);
router.use('/innovations', innovationRoutes);
router.use('/achievements', achievementRoutes);
router.use('/quotes', quoteRoutes);
router.use('/inquiries', inquiryRoutes);
router.use('/events', eventRoutes);
router.use('/gallery', galleryRoutes);
router.use('/documents', documentRoutes);
router.use('/uploads', uploadRoutes);
router.use('/backup', backupRoutes);
router.use('/super-admin', superAdminRoutes);

module.exports = router;
