const { createPublicClient } = require('../config/supabase');
const { logAdminAction } = require('../middleware/audit');
const { mapCmsDocumentRow, removeStorageFile } = require('./mappers');

async function listDocuments(req, res, next) {
  try {
    const client = req.auth ? req.auth.userClient : createPublicClient();
    const category = String(req.query.category || '').trim();
    const visibility = String(req.query.visibility || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    let query = client.from('cms_documents').select('*').order('created_at', { ascending: false });
    if (category && category !== 'all') query = query.eq('category', category);
    if (visibility && visibility !== 'all') query = query.eq('visibility', visibility);

    const { data, error } = await query;
    if (error) return res.status(500).json({ error: error.message });

    let items = (data || []).map(mapCmsDocumentRow);
    if (q) {
      items = items.filter(d =>
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.originalName.toLowerCase().includes(q)
      );
    }

    res.json({ items });
  } catch (err) {
    next(err);
  }
}

async function getDownloadUrl(req, res, next) {
  try {
    const id = req.params.id;
    const client = req.auth ? req.auth.userClient : createPublicClient();
    const { data: doc, error } = await client
      .from('cms_documents')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!doc) return res.status(404).json({ error: 'Document not found or access denied.' });

    if (doc.bucket_name === 'biopulse-public-files' || doc.bucket_name === 'biopulse-media') {
      const url = doc.file_url || client.storage.from(doc.bucket_name).getPublicUrl(doc.file_path).data.publicUrl;
      return res.json({ url, filename: doc.original_name || doc.title });
    }

    if (!req.auth) {
      return res.status(401).json({ error: 'Sign in required to download this restricted document.' });
    }

    const { data: signed, error: signErr } = await req.auth.userClient.storage
      .from(doc.bucket_name)
      .createSignedUrl(doc.file_path, 300);

    if (signErr || !signed?.signedUrl) {
      return res.status(403).json({ error: signErr?.message || 'Access denied for this file.' });
    }

    res.json({ url: signed.signedUrl, filename: doc.original_name || doc.title });
  } catch (err) {
    next(err);
  }
}

async function createDocument(req, res, next) {
  try {
    const d = req.validated;
    const { data, error } = await req.auth.userClient
      .from('cms_documents')
      .insert({
        title: d.title,
        description: d.description || '',
        category: d.category || 'General',
        file_url: d.fileUrl || '',
        file_path: d.filePath || '',
        bucket_name: d.bucketName || 'biopulse-public-files',
        original_name: d.originalName || '',
        mime_type: d.mimeType || '',
        size_bytes: d.sizeBytes || 0,
        visibility: d.visibility || 'public',
        created_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    await logAdminAction(req, 'DOCUMENT_CREATED', 'cms_documents', data.id, { title: data.title, visibility: data.visibility });
    res.status(201).json({ message: 'Document saved.', item: mapCmsDocumentRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateDocument(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('cms_documents')
      .select('id, file_path, bucket_name')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Document not found.' });

    const { data, error } = await req.auth.userClient
      .from('cms_documents')
      .update({
        title: d.title,
        description: d.description || '',
        category: d.category || 'General',
        file_url: d.fileUrl || '',
        file_path: d.filePath || '',
        bucket_name: d.bucketName || 'biopulse-public-files',
        original_name: d.originalName || '',
        mime_type: d.mimeType || '',
        size_bytes: d.sizeBytes || 0,
        visibility: d.visibility || 'public',
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });
    if (existing.file_path && (existing.file_path !== (d.filePath || '') || existing.bucket_name !== (d.bucketName || 'biopulse-public-files'))) {
      await removeStorageFile(req.auth.userClient, existing.file_path, existing.bucket_name);
    }

    await logAdminAction(req, 'DOCUMENT_UPDATED', 'cms_documents', id, { title: data.title, visibility: data.visibility });
    res.json({ message: 'Document updated.', item: mapCmsDocumentRow(data) });
  } catch (err) {
    next(err);
  }
}

async function deleteDocument(req, res, next) {
  try {
    const id = req.params.id;
    const { data: existing, error: findErr } = await req.auth.userClient
      .from('cms_documents')
      .select('id, title, file_path, bucket_name')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!existing) return res.status(404).json({ error: 'Document not found.' });

    const { error } = await req.auth.userClient.from('cms_documents').delete().eq('id', id);
    if (error) return res.status(400).json({ error: error.message });

    if (existing.file_path) {
      await removeStorageFile(req.auth.userClient, existing.file_path, existing.bucket_name);
    }

    await logAdminAction(req, 'DOCUMENT_DELETED', 'cms_documents', id, { title: existing.title });
    res.json({ message: 'Document deleted.', deletedId: id });
  } catch (err) {
    next(err);
  }
}

module.exports = { listDocuments, getDownloadUrl, createDocument, updateDocument, deleteDocument };
