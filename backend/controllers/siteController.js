const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const {
  mapSiteRow,
  mapSiteInput,
  mapTeamRow,
  mapInnovationRow,
  mapAchievementRow,
  mapQuoteRow,
  mapEventRow,
  mapAlbumRow,
  mapGalleryItemRow,
  mapCmsDocumentRow,
} = require('./mappers');

async function getBootstrap(_req, res, next) {
  try {
    const client = createPublicClient();
    const [siteRes, teamRes, innovRes, achRes, quoteRes, eventsRes, albumsRes, galleryRes, docsRes] = await Promise.all([
      client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      client.from('team_members').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      client.from('innovations').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      client.from('achievements').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      client.from('quotes').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      client.from('events').select('*').eq('is_published', true).order('event_date', { ascending: true }),
      client.from('gallery_albums').select('*').eq('is_published', true).order('display_order', { ascending: true }).order('created_at', { ascending: false }),
      client.from('gallery_items').select('*').eq('is_published', true).order('display_order', { ascending: true }).order('created_at', { ascending: false }),
      client.from('cms_documents').select('*').eq('visibility', 'public').order('created_at', { ascending: false }),
    ]);

    const firstError =
      siteRes.error ||
      teamRes.error ||
      innovRes.error ||
      achRes.error ||
      quoteRes.error ||
      eventsRes.error ||
      albumsRes.error ||
      galleryRes.error ||
      docsRes.error;

    if (firstError) {
      return res.status(500).json({ error: firstError.message || 'Failed to load site content.' });
    }

    res.json({
      site: mapSiteRow(siteRes.data),
      team: (teamRes.data || []).map(mapTeamRow),
      innovations: (innovRes.data || []).map(mapInnovationRow),
      achievements: (achRes.data || []).map(mapAchievementRow),
      quotes: (quoteRes.data || []).map(mapQuoteRow),
      events: (eventsRes.data || []).map(mapEventRow),
      galleryAlbums: (albumsRes.data || []).map(mapAlbumRow),
      galleryItems: (galleryRes.data || []).map(mapGalleryItemRow),
      documents: (docsRes.data || []).map(mapCmsDocumentRow),
    });
  } catch (err) {
    next(err);
  }
}

async function getSite(_req, res, next) {
  try {
    const client = createPublicClient();
    const { data, error } = await client.from('site_settings').select('*').eq('id', 1).maybeSingle();
    if (error) return res.status(500).json({ error: error.message });
    res.json({ site: mapSiteRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateSite(req, res, next) {
  try {
    const updates = mapSiteInput(req.validated);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields provided to update.' });
    }
    updates.id = 1;
    updates.updated_by = req.auth.user.id;

    const { data, error } = await req.auth.userClient
      .from('site_settings')
      .upsert(updates, { onConflict: 'id' })
      .select('*')
      .single();

    if (error) {
      return res.status(400).json({ error: error.message || 'Could not update site settings.' });
    }

    await logAdminAction(req, 'SITE_SETTINGS_UPDATED', 'site_settings', '1', {
      fields: Object.keys(req.validated),
    });

    res.json({ message: 'Site settings saved.', site: mapSiteRow(data) });
  } catch (err) {
    next(err);
  }
}

module.exports = { getBootstrap, getSite, updateSite };
