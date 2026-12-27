const { logAdminAction } = require('../middleware/audit');
const {
  mapMemberRow,
  mapAuditLogRow,
  mapAdminPermissionRow,
} = require('./mappers');

async function getDashboardStats(req, res, next) {
  try {
    const client = req.auth.userClient;
    const [
      profilesRes,
      innovRes,
      teamRes,
      achRes,
      eventsRes,
      galleryRes,
      cmsDocsRes,
      inqRes,
      logsRes,
      adminsRes,
      quotesRes,
    ] = await Promise.all([
      client.from('profiles').select('id, full_name, email, department, role, approval_status, created_at').order('created_at', { ascending: false }),
      client.from('innovations').select('id, title, category, status, created_at'),
      client.from('team_members').select('id, category, department'),
      client.from('achievements').select('id, category'),
      client.from('events').select('id, status, is_published'),
      client.from('gallery_items').select('id, category'),
      client.from('cms_documents').select('id, visibility, size_bytes'),
      client.from('contact_inquiries').select('id, status, created_at'),
      client.from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(20),
      client.from('admin_permissions').select('email, is_active'),
      client.from('quotes').select('id'),
    ]);

    const profiles = profilesRes.data || [];
    const innovations = innovRes.data || [];
    const team = teamRes.data || [];
    const achievements = achRes.data || [];
    const events = eventsRes.data || [];
    const gallery = galleryRes.data || [];
    const cmsDocs = cmsDocsRes.data || [];
    const inquiries = inqRes.data || [];
    const logs = logsRes.data || [];
    const admins = adminsRes.data || [];
    const quotes = quotesRes.data || [];

    const memberStatusCounts = { approved: 0, pending: 0, rejected: 0, suspended: 0 };
    const deptCounts = {};
    const monthlyRegs = {};

    for (const p of profiles) {
      if (memberStatusCounts[p.approval_status] !== undefined) {
        memberStatusCounts[p.approval_status]++;
      }
      const dept = (p.department || 'Unassigned').trim() || 'Unassigned';
      deptCounts[dept] = (deptCounts[dept] || 0) + 1;
      const month = String(p.created_at || '').slice(0, 7) || 'Unknown';
      monthlyRegs[month] = (monthlyRegs[month] || 0) + 1;
    }

    const projectStatusCounts = {};
    for (const i of innovations) {
      const st = i.status || 'Concept R&D';
      projectStatusCounts[st] = (projectStatusCounts[st] || 0) + 1;
    }

    const inquiryStatusCounts = { new: 0, read: 0, replied: 0, archived: 0 };
    for (const q of inquiries) {
      if (inquiryStatusCounts[q.status] !== undefined) inquiryStatusCounts[q.status]++;
    }

    res.json({
      stats: {
        totalMembers: profiles.length,
        approvedMembers: memberStatusCounts.approved,
        pendingApplications: memberStatusCounts.pending,
        rejectedMembers: memberStatusCounts.rejected,
        suspendedMembers: memberStatusCounts.suspended,
        totalProjects: innovations.length,
        totalTeamMembers: team.length,
        totalAchievements: achievements.length,
        totalEvents: events.length,
        totalGalleryImages: gallery.length,
        totalDocuments: cmsDocs.length,
        totalQuotes: quotes.length,
        totalInquiries: inquiries.length,
        newInquiries: inquiryStatusCounts.new,
        activeSuperAdmins: admins.filter(a => a.is_active).length,
      },
      charts: {
        memberStatus: memberStatusCounts,
        membersByDepartment: deptCounts,
        registrationsByMonth: Object.entries(monthlyRegs)
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([month, count]) => ({ month, count })),
        projectStatus: projectStatusCounts,
        inquiryStatus: inquiryStatusCounts,
      },
      recentRegistrations: profiles.slice(0, 6).map(p => ({
        id: p.id,
        fullName: p.full_name || p.email,
        email: p.email,
        department: p.department || 'Unassigned',
        role: p.role,
        approvalStatus: p.approval_status,
        createdAt: p.created_at,
      })),
      recentActivities: logs.map(mapAuditLogRow),
    });
  } catch (err) {
    next(err);
  }
}

async function listMembers(req, res, next) {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const department = String(req.query.department || '').trim().toLowerCase();
    const status = String(req.query.status || '').trim();
    const role = String(req.query.role || '').trim();

    let query = req.auth.userClient
      .from('profiles')
      .select('id, email, full_name, phone, department, designation, introduction, role, approval_status, member_code, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (status && status !== 'all') query = query.eq('approval_status', status);
    if (role && role !== 'all') query = query.eq('role', role);

    const { data, error } = await query;
    if (error) return res.status(400).json({ error: error.message });

    let items = (data || []).map(mapMemberRow);
    if (department && department !== 'all') {
      items = items.filter(m => m.department.toLowerCase() === department);
    }
    if (q) {
      items = items.filter(m =>
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.designation.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q)
      );
    }

    const departments = [...new Set((data || []).map(m => (m.department || '').trim()).filter(Boolean))].sort();
    res.json({ items, departments });
  } catch (err) {
    next(err);
  }
}

