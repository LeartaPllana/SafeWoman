export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'not_found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'duplicate' });
  if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(422).json({ error: 'invalid_reference' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
  if ([502, 503].includes(err.status) && ['ai_not_configured', 'ai_unavailable'].includes(err.code)) {
    return res.status(err.status).json({ error: err.code });
  }
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ error: err.code || 'bad_request', fields: err.fields });
  }
  // Never print request data or provider/database messages that could contain user content.
  console.error('[error]', err.code || err.name || 'internal_error');
  return res.status(500).json({ error: 'server_error' });
}
