const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapAchievementRow, removeStorageFile } = require('./mappers');

async function listAchievements(req, res, next) {
  try {
    const client = createPublicClient();
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    let query = client
      .from('achievements')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: error.message });

    let items = (data || []).map(mapAchievementRow);
    if (q) {
      items = items.filter(a =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.issuer.toLowerCase().includes(q)
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function createAchievement(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('achievements')
      .insert({
        icon: d.icon || '★',
        title: d.title,
        category: d.category || '',
        issuer: d.issuer || '',
        award_date: d.awardDate ? d.awardDate : null,
        description: d.description,
        image_url: d.image || '',
        image_path: d.imagePath || '',
        display_order: d.displayOrder || 0,
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'ACHIEVEMENT_CREATED', 'achievements', data.id, { title: data.title });
    res.status(201).json({ message: 'Achievement / certification added.', item: mapAchievementRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateAchievement(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;

    const { data: existing, error: findErr } = await req.auth.userClient
      .from('achievements')
      .select('id, image_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Achievement not found.' });

    const { data, error } = await req.auth.userClient
      .from('achievements')
      .update({
        icon: d.icon || '★',
        title: d.title,
        category: d.category || '',
        issuer: d.issuer || '',
        award_date: d.awardDate ? d.awardDate : null,
        description: d.description,
        image_url: d.image || '',
        image_path: d.imagePath || '',
        display_order: d.displayOrder ?? 0,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    if (existing.image_path && existing.image_path !== (d.imagePath || '')) {
      await removeStorageFile(req.auth.userClient, existing.image_path);
    }

    await logAdminAction(req, 'ACHIEVEMENT_UPDATED', 'achievements', id, { title: data.title });
    res.json({ message: 'Achievement / certification updated.', item: mapAchievementRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteAchievement(req, res, next) {
  try {
    const id = req.params.id;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('achievements')
      .select('id, title, image_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Achievement not found.' });

    const { error } = await req.auth.userClient.from('achievements').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });

    if (existing.image_path) {
      await removeStorageFile(req.auth.userClient, existing.image_path);
    }

    await logAdminAction(req, 'ACHIEVEMENT_DELETED', 'achievements', id, { title: existing.title });
    res.json({ message: 'Achievement removed.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = { listAchievements, createAchievement, updateAchievement, deleteAchievement };
