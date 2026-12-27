const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapTeamRow, removeStorageFile } = require('./mappers');

async function listTeam(req, res, next) {
  try {
    const client = createPublicClient();
    const category = String(req.query.category || '').trim();
    const department = String(req.query.department || '').trim().toLowerCase();
    const q = String(req.query.q || '').trim().toLowerCase();

    let query = client
      .from('team_members')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: error.message });

    let items = (data || []).map(mapTeamRow);
    if (department) {
      items = items.filter(m => m.department.toLowerCase().includes(department));
    }
    if (q) {
      items = items.filter(m =>
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.bio.toLowerCase().includes(q)
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function createMember(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('team_members')
      .insert({
        name: d.name,
        role: d.role,
        category: d.category,
        department: d.department || '',
        bio: d.bio || 'BioPulse team member advancing Healthcare & AI research.',
        photo_url: d.photo || '',
        photo_path: d.photoPath || '',
        portfolio_url: d.portfolio || '',
        display_order: d.displayOrder || 0,
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'TEAM_MEMBER_CREATED', 'team_members', data.id, { name: data.name, role: data.role });
    res.status(201).json({ message: 'Team member added.', item: mapTeamRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;

    const { data: existing, error: findErr } = await req.auth.userClient
      .from('team_members')
      .select('id, photo_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Team member not found.' });

    const { data, error } = await req.auth.userClient
      .from('team_members')
      .update({
        name: d.name,
        role: d.role,
        category: d.category,
        department: d.department || '',
        bio: d.bio || '',
        photo_url: d.photo || '',
        photo_path: d.photoPath || '',
        portfolio_url: d.portfolio || '',
        display_order: d.displayOrder ?? 0,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    if (existing.photo_path && existing.photo_path !== (d.photoPath || '')) {
      await removeStorageFile(req.auth.userClient, existing.photo_path);
    }

    await logAdminAction(req, 'TEAM_MEMBER_UPDATED', 'team_members', id, { name: data.name, role: data.role });
    res.json({ message: 'Team member updated.', item: mapTeamRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteMember(req, res, next) {
  try {
    const id = req.params.id;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('team_members')
      .select('id, name, photo_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Team member not found.' });

    const { error } = await req.auth.userClient.from('team_members').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });

    if (existing.photo_path) {
      await removeStorageFile(req.auth.userClient, existing.photo_path);
    }

    await logAdminAction(req, 'TEAM_MEMBER_DELETED', 'team_members', id, { name: existing.name });
    res.json({ message: 'Team member removed.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = { listTeam, createMember, updateMember, deleteMember };
