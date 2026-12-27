/**
 * Append-only audit logger for Super Admin actions.
 * Writes directly to public.admin_activity_logs using the authenticated user's JWT
 * (enforced by RLS: INSERT only, NO UPDATE/DELETE allowed).
 */
async function logAdminAction(req, action, targetType, targetId = '', details = {}) {
  try {
    if (!req || !req.auth || !req.auth.isSuperAdmin || !req.auth.userClient) return;
    const ipAddress =
      (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
      req.ip ||
      '';

    await req.auth.userClient.from('admin_activity_logs').insert({
      actor_id: req.auth.user.id,
      actor_email: String(req.auth.user.email || '').toLowerCase(),
      action: String(action).slice(0, 120),
      target_type: String(targetType).slice(0, 80),
      target_id: String(targetId || '').slice(0, 120),
      details: details && typeof details === 'object' ? details : {},
      ip_address: ipAddress.slice(0, 80),
    });
  } catch (err) {
    console.warn('[Audit log warning]', err.message || err);
  }
}

module.exports = { logAdminAction };
