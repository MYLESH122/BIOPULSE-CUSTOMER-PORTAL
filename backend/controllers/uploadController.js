const crypto = require('crypto');
const { env } = require('../config/env');

const FOLDER_WHITELIST = new Set(['team', 'innovations', 'achievements', 'events', 'gallery', 'branding', 'general']);
const EXT_MAP = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/plain': 'txt',
  'text/csv': 'csv',
};

async function uploadMedia(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an image file to upload.' });
    }

    const requestedFolder = String(req.body.folder || 'general').trim().toLowerCase();
    const folder = FOLDER_WHITELIST.has(requestedFolder) ? requestedFolder : 'general';
    const ext = EXT_MAP[req.file.mimetype] || 'jpg';
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const objectPath = `${folder}/${filename}`;

    const { error: uploadErr } = await req.auth.userClient.storage
      .from(env.storageBucket)
      .upload(objectPath, req.file.buffer, {
        contentType: req.file.mimetype,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Image upload failed.' });
    }

    const { data: pubData } = req.auth.userClient.storage
      .from(env.storageBucket)
      .getPublicUrl(objectPath);

    res.status(201).json({
      message: 'Image uploaded to Supabase Storage.',
      url: pubData.publicUrl,
      path: objectPath,
      bucket: env.storageBucket,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
  } catch (err) {
    next(err);
  }
}

async function uploadProjectFile(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a file to upload.' });
    }

    const requestedFolder = String(req.body.folder || 'documents').trim().toLowerCase();
    const visibility = String(req.body.visibility || 'public').trim().toLowerCase();
    const bucket = visibility === 'public' ? 'biopulse-public-files' : 'biopulse-private-files';
    const folder = ['projects', 'documents', 'presentations'].includes(requestedFolder) ? requestedFolder : 'documents';
    const ext = EXT_MAP[req.file.mimetype] || 'bin';
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const objectPath = `${folder}/${filename}`;

    const { error: uploadErr } = await req.auth.userClient.storage
      .from(bucket)
      .upload(objectPath, req.file.buffer, {
        contentType: req.file.mimetype,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'File upload failed.' });
    }

    let url = '';
    if (bucket === 'biopulse-public-files') {
      const { data: pubData } = req.auth.userClient.storage.from(bucket).getPublicUrl(objectPath);
      url = pubData.publicUrl;
    }

    res.status(201).json({
      message: 'File uploaded to Supabase Storage.',
      url,
      path: objectPath,
      bucket,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteMedia(req, res, next) {
  try {
    const objectPath = String(req.body?.path || '').trim();
    const bucket = String(req.body?.bucket || env.storageBucket).trim();
    if (!objectPath || objectPath.includes('..')) {
      return res.status(400).json({ error: 'Valid storage path is required.' });
    }
    if (!['biopulse-media', 'biopulse-public-files', 'biopulse-private-files'].includes(bucket)) {
      return res.status(400).json({ error: 'Invalid storage bucket.' });
    }

    const { error } = await req.auth.userClient.storage.from(bucket).remove([objectPath]);
    if (error) {
      return res.status(400).json({ error: error.message || 'Could not remove file.' });
    }

    res.json({ message: 'File removed from storage.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadMedia, uploadProjectFile, deleteMedia };
