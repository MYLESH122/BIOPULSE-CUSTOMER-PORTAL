const { createPublicClient, createUserClient } = require('../config/supabase');
const { setAuthCookies, clearAuthCookies, loadRoleFlags } = require('../middleware/auth');
const { logAdminAction } = require('../middleware/audit');

function formatAuthResponse(user, flags) {
  const { profile, isAdmin, isSuperAdmin, requirePasswordReset, emailVerified } = flags;
  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: (profile && profile.full_name) || user.user_metadata?.full_name || '',
      phone: profile?.phone || '',
      department: profile?.department || '',
      introduction: profile?.introduction || '',
      designation: profile?.designation || 'Team Member',
      role: profile?.role || 'member',
      approvalStatus: profile?.approval_status || 'pending',
      memberCode: profile?.member_code || null,
      emailVerified: Boolean(emailVerified),
      isAdmin: Boolean(isAdmin),
      isSuperAdmin: Boolean(isSuperAdmin),
      requirePasswordReset: Boolean(requirePasswordReset),
      createdAt: profile?.created_at || user.created_at,
    },
  };
}

async function register(req, res, next) {
  try {
    const { fullName, email, password } = req.validated;
    const client = createPublicClient();

    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    if (error) {
      return res.status(400).json({ error: error.message || 'Registration failed.' });
    }

    if (data.session) {
      setAuthCookies(res, data.session);
      const userClient = createUserClient(data.session.access_token);
      const flags = await loadRoleFlags(userClient, data.user);
      return res.status(201).json({
        message: 'Account created and signed in.',
        needsEmailVerification: false,
        ...formatAuthResponse(data.user, flags),
      });
    }

    return res.status(201).json({
      message: 'Account created! Please check your email to confirm your address before signing in.',
      needsEmailVerification: true,
      user: {
        id: data.user?.id,
        email: data.user?.email || email,
        fullName,
        role: 'member',
        approvalStatus: 'pending',
        emailVerified: false,
        isAdmin: false,
        isSuperAdmin: false,
        requirePasswordReset: false,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.validated;
    const requireSuperAdminFlag = Boolean(req.body && req.body.portal === 'super_admin');
    const client = createPublicClient();

    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) {
      return res.status(401).json({
        error: error?.message || 'Invalid email or password.',
      });
    }

    const userClient = createUserClient(data.session.access_token);
    const flags = await loadRoleFlags(userClient, data.user);

    // Block suspended accounts
    if (flags.profile && flags.profile.approval_status === 'suspended') {
      await userClient.auth.signOut().catch(() => {});
      clearAuthCookies(res);
      return res.status(403).json({
        error: 'Your account has been suspended. Please contact a BioPulse administrator.',
      });
    }

    // Strict Super Admin Portal check
    if (requireSuperAdminFlag && !flags.isSuperAdmin) {
      await userClient.auth.signOut().catch(() => {});
      clearAuthCookies(res);
      return res.status(403).json({
        error: 'Access denied. Only authorized & verified Super Admin accounts can sign in to this portal.',
      });
    }

    setAuthCookies(res, data.session);

    if (flags.isSuperAdmin) {
      await logAdminAction(
        { ...req, auth: { user: data.user, userClient, isSuperAdmin: true } },
        'ADMIN_LOGIN',
        'auth',
        data.user.id,
        { email: data.user.email, portal: requireSuperAdminFlag ? 'super_admin' : 'public_modal' }
      );
    }

    return res.json({
      message: 'Signed in successfully.',
      ...formatAuthResponse(data.user, flags),
    });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.validated;
    const client = createPublicClient();
    const origin = `${req.protocol}://${req.get('host')}`;
    const redirectTo = `${origin}/admin?reset=1`;

    // Always return a generic success message to prevent email enumeration
    await client.auth.resetPasswordForEmail(email, { redirectTo }).catch(() => {});

    res.json({
      message: 'If that email address exists in Supabase Auth, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res) {
  try {
    if (req.auth && req.auth.isSuperAdmin) {
      await logAdminAction(req, 'ADMIN_LOGOUT', 'auth', req.auth.user.id, {
        email: req.auth.user.email,
      });
    }
    if (req.auth && req.auth.userClient) {
      await req.auth.userClient.auth.signOut();
    }
  } catch {
    // Always clear cookies
  }
  clearAuthCookies(res);
  res.json({ message: 'Signed out successfully.' });
}

async function me(req, res) {
  return res.json(formatAuthResponse(req.auth.user, req.auth));
}

async function updateProfile(req, res, next) {
  try {
    const allowed = req.validated;
    const { data, error } = await req.auth.userClient
      .from('profiles')
      .update(allowed)
      .eq('id', req.auth.user.id)
      .select('id, email, full_name, phone, department, introduction, designation, role, approval_status, member_code, created_at')
      .single();

    if (error) {
      return res.status(400).json({ error: error.message || 'Could not update profile.' });
    }

    if (req.auth.isSuperAdmin) {
      await logAdminAction(req, 'PROFILE_UPDATE', 'profile', req.auth.user.id, {
        fields: Object.keys(allowed),
      });
    }

    return res.json({
      message: 'Profile updated successfully.',
      ...formatAuthResponse(req.auth.user, { ...req.auth, profile: data }),
    });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.validated;
    const email = req.auth.user.email;

    const verifier = createPublicClient();
    const { data: verifyData, error: verifyErr } = await verifier.auth.signInWithPassword({
      email,
      password: currentPassword,
    });

    if (verifyErr || !verifyData.session) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const userClient = createUserClient(verifyData.session.access_token);
    const { error: updateErr } = await userClient.auth.updateUser({ password: newPassword });

    if (updateErr) {
      return res.status(400).json({ error: updateErr.message || 'Could not update password.' });
    }

    setAuthCookies(res, verifyData.session);

    // Clear first-activation password reset requirement for Super Admins
    if (req.auth.isSuperAdmin) {
      await userClient
        .from('admin_permissions')
        .update({ require_password_reset: false })
        .eq('email', String(email || '').trim().toLowerCase());
      await logAdminAction(req, 'PASSWORD_CHANGED', 'auth', req.auth.user.id, { email });
    }

    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, forgotPassword, logout, me, updateProfile, changePassword };
