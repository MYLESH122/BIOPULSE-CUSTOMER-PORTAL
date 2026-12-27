const {
  mapSiteRow,
  mapSiteInput,
  mapTeamRow,
  mapInnovationRow,
  mapAchievementRow,
  mapQuoteRow,
} = require('./mappers');
const { isSafeHttpUrl } = require('../middleware/validate');

async function exportBackup(req, res, next) {
  try {
    const client = req.auth.userClient;
    const [siteRes, teamRes, innovRes, achRes, quoteRes] = await Promise.all([
      client.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      client.from('team_members').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      client.from('innovations').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      client.from('achievements').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      client.from('quotes').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
    ]);

    const firstError = siteRes.error || teamRes.error || innovRes.error || achRes.error || quoteRes.error;
    if (firstError) return res.status(500).json({ error: firstError.message });

    const payload = {
      schema: 'biopulse-backup-v2',
      exportedAt: new Date().toISOString(),
      site: mapSiteRow(siteRes.data),
      team: (teamRes.data || []).map(mapTeamRow),
      innovations: (innovRes.data || []).map(mapInnovationRow),
      achievements: (achRes.data || []).map(mapAchievementRow),
      quotes: (quoteRes.data || []).map(mapQuoteRow),
    };

    res.setHeader('Content-Disposition', 'attachment; filename="biopulse-database-backup.json"');
    res.json(payload);
  } catch (err) {
    next(err);
  }
}

async function restoreBackup(req, res, next) {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return res.status(400).json({ error: 'Backup payload must be a JSON object.' });
    }

    const client = req.auth.userClient;
    const userId = req.auth.user.id;
    const summary = {};

    if (payload.site && typeof payload.site === 'object') {
      const sitePatch = mapSiteInput(payload.site);
      if (sitePatch.instagram_url && !isSafeHttpUrl(sitePatch.instagram_url)) {
        sitePatch.instagram_url = 'https://www.instagram.com/bio__pulse';
      }
      if (sitePatch.official_portal_url && !isSafeHttpUrl(sitePatch.official_portal_url)) {
        sitePatch.official_portal_url = '';
      }
      sitePatch.id = 1;
      sitePatch.updated_by = userId;
      const { error } = await client.from('site_settings').upsert(sitePatch, { onConflict: 'id' });
      if (error) return res.status(400).json({ error: `site_settings restore failed: ${error.message}` });
      summary.site = true;
    }

    if (Array.isArray(payload.team)) {
      const { error: delErr } = await client.from('team_members').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (delErr) return res.status(400).json({ error: delErr.message });
      if (payload.team.length > 0) {
        const rows = payload.team.map((m, idx) => ({
          name: String(m.name || '').trim().slice(0, 120) || 'Unnamed Member',
          role: String(m.role || '').trim().slice(0, 120) || 'Team Member',
          category: ['Founder', 'Co-founder', 'CEO', 'Research', 'Developers'].includes(m.category) ? m.category : 'Research',
          department: String(m.department || '').trim().slice(0, 120),
          bio: String(m.bio || '').trim().slice(0, 1000),
          photo_url: isSafeHttpUrl(String(m.photo || '')) ? String(m.photo || '') : '',
          photo_path: String(m.photoPath || ''),
          portfolio_url: isSafeHttpUrl(String(m.portfolio || '')) ? String(m.portfolio || '') : '',
          display_order: Number.isInteger(m.displayOrder) ? m.displayOrder : idx + 1,
          created_by: userId,
        }));
        const { error: insErr } = await client.from('team_members').insert(rows);
        if (insErr) return res.status(400).json({ error: `team_members restore failed: ${insErr.message}` });
      }
      summary.team = payload.team.length;
    }

    if (Array.isArray(payload.innovations)) {
      const { error: delErr } = await client.from('innovations').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (delErr) return res.status(400).json({ error: delErr.message });
      if (payload.innovations.length > 0) {
        const rows = payload.innovations.map((i, idx) => ({
          icon: String(i.icon || '').trim().slice(0, 6),
          title: String(i.title || '').trim().slice(0, 160) || 'Untitled Innovation',
          category: String(i.category || 'Healthcare AI').trim().slice(0, 80) || 'Healthcare AI',
          status: ['Concept R&D', 'In Progress', 'Prototype', 'Testing', 'Completed', 'Archived'].includes(i.status) ? i.status : 'Concept R&D',
          description: String(i.description || '').trim().slice(0, 2000) || 'Description pending.',
          tags: Array.isArray(i.tags) ? i.tags.map(t => String(t).trim()).filter(Boolean).slice(0, 20) : [],
          banner_url: isSafeHttpUrl(String(i.banner || '')) ? String(i.banner || '') : '',
          banner_path: String(i.bannerPath || ''),
          pdf_url: isSafeHttpUrl(String(i.pdfUrl || '')) ? String(i.pdfUrl || '') : '',
          pdf_path: String(i.pdfPath || ''),
          ppt_url: isSafeHttpUrl(String(i.pptUrl || '')) ? String(i.pptUrl || '') : '',
          ppt_path: String(i.pptPath || ''),
          display_order: Number.isInteger(i.displayOrder) ? i.displayOrder : idx + 1,
          created_by: userId,
        }));
        const { error: insErr } = await client.from('innovations').insert(rows);
        if (insErr) return res.status(400).json({ error: `innovations restore failed: ${insErr.message}` });
      }
      summary.innovations = payload.innovations.length;
    }

    if (Array.isArray(payload.achievements)) {
      const { error: delErr } = await client.from('achievements').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (delErr) return res.status(400).json({ error: delErr.message });
      if (payload.achievements.length > 0) {
        const rows = payload.achievements.map((a, idx) => ({
          icon: String(a.icon || '★').trim().slice(0, 6),
          title: String(a.title || '').trim().slice(0, 160) || 'Milestone',
          category: ['', 'Achievement', 'Certification', 'Award', 'Hackathon'].includes(a.category) ? a.category : '',
          issuer: String(a.issuer || '').trim().slice(0, 160),
          award_date: a.awardDate || null,
          description: String(a.description || '').trim().slice(0, 2000) || 'Details pending.',
          image_url: isSafeHttpUrl(String(a.image || '')) ? String(a.image || '') : '',
          image_path: String(a.imagePath || ''),
          display_order: Number.isInteger(a.displayOrder) ? a.displayOrder : idx + 1,
          created_by: userId,
        }));
        const { error: insErr } = await client.from('achievements').insert(rows);
        if (insErr) return res.status(400).json({ error: `achievements restore failed: ${insErr.message}` });
      }
      summary.achievements = payload.achievements.length;
    }

    if (Array.isArray(payload.quotes)) {
      const { error: delErr } = await client.from('quotes').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      if (delErr) return res.status(400).json({ error: delErr.message });
      if (payload.quotes.length > 0) {
        const rows = payload.quotes.map((q, idx) => ({
          text: String(q.text || '').trim().slice(0, 1000) || 'Quote text',
          author: String(q.author || '').trim().slice(0, 120) || 'BioPulse',
          theme: String(q.theme || 'Science & Innovation').trim().slice(0, 120),
          display_order: Number.isInteger(q.displayOrder) ? q.displayOrder : idx + 1,
          created_by: userId,
        }));
        const { error: insErr } = await client.from('quotes').insert(rows);
        if (insErr) return res.status(400).json({ error: `quotes restore failed: ${insErr.message}` });
      }
      summary.quotes = payload.quotes.length;
    }

    res.json({ message: 'Database restored from JSON backup.', summary });
  } catch (err) {
    next(err);
  }
}

module.exports = { exportBackup, restoreBackup };
