function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    const isDoc = req && req.originalUrl && req.originalUrl.includes('/uploads/file');
    return res.status(400).json({
      error: isDoc
        ? 'File is larger than 20MB. Please choose a smaller file.'
        : 'Image is larger than 5MB. Please choose a smaller file.',
    });
  }

  const status = err.status || err.statusCode || 500;
  const message =
    status >= 500
      ? 'An unexpected server error occurred. Please try again.'
      : err.message || 'Request failed.';

  if (status >= 500) {
    console.error('[BioPulse API Error]', err);
  }

  res.status(status).json({ error: message });
}

module.exports = { notFoundHandler, errorHandler };
