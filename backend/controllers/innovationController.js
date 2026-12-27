const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapInnovationRow, removeStorageFile } = require('./mappers');

async function listInnovations(req, res, next) {
  try {
    const client = createPublicClient();
    const q = String(req.query.q || '').trim().toLowerCase();
    const tag = String(req.query.tag || '').trim().toLowerCase();
    const status = String(req.query.status || '').trim();
    const category = String(req.query.category || '').trim().toLowerCase();

    const { data, error } = await client
      .from('innovations')
      .select('*')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) return res.status(500).json({ error: error.message });

    let items = (data || []).map(mapInnovationRow);
    if (status && status !== 'all') {
      items = items.filter(i => i.status === status);
    }
    if (category && category !== 'all') {
      items = items.filter(i => i.category.toLowerCase() === category);
    }
    if (tag) {
      items = items.filter(i => i.tags.some(t => t.toLowerCase() === tag));
    }
    if (q) {
      items = items.filter(i =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.tags.some(t => t.toLowerCase().includes(q))
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function createInnovation(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('innovations')
      .insert({
        icon: d.icon || d.title.slice(0, 2).toUpperCase(),
        title: d.title,
        category: d.category || 'Healthcare AI',
        status: d.status || 'Concept R&D',
        description: d.description,
        tags: d.tags || [],
        banner_url: d.banner || '',
        banner_path: d.bannerPath || '',
        pdf_url: d.pdfUrl || '',
        pdf_path: d.pdfPath || '',
        ppt_url: d.pptUrl || '',
        ppt_path: d.pptPath || '',
        display_order: d.displayOrder || 0,
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'PROJECT_CREATED', 'innovations', data.id, { title: data.title, status: data.status });
    res.status(201).json({ message: 'Project / innovation added.', item: mapInnovationRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateInnovation(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;

    const { data: existing, error: findErr } = await req.auth.userClient
      .from('innovations')
      .select('id, banner_path, pdf_path, ppt_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Project not found.' });

    const { data, error } = await req.auth.userClient
      .from('innovations')
      .update({
        icon: d.icon || d.title.slice(0, 2).toUpperCase(),
        title: d.title,
        category: d.category || 'Healthcare AI',
        status: d.status || 'Concept R&D',
        description: d.description,
        tags: d.tags || [],
        banner_url: d.banner || '',
        banner_path: d.bannerPath || '',
        pdf_url: d.pdfUrl || '',
        pdf_path: d.pdfPath || '',
        ppt_url: d.pptUrl || '',
        ppt_path: d.pptPath || '',
        display_order: d.displayOrder ?? 0,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    if (existing.banner_path && existing.banner_path !== (d.bannerPath || '')) {
      await removeStorageFile(req.auth.userClient, existing.banner_path, 'biopulse-media');
    }
    if (existing.pdf_path && existing.pdf_path !== (d.pdfPath || '')) {
      await removeStorageFile(req.auth.userClient, existing.pdf_path, 'biopulse-public-files');
    }
    if (existing.ppt_path && existing.ppt_path !== (d.pptPath || '')) {
      await removeStorageFile(req.auth.userClient, existing.ppt_path, 'biopulse-public-files');
    }

    await logAdminAction(req, 'PROJECT_UPDATED', 'innovations', id, { title: data.title, status: data.status });
    res.json({ message: 'Project / innovation updated.', item: mapInnovationRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteInnovation(req, res, next) {
  try {
    const id = req.params.id;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('innovations')
      .select('id, title, banner_path, pdf_path, ppt_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Project not found.' });

    const { error } = await req.auth.userClient.from('innovations').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });

    if (existing.banner_path) await removeStorageFile(req.auth.userClient, existing.banner_path, 'biopulse-media');
    if (existing.pdf_path) await removeStorageFile(req.auth.userClient, existing.pdf_path, 'biopulse-public-files');
    if (existing.ppt_path) await removeStorageFile(req.auth.userClient, existing.ppt_path, 'biopulse-public-files');

    await logAdminAction(req, 'PROJECT_DELETED', 'innovations', id, { title: existing.title });
    res.json({ message: 'Project removed.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = { listInnovations, createInnovation, updateInnovation, deleteInnovation };
