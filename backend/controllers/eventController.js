const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapEventRow, removeStorageFile } = require('./mappers');

async function listEvents(req, res, next) {
  try {
    const includeDrafts = Boolean(req.auth && req.auth.isSuperAdmin && req.query.all === '1');
    const client = includeDrafts ? req.auth.userClient : createPublicClient();
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    let query = client.from('events').select('*').order('event_date', { ascending: true });
    if (!includeDrafts) query = query.eq('is_published', true);
    if (status && status !== 'all') query = query.eq('status', status);

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: error.message });

    let items = (data || []).map(mapEventRow);
    if (q) {
      items = items.filter(e =>
        e.title.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function createEvent(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('events')
      .insert({
        title: d.title,
        description: d.description || '',
        event_date: new Date(d.eventDate).toISOString(),
        end_date: d.endDate ? new Date(d.endDate).toISOString() : null,
        location: d.location || '',
        category: d.category || 'Workshop',
        status: d.status || 'upcoming',
        image_url: d.imageUrl || '',
        image_path: d.imagePath || '',
        registration_url: d.registrationUrl || '',
        is_published: d.isPublished !== false,
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'EVENT_CREATED', 'events', data.id, { title: data.title, status: data.status });
    res.status(201).json({ message: 'Event created.', item: mapEventRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateEvent(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;

    const { data: existing, error: findErr } = await req.auth.userClient
      .from('events')
      .select('id, image_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Event not found.' });

    const { data, error } = await req.auth.userClient
      .from('events')
      .update({
        title: d.title,
        description: d.description || '',
        event_date: new Date(d.eventDate).toISOString(),
        end_date: d.endDate ? new Date(d.endDate).toISOString() : null,
        location: d.location || '',
        category: d.category || 'Workshop',
        status: d.status || 'upcoming',
        image_url: d.imageUrl || '',
        image_path: d.imagePath || '',
        registration_url: d.registrationUrl || '',
        is_published: d.isPublished !== false,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    if (existing.image_path && existing.image_path !== (d.imagePath || '')) {
      await removeStorageFile(req.auth.userClient, existing.image_path, 'biopulse-media');
    }

    await logAdminAction(req, 'EVENT_UPDATED', 'events', id, { title: data.title, status: data.status });
    res.json({ message: 'Event updated.', item: mapEventRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteEvent(req, res, next) {
  try {
    const id = req.params.id;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('events')
      .select('id, title, image_path')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Event not found.' });

    const { error } = await req.auth.userClient.from('events').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });

    if (existing.image_path) {
      await removeStorageFile(req.auth.userClient, existing.image_path, 'biopulse-media');
    }

    await logAdminAction(req, 'EVENT_DELETED', 'events', id, { title: existing.title });
    res.json({ message: 'Event deleted.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = { listEvents, createEvent, updateEvent, deleteEvent };
