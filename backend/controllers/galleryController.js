const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapAlbumRow, mapGalleryItemRow, removeStorageFile } = require('./mappers');

async function listAlbums(req, res, next) {
  try {
    const includeDrafts = Boolean(req.auth && req.auth.isSuperAdmin && req.query.all === '1');
    const client = includeDrafts ? req.auth.userClient : createPublicClient();
    let query = client.from('gallery_albums').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false });
    if (!includeDrafts) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) return res.status(500).json({ error: error.message });
    res.json({ items: (data || []).map(mapAlbumRow) });
  } catch (err) {
    next(err);
  }
}

async function createAlbum(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('gallery_albums')
      .insert({
        name: d.name,
        description: d.description || '',
        category: d.category || 'General',
        cover_url: d.coverUrl || '',
        cover_path: d.coverPath || '',
        display_order: d.displayOrder || 0,
        is_published: d.isPublished !== false,
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'ALBUM_CREATED', 'gallery_albums', data.id, { name: data.name });
    res.status(201).json({ message: 'Album created.', item: mapAlbumRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateAlbum(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('gallery_albums')
      .update({
        name: d.name,
        description: d.description || '',
        category: d.category || 'General',
        cover_url: d.coverUrl || '',
        cover_path: d.coverPath || '',
        display_order: d.displayOrder ?? 0,
        is_published: d.isPublished !== false,
      })
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Album not found.' });
    await logAdminAction(req, 'ALBUM_UPDATED', 'gallery_albums', id, { name: data.name });
    res.json({ message: 'Album updated.', item: mapAlbumRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteAlbum(req, res, next) {
  try {
    const id = req.params.id;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('gallery_albums')
      .select('id, name, cover_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Album not found.' });

    const { error } = await req.auth.userClient.from('gallery_albums').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });
    if (existing.cover_path) await removeStorageFile(req.auth.userClient, existing.cover_path, 'biopulse-media');
    await logAdminAction(req, 'ALBUM_DELETED', 'gallery_albums', id, { name: existing.name });
    res.json({ message: 'Album deleted.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

async function listItems(req, res, next) {
  try {
    const includeDrafts = Boolean(req.auth && req.auth.isSuperAdmin && req.query.all === '1');
    const client = includeDrafts ? req.auth.userClient : createPublicClient();
    const albumId = String(req.query.albumId || '').trim();
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    let query = client.from('gallery_items').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false });
    if (!includeDrafts) query = query.eq('is_published', true);
    if (albumId && albumId !== 'all') query = query.eq('album_id', albumId);
    if (category && category !== 'all') query = query.eq('category', category);

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: error.message });

    let items = (data || []).map(mapGalleryItemRow);
    if (q) {
      items = items.filter(g =>
        g.title.toLowerCase().includes(q) ||
        g.caption.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function createItem(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('gallery_items')
      .insert({
        album_id: d.albumId || null,
        title: d.title,
        caption: d.caption || '',
        category: d.category || 'General',
        image_url: d.imageUrl,
        image_path: d.imagePath || '',
        display_order: d.displayOrder || 0,
        is_published: d.isPublished !== false,
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'GALLERY_IMAGE_ADDED', 'gallery_items', data.id, { title: data.title });
    res.status(201).json({ message: 'Gallery image added.', item: mapGalleryItemRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateItem(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('gallery_items')
      .select('id, image_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Gallery image not found.' });

    const { data, error } = await req.auth.userClient
      .from('gallery_items')
      .update({
        album_id: d.albumId || null,
        title: d.title,
        caption: d.caption || '',
        category: d.category || 'General',
        image_url: d.imageUrl,
        image_path: d.imagePath || '',
        display_order: d.displayOrder ?? 0,
        is_published: d.isPublished !== false,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    if (existing.image_path && existing.image_path !== (d.imagePath || '')) {
      await removeStorageFile(req.auth.userClient, existing.image_path, 'biopulse-media');
    }
    await logAdminAction(req, 'GALLERY_IMAGE_UPDATED', 'gallery_items', id, { title: data.title });
    res.json({ message: 'Gallery image updated.', item: mapGalleryItemRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteItem(req, res, next) {
  try {
    const id = req.params.id;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('gallery_items')
      .select('id, title, image_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Gallery image not found.' });

    const { error } = await req.auth.userClient.from('gallery_items').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });
    if (existing.image_path) await removeStorageFile(req.auth.userClient, existing.image_path, 'biopulse-media');
    await logAdminAction(req, 'GALLERY_IMAGE_DELETED', 'gallery_items', id, { title: existing.title });
    res.json({ message: 'Gallery image deleted.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAlbums,
  createAlbum,
  updateAlbum,
  deleteAlbum,
  listItems,
  createItem,
  updateItem,
  deleteItem,
};
