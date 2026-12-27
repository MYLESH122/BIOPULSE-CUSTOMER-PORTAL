const { createClient } = require('@supabase/supabase-js');
const { env } = require('./env');

class UnsupportedWebSocket {
  constructor() {
    throw new Error('Realtime WebSocket connections are not supported in this Node.js runtime.');
  }
}

const baseOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
  realtime: {
    transport: typeof globalThis.WebSocket !== 'undefined' ? globalThis.WebSocket : UnsupportedWebSocket,
  },
};

/**
 * Public client using only the publishable/anon key.
 * All queries run under the `anon` Postgres role and are enforced by Supabase RLS.
 */
function createPublicClient() {
  return createClient(env.supabaseUrl, env.supabaseKey, baseOptions);
}

/**
 * Per-request authenticated client scoped to a user's Supabase JWT.
 * All queries and Storage actions run under the `authenticated` Postgres role
 * as that exact user — Supabase RLS enforces ownership and admin rules.
 */
function createUserClient(accessToken) {
  return createClient(env.supabaseUrl, env.supabaseKey, {
    ...baseOptions,
    global: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
  });
}

module.exports = { createPublicClient, createUserClient };
