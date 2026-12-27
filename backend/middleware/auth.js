const { createPublicClient, createUserClient } = require('../config/supabase');
const { env } = require('../config/env');

const ACCESS_COOKIE = 'biopulse_access_token';
const REFRESH_COOKIE = 'biopulse_refresh_token';

function cookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
    maxAge: maxAgeMs,
  };
}

function setAuthCookies(res, session) {
  if (!session) return;
  const accessMaxAge = Math.max(60, (session.expires_in || 3600)) * 1000;
  res.cookie(ACCESS_COOKIE, session.access_token, cookieOptions(accessMaxAge));
  if (session.refresh_token) {
    res.cookie(REFRESH_COOKIE, session.refresh_token, cookieOptions(30 * 24 * 60 * 60 * 1000));
  }
}

function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_COOKIE, { path: '/' });
}

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.toLowerCase().startsWith('bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  if (req.cookies && req.cookies[ACCESS_COOKIE]) {
    return req.cookies[ACCESS_COOKIE];
  }
  return null;
}

async function loadRoleFlags(userClient, user) {
  const [{ data: profile }, { data: adminPerm }] = await Promise.all([
    userClient
      .from('profiles')
      .select('id, email, full_name, phone, department, introduction, designation, role, approval_status, member_code, created_at, updated_at')
      .eq('id', user.id)
      .maybeSingle(),
    userClient
      .from('admin_permissions')
      .select('email, role, is_active, require_password_reset')
      .eq('email', String(user.email || '').trim().toLowerCase())
      .maybeSingle(),
  ]);

  const emailVerified = Boolean(user.email_confirmed_at);
  const isAdmin = Boolean(
    profile && profile.role === 'admin' && profile.approval_status === 'approved'
  );
  const isSuperAdmin = Boolean(
    isAdmin &&
    emailVerified &&
    adminPerm &&
    adminPerm.role === 'super_admin' &&
    adminPerm.is_active === true
  );
  const requirePasswordReset = Boolean(isSuperAdmin && adminPerm && adminPerm.require_password_reset);

  return { profile, isAdmin, isSuperAdmin, requirePasswordReset, emailVerified };
}

async function resolveSessionUser(req, res) {
  let token = extractToken(req);
  const refreshToken = req.cookies && req.cookies[REFRESH_COOKIE];

  const pubClient = createPublicClient();
  let user = null;

  if (token) {
    const { data, error } = await pubClient.auth.getUser(token);
    if (!error && data && data.user) {
      user = data.user;
    }
  }

  if (!user && refreshToken) {
    const { data, error } = await pubClient.auth.refreshSession({ refresh_token: refreshToken });
    if (!error && data && data.session && data.user) {
      token = data.session.access_token;
      user = data.user;
      setAuthCookies(res, data.session);
    } else if (error) {
      clearAuthCookies(res);
    }
  }

  if (!user || !token) return null;

  const userClient = createUserClient(token);
  const flags = await loadRoleFlags(userClient, user);

  return { user, token, userClient, ...flags };
}

async function optionalAuth(req, res, next) {
  try {
    const resolved = await resolveSessionUser(req, res);
    if (resolved) req.auth = resolved;
    next();
  } catch (err) {
    next(err);
  }
}

async function requireAuth(req, res, next) {
  try {
    const resolved = await resolveSessionUser(req, res);
    if (!resolved) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    req.auth = resolved;
    next();
  } catch (err) {
    next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.auth) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  if (!req.auth.isAdmin) {
    return res.status(403).json({
      error: 'Admin permission required. Your account must be an approved administrator.',
    });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!req.auth) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  if (!req.auth.emailVerified) {
    return res.status(403).json({
      error: 'Verified email required to access the Super Admin Portal.',
    });
  }
  if (!req.auth.isSuperAdmin) {
    return res.status(403).json({
      error: 'Super Admin access denied. This email is not authorized in admin_permissions.',
    });
  }
  next();
}

module.exports = {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  setAuthCookies,
  clearAuthCookies,
  extractToken,
  loadRoleFlags,
  optionalAuth,
  requireAuth,
  requireAdmin,
  requireSuperAdmin,
};