async function updateMember(req, res, next) {
  try {
    const id = req.params.id;
    const d = req.validated;

    const { data: before, error: findErr } = await req.auth.userClient
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return res.status(400).json({ error: findErr.message });
    if (!before) return res.status(404).json({ error: 'Member profile not found.' });

    const patch = {};
    if (d.fullName !== undefined) patch.full_name = d.fullName;
    if (d.phone !== undefined) patch.phone = d.phone;
    if (d.department !== undefined) patch.department = d.department;
    if (d.designation !== undefined) patch.designation = d.designation;
    if (d.introduction !== undefined) patch.introduction = d.introduction;
    if (d.role !== undefined) patch.role = d.role;
    if (d.approvalStatus !== undefined) patch.approval_status = d.approvalStatus;

    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'No fields provided to update.' });
    }

    const { data, error } = await req.auth.userClient
      .from('profiles')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    let action = 'MEMBER_UPDATED';
    if (d.approvalStatus && d.approvalStatus !== before.approval_status) {
      if (d.approvalStatus === 'approved') action = before.approval_status === 'suspended' ? 'MEMBER_RESTORED' : 'MEMBER_APPROVED';
      else if (d.approvalStatus === 'rejected') action = 'MEMBER_REJECTED';
      else if (d.approvalStatus === 'suspended') action = 'MEMBER_SUSPENDED';
    }

    await logAdminAction(req, action, 'profiles', id, {
      memberEmail: data.email,
      before: { role: before.role, approvalStatus: before.approval_status },
      after: { role: data.role, approvalStatus: data.approval_status },
    });

    res.json({ message: 'Member updated.', item: mapMemberRow(data) });
  } catch (err) {
    next(err);
  }
}

async function exportMembersCsv(req, res, next) {
  try {
    const { data, error } = await req.auth.userClient
      .from('profiles')
      .select('member_code, full_name, email, phone, department, designation, role, approval_status, created_at')
      .order('created_at', { ascending: false });

    if (error) return res.status(400).json({ error: error.message });

    const escapeCsv = val => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const header = ['Member Code', 'Full Name', 'Email', 'Phone', 'Department', 'Designation', 'Role', 'Status', 'Joined At'];
    const rows = (data || []).map(r =>
      [r.member_code, r.full_name, r.email, r.phone, r.department, r.designation, r.role, r.approval_status, r.created_at]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');

    await logAdminAction(req, 'MEMBERS_EXPORTED_CSV', 'profiles', 'all', { count: (data || []).length });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="biopulse-members.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
}

async function listAdmins(req, res, next) {
  try {
    const { data, error } = await req.auth.userClient
      .from('admin_permissions')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) return res.status(400).json({ error: error.message });
    res.json({ items: (data || []).map(mapAdminPermissionRow) });
  } catch (err) {
    next(err);
  }
}

async function addAdmin(req, res, next) {
  try {
    const email = req.validated.email.toLowerCase();
    const { data, error } = await req.auth.userClient
      .from('admin_permissions')
      .insert({
        email,
        role: 'super_admin',
        is_active: true,
        require_password_reset: req.validated.requirePasswordReset !== false,
        note: req.validated.note || '',
        added_by: req.auth.user.id,
      })
      .select('*')
      .single();

    if (error) return res.status(400).json({ error: error.message });

    await logAdminAction(req, 'SUPER_ADMIN_ADDED', 'admin_permissions', email, { note: data.note });
    res.status(201).json({ message: `${email} authorized as Super Admin.`, item: mapAdminPermissionRow(data) });
  } catch (err) {
    next(err);
  }
}

async function updateAdmin(req, res, next) {
  try {
    const email = String(req.params.email || '').trim().toLowerCase();
    const d = req.validated;

    if (email === String(req.auth.user.email || '').toLowerCase() && d.isActive === false) {
      return res.status(400).json({ error: 'You cannot deactivate your own active Super Admin account.' });
    }

    const patch = {};
    if (d.isActive !== undefined) patch.is_active = d.isActive;
    if (d.requirePasswordReset !== undefined) patch.require_password_reset = d.requirePasswordReset;
    if (d.note !== undefined) patch.note = d.note;

    const { data, error } = await req.auth.userClient
      .from('admin_permissions')
      .update(patch)
      .eq('email', email)
      .select('*')
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Admin permission not found.' });

    await logAdminAction(req, 'SUPER_ADMIN_UPDATED', 'admin_permissions', email, patch);
    res.json({ message: 'Admin permission updated.', item: mapAdminPermissionRow(data) });
  } catch (err) {
    next(err);
  }
}

async function removeAdmin(req, res, next) {
  try {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (email === String(req.auth.user.email || '').toLowerCase()) {
      return res.status(400).json({ error: 'You cannot remove your own Super Admin access.' });
    }

    const { data, error } = await req.auth.userClient
      .from('admin_permissions')
      .delete()
      .eq('email', email)
      .select('email')
      .maybeSingle();

    if (error) return res.status(400).json({ error: error.message });
    if (!data) return res.status(404).json({ error: 'Admin permission not found.' });

    await logAdminAction(req, 'SUPER_ADMIN_REMOVED', 'admin_permissions', email, {});
    res.json({ message: `${email} removed from Super Admin list.` });
  } catch (err) {
    next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const action = String(req.query.action || '').trim();
    const limit = Math.min(250, Math.max(10, Number(req.query.limit) || 100));

    let query = req.auth.userClient
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (action && action !== 'all') query = query.eq('action', action);

    const { data, error } = await query;
    if (error) return res.status(400).json({ error: error.message });

    let items = (data || []).map(mapAuditLogRow);
    if (q) {
      items = items.filter(l =>
        l.actorEmail.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.targetType.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q) ||
        JSON.stringify(l.details).toLowerCase().includes(q)
      );
    }

    const actions = [...new Set((data || []).map(l => l.action))].sort();
    res.json({ items, actions });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboardStats,
  listMembers,
  updateMember,
  exportMembersCsv,
  listAdmins,
  addAdmin,
  updateAdmin,
  removeAdmin,
  listAuditLogs,
};
