(() => {
  'use strict';

  const apiMeta = document.querySelector('meta[name="biopulse-api-base"]');
  const API_BASE = (apiMeta && apiMeta.content ? apiMeta.content.trim().replace(/\/+$/, '') : '') + '/api';

  let currentUser = null;
  let state = {
    site: {},
    team: [],
    projects: [],
    achievements: [],
    quotes: [],
    inquiries: [],
    events: [],
    albums: [],
    gallery: [],
    documents: [],
    members: [],
    admins: [],
    logs: [],
  };

  // Pending upload state
  const pending = {
    heroBanner: { url: '', path: '' },
    logo: { url: '', path: '' },
    favicon: { url: '', path: '' },
    teamPhoto: { url: '', path: '' },
    projBanner: { url: '', path: '' },
    projPdf: { url: '', path: '' },
    projPpt: { url: '', path: '' },
    achImg: { url: '', path: '' },
    evtImg: { url: '', path: '' },
    galImg: { url: '', path: '' },
    docFile: { url: '', path: '', bucket: 'biopulse-public-files', originalName: '', mimeType: '', sizeBytes: 0 },
  };

  // Helpers
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const safeUrl = u => {
    const s = String(u ?? '').trim();
    if (!s) return '';
    if (s.startsWith('/assets/') || s.startsWith('#')) return s;
    return /^(https?:\/\/|mailto:)/i.test(s) ? s : '';
  };
  const fmtDate = iso => {
    if (!iso) return '—';
    try { return new Date(iso).toLocaleString(); } catch { return String(iso); }
  };
  const fmtLocalInput = iso => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const fmtBytes = b => {
    const n = Number(b || 0);
    if (!n) return '0 B';
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1048576).toFixed(2)} MB`;
  };
  const initials = name => (String(name || 'BP').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('') || 'BP').toUpperCase();

  let toastTimer = null;
  function toast(msg, type = '') {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast show' + (type ? ' ' + type : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
  }

  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function uploadWithProgress(url, formData, progWrapId) {
    return new Promise((resolve, reject) => {
      const wrap = progWrapId ? $(progWrapId) : null;
      const bar = wrap ? wrap.querySelector('.progress-bar') : null;
      if (wrap && bar) { wrap.style.display = 'block'; bar.style.width = '10%'; }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}${url}`, true);
      xhr.withCredentials = true;
      xhr.upload.onprogress = e => {
        if (e.lengthComputable && bar) {
          bar.style.width = `${Math.min(96, Math.round((e.loaded / e.total) * 100))}%`;
        }
      };
      xhr.onload = () => {
        if (wrap && bar) { bar.style.width = '100%'; setTimeout(() => { wrap.style.display = 'none'; bar.style.width = '0%'; }, 450); }
        let body = {};
        try { body = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(body);
        else reject(new Error(body.error || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => {
        if (wrap) wrap.style.display = 'none';
        reject(new Error('Network error during upload.'));
      };
      xhr.send(formData);
    });
  }

  function renderImgPreview(boxId, url, onRemove) {
    const box = $(boxId);
    if (!box) return;
    if (!url) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.style.display = 'flex';
    box.innerHTML = `<img src="${esc(safeUrl(url))}" alt="Preview"><button type="button" class="btn btn-danger btn-sm">Remove</button>`;
    box.querySelector('button').onclick = onRemove;
  }

  function showAuthAlert(msg, type = 'error') {
    const el = $('authAlert');
    el.innerHTML = msg ? `<div class="alert ${type}">${esc(msg)}</div>` : '';
  }

  // --- NAVIGATION ---
  const PANEL_TITLES = {
    dashboard: 'Dashboard',
    content: 'Website Content',
    home: 'Home Page Editor',
    about: 'About Us Editor',
    team: 'Team Management',
    projects: 'Projects Management',
    achievements: 'Achievements & Certifications',
    events: 'Events Management',
    gallery: 'Gallery Management',
    documents: 'Documents Management',
    members: 'Member Management',
    admins: 'Admin Accounts',
    logs: 'Activity Logs',
    settings: 'Website Settings',
    security: 'Security Settings',
  };

  function switchPanel(name) {
    document.querySelectorAll('.side-btn[data-panel]').forEach(b => b.classList.toggle('active', b.dataset.panel === name));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === `panel-${name}`));
    $('pageTitle').textContent = PANEL_TITLES[name] || 'Dashboard';
    $('sidebar').classList.remove('open');
    if (name === 'dashboard') loadDashboard();
    if (name === 'members') loadMembers();
    if (name === 'admins') loadAdmins();
    if (name === 'logs') loadLogs();
    if (name === 'content') loadInquiries();
    if (name === 'events') loadEvents();
    if (name === 'gallery') loadGallery();
    if (name === 'documents') loadDocuments();
  }

  document.querySelectorAll('.side-btn[data-panel]').forEach(btn => {
    btn.addEventListener('click', () => switchPanel(btn.dataset.panel));
  });
  $('mobileToggle').onclick = () => $('sidebar').classList.toggle('open');
  $('jumpSecurityBtn').onclick = () => switchPanel('security');

  // --- AUTH ---
  $('showForgotBtn').onclick = () => {
    $('loginBox').style.display = 'none';
    $('forgotBox').style.display = 'block';
    showAuthAlert('');
  };
  $('backToLoginBtn').onclick = () => {
    $('forgotBox').style.display = 'none';
    $('loginBox').style.display = 'block';
    showAuthAlert('');
  };

  $('saLoginForm').addEventListener('submit', async e => {
    e.preventDefault();
    showAuthAlert('');
    const btn = $('saLoginBtn');
    btn.disabled = true;
    btn.textContent = 'Verifying...';
    try {
      const res = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: $('saEmail').value.trim(),
          password: $('saPassword').value,
          portal: 'super_admin',
        }),
      });
      currentUser = res.user;
      e.target.reset();
      await enterShell();
      toast('Welcome to BioPulse Super Admin Portal', 'success');
    } catch (err) {
      showAuthAlert(err.message || 'Sign in denied.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In to Control Panel';
    }
  });

  $('saForgotForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('saForgotBtn');
    btn.disabled = true;
    try {
      const res = await api('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: $('fpEmail').value.trim() }),
      });
      showAuthAlert(res.message, 'success');
      e.target.reset();
    } catch (err) {
      showAuthAlert(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  async function doLogout() {
    try { await api('/auth/logout', { method: 'POST' }); } catch {}
    currentUser = null;
    $('appShell').style.display = 'none';
    $('authScreen').style.display = 'grid';
    showAuthAlert('Signed out safely.', 'info');
  }
  $('sidebarLogoutBtn').onclick = doLogout;

  async function bootAuth() {
    try {
      const data = await api('/auth/me');
      if (data.user && data.user.isSuperAdmin) {
        currentUser = data.user;
        await enterShell();
      } else {
        showAuthAlert('Access Denied: This signed-in account is not an authorized & verified Super Admin.', 'error');
      }
    } catch {
      // Not signed in — show login screen
    }
  }

  async function enterShell() {
    $('authScreen').style.display = 'none';
    $('appShell').style.display = 'grid';
    $('topAdminEmail').textContent = currentUser.email;
    $('resetBanner').style.display = currentUser.requirePasswordReset ? 'block' : 'none';
    $('sessionInfo').innerHTML = `
      <p><strong>Signed in as:</strong> ${esc(currentUser.email)}</p>
      <p><strong>Role:</strong> Super Admin (Verified: ${currentUser.emailVerified ? 'Yes' : 'No'})</p>
      <p><strong>Initial Password Reset Flag:</strong> ${currentUser.requirePasswordReset ? 'Required' : 'Cleared'}</p>
    `;
    await loadAllCms();
    await loadDashboard();
    if (currentUser.requirePasswordReset) {
      toast('Please update your password under Security Settings.', 'error');
    }
  }

  async function loadAllCms() {
    const data = await api('/site/bootstrap');
    state.site = data.site || {};
    state.team = data.team || [];
    state.projects = data.innovations || [];
    state.achievements = data.achievements || [];
    state.quotes = data.quotes || [];
    populateSiteForms();
    renderQuotes();
    renderTeam();
    renderProjects();
    renderAchievements();
    if (state.site.logoUrl) $('sidebarLogo').src = safeUrl(state.site.logoUrl) || '/assets/biopulse-logo.jpg';
  }

  // --- 1. DASHBOARD ---
  function renderBarChart(containerId, obj, colors = null) {
    const el = $(containerId);
    const entries = Array.isArray(obj) ? obj : Object.entries(obj || {}).map(([label, count]) => ({ label, count }));
    if (!entries.length) { el.innerHTML = '<p style="font-size:0.84rem;color:var(--text-muted);">No data yet.</p>'; return; }
    const max = Math.max(1, ...entries.map(e => Number(e.count || 0)));
    el.innerHTML = entries.map((e, i) => {
      const val = Number(e.count || 0);
      const pct = Math.round((val / max) * 100);
      const bg = colors ? colors[i % colors.length] : 'var(--grad)';
      return `
        <div class="chart-bar-row">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(e.label || e.month)}</span>
          <div class="chart-track"><div class="chart-fill" style="width:${pct}%;background:${bg};"></div></div>
          <strong style="text-align:right;">${val}</strong>
        </div>
      `;
    }).join('');
  }

  async function loadDashboard() {
    try {
      const data = await api('/super-admin/stats');
      const s = data.stats;
      $('kpiGrid').innerHTML = [
        ['Total Members', s.totalMembers, `${s.activeSuperAdmins} Super Admins`],
        ['Approved Members', s.approvedMembers, 'Active accounts'],
        ['Pending Applications', s.pendingApplications, s.suspendedMembers ? `${s.suspendedMembers} suspended` : 'Needs review'],
        ['Total Projects', s.totalProjects, `${s.totalTeamMembers} public team`],
        ['Total Documents', s.totalDocuments, `${s.totalGalleryImages} gallery photos`],
        ['Achievements', s.totalAchievements, `${s.totalEvents} events`],
        ['Inquiries', s.totalInquiries, `${s.newInquiries} unread`],
        ['Quotes', s.totalQuotes, 'Live rotator'],
      ].map(([label, val, sub]) => `
        <div class="kpi-card">
          <span class="kpi-label">${esc(label)}</span>
          <span class="kpi-val">${esc(val)}</span>
          <span class="kpi-sub">${esc(sub)}</span>
        </div>
      `).join('');

      renderBarChart('chartMemberStatus', data.charts.memberStatus, ['#16A34A', '#D97706', '#DC2626', '#64748B']);
      renderBarChart('chartProjectStatus', data.charts.projectStatus);
      renderBarChart('chartRegistrations', data.charts.registrationsByMonth);
      renderBarChart('chartDepartments', data.charts.membersByDepartment);

      $('recentRegsList').innerHTML = (data.recentRegistrations || []).length
        ? data.recentRegistrations.map(r => `
            <div class="list-item">
              <div class="list-item-main">
                <div class="thumb">${esc(initials(r.fullName))}</div>
                <div>
                  <strong>${esc(r.fullName)}</strong>
                  <div style="font-size:0.78rem;color:var(--text-muted);">${esc(r.email)} • ${esc(r.department)}</div>
                </div>
              </div>
              <span class="badge ${r.approvalStatus === 'approved' ? 'green' : r.approvalStatus === 'pending' ? 'amber' : 'red'}">${esc(r.approvalStatus)}</span>
            </div>
          `).join('')
        : '<p style="font-size:0.84rem;color:var(--text-muted);">No registrations yet.</p>';

      $('recentLogsList').innerHTML = (data.recentActivities || []).length
        ? data.recentActivities.slice(0, 6).map(l => `
            <div class="list-item">
              <div>
                <strong>${esc(l.action)}</strong> <span class="badge blue">${esc(l.targetType)}</span>
                <div style="font-size:0.76rem;color:var(--text-muted);">${esc(l.actorEmail)} • ${esc(fmtDate(l.createdAt))}</div>
              </div>
            </div>
          `).join('')
        : '<p style="font-size:0.84rem;color:var(--text-muted);">No admin activities logged yet.</p>';
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // --- SITE / HOME / ABOUT / SETTINGS FORMS ---
  function addRepeatRow(containerId, labelVal = '', urlVal = '', ph1 = 'Label', ph2 = 'Value / URL') {
    const row = document.createElement('div');
    row.className = 'repeat-row';
    row.innerHTML = `
      <input type="text" placeholder="${esc(ph1)}" value="${esc(labelVal)}" class="r-a" style="padding:8px 10px;border:1px solid var(--border-strong);border-radius:8px;font-size:0.84rem;">
      <input type="text" placeholder="${esc(ph2)}" value="${esc(urlVal)}" class="r-b" style="padding:8px 10px;border:1px solid var(--border-strong);border-radius:8px;font-size:0.84rem;">
      <button type="button" class="btn btn-danger btn-sm">✕</button>
    `;
    row.querySelector('button').onclick = () => row.remove();
    $(containerId).appendChild(row);
  }
  $('addStatRowBtn').onclick = () => addRepeatRow('statsRows', '', '', 'Stat Label (e.g. Projects)', 'Value (e.g. 12+)');
  $('addNavRowBtn').onclick = () => addRepeatRow('navRows', '', '', 'Menu Label', '#section or https://...');
  $('addSocialRowBtn').onclick = () => addRepeatRow('socialRows', '', '', 'Platform (e.g. LinkedIn)', 'https://...');

  function readRepeatRows(containerId, key1, key2) {
    return [...$(containerId).querySelectorAll('.repeat-row')]
      .map(r => ({ [key1]: r.querySelector('.r-a').value.trim(), [key2]: r.querySelector('.r-b').value.trim() }))
      .filter(x => x[key1] && x[key2]);
  }

  function populateSiteForms() {
    const s = state.site;
    $('hqText').value = s.heroQuote || '';
    $('hqAuthor').value = s.heroQuoteAuthor || '';
    $('hSiteTitle').value = s.siteTitle || 'BioPulse — Healthcare & AI';
    $('hEyebrow').value = s.heroEyebrow || '';
    $('hHeadline').value = s.heroHeadline || '';
    $('hLead').value = s.heroLead || '';
    $('hCta1Label').value = s.heroCtaPrimaryLabel || 'Explore Innovations';
    $('hCta1Url').value = s.heroCtaPrimaryUrl || '#innovations';
    $('hCta2Label').value = s.heroCtaSecondaryLabel || 'Partner With Us';
    $('hCta2Url').value = s.heroCtaSecondaryUrl || '#contact';
    $('hAnnActive').checked = Boolean(s.announcementActive);
    $('hAnnText').value = s.announcementText || '';
    $('hAnnUrl').value = s.announcementUrl || '';
    pending.heroBanner = { url: s.heroBannerUrl || '', path: s.heroBannerPath || '' };
    renderImgPreview('hBannerPreview', pending.heroBanner.url, () => { pending.heroBanner = { url: '', path: '' }; $('hBannerFile').value = ''; renderImgPreview('hBannerPreview', ''); });

    $('statsRows').innerHTML = '';
    (s.stats || []).forEach(st => addRepeatRow('statsRows', st.label, st.value, 'Stat Label', 'Value'));

    $('abSecTitle').value = s.aboutSectionTitle || '';
    $('abSecSub').value = s.aboutSectionSubtitle || '';
    $('ab1Title').value = s.about1Title || '';
    $('ab1Desc').value = s.about1Desc || '';
    $('ab2Title').value = s.about2Title || '';
    $('ab2Desc').value = s.about2Desc || '';
    $('ab3Title').value = s.about3Title || '';
    $('ab3Desc').value = s.about3Desc || '';
    $('abHubDesc').value = s.hubDesc || '';
    $('abHubBadge').value = s.hubBadge || '';
    $('abVision').value = s.visionText || '';
    $('abMission').value = s.missionText || '';
    $('abTeamSub').value = s.teamSectionSubtitle || '';

    pending.logo = { url: s.logoUrl || '/assets/biopulse-logo.jpg', path: s.logoPath || '' };
    pending.favicon = { url: s.faviconUrl || '/assets/biopulse-logo.jpg', path: s.faviconPath || '' };
    renderImgPreview('sLogoPreview', pending.logo.url, () => { pending.logo = { url: '/assets/biopulse-logo.jpg', path: '' }; renderImgPreview('sLogoPreview', pending.logo.url, () => {}); });
    renderImgPreview('sFavPreview', pending.favicon.url, () => { pending.favicon = { url: '/assets/biopulse-logo.jpg', path: '' }; renderImgPreview('sFavPreview', pending.favicon.url, () => {}); });

    const th = s.themeSettings || {};
    $('sColorPrimary').value = th.primary || '#104E7B';
    $('sColorTeal').value = th.teal || '#389896';
    $('sColorGreen').value = th.green || '#46A87E';
    $('sEmail').value = s.email || '';
    $('sLocation').value = s.location || '';
    $('sInstaHandle').value = s.instagramHandle || '';
    $('sInstaUrl').value = s.instagramUrl || '';
    $('sPortalLabel').value = s.officialPortalLabel || '';
    $('sPortalUrl').value = s.officialPortalUrl || '';
    $('sFooterTagline').value = s.footerTagline || '';
    $('sFooterCopy').value = s.footerCopyright || '';
    $('sFooterDisc').value = s.footerDisclaimer || '';

    $('navRows').innerHTML = '';
    (s.navItems || []).forEach(n => addRepeatRow('navRows', n.label, n.url, 'Menu Label', '#section or URL'));
    $('socialRows').innerHTML = '';
    (s.socialLinks || []).forEach(sl => addRepeatRow('socialRows', sl.label, sl.url, 'Platform', 'https://...'));
  }

  async function saveSitePatch(patch, okMsg) {
    const res = await api('/site', { method: 'PUT', body: JSON.stringify(patch) });
    state.site = res.site;
    populateSiteForms();
    if (state.site.logoUrl) $('sidebarLogo').src = safeUrl(state.site.logoUrl) || '/assets/biopulse-logo.jpg';
    toast(okMsg, 'success');
  }

  $('heroQuoteForm').onsubmit = async e => {
    e.preventDefault();
    try { await saveSitePatch({ heroQuote: $('hqText').value.trim(), heroQuoteAuthor: $('hqAuthor').value.trim() }, 'Hero quote saved!'); }
    catch (err) { toast(err.message, 'error'); }
  };

  $('homeForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await saveSitePatch({
        siteTitle: $('hSiteTitle').value.trim(),
        heroEyebrow: $('hEyebrow').value.trim(),
        heroHeadline: $('hHeadline').value.trim(),
        heroLead: $('hLead').value.trim(),
        heroCtaPrimaryLabel: $('hCta1Label').value.trim(),
        heroCtaPrimaryUrl: $('hCta1Url').value.trim(),
        heroCtaSecondaryLabel: $('hCta2Label').value.trim(),
        heroCtaSecondaryUrl: $('hCta2Url').value.trim(),
        heroBannerUrl: pending.heroBanner.url,
        heroBannerPath: pending.heroBanner.path,
        announcementActive: $('hAnnActive').checked,
        announcementText: $('hAnnText').value.trim(),
        announcementUrl: $('hAnnUrl').value.trim(),
        stats: readRepeatRows('statsRows', 'label', 'value'),
      }, 'Home page updated live!');
    } catch (err) { toast(err.message, 'error'); }
  };

  $('aboutForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await saveSitePatch({
        aboutSectionTitle: $('abSecTitle').value.trim(),
        aboutSectionSubtitle: $('abSecSub').value.trim(),
        about1Title: $('ab1Title').value.trim(),
        about1Desc: $('ab1Desc').value.trim(),
        about2Title: $('ab2Title').value.trim(),
        about2Desc: $('ab2Desc').value.trim(),
        about3Title: $('ab3Title').value.trim(),
        about3Desc: $('ab3Desc').value.trim(),
        hubDesc: $('abHubDesc').value.trim(),
        hubBadge: $('abHubBadge').value.trim(),
        visionText: $('abVision').value.trim(),
        missionText: $('abMission').value.trim(),
        teamSectionSubtitle: $('abTeamSub').value.trim(),
      }, 'About Us updated live!');
    } catch (err) { toast(err.message, 'error'); }
  };

  $('settingsForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await saveSitePatch({
        logoUrl: pending.logo.url,
        logoPath: pending.logo.path,
        faviconUrl: pending.favicon.url,
        faviconPath: pending.favicon.path,
        themeSettings: {
          primary: $('sColorPrimary').value,
          teal: $('sColorTeal').value,
          green: $('sColorGreen').value,
        },
        email: $('sEmail').value.trim(),
        location: $('sLocation').value.trim(),
        instagramHandle: $('sInstaHandle').value.trim(),
        instagramUrl: $('sInstaUrl').value.trim(),
        officialPortalLabel: $('sPortalLabel').value.trim() || 'BioPulse Official Portal',
        officialPortalUrl: $('sPortalUrl').value.trim(),
        footerTagline: $('sFooterTagline').value.trim(),
        footerCopyright: $('sFooterCopy').value.trim(),
        footerDisclaimer: $('sFooterDisc').value.trim(),
        navItems: readRepeatRows('navRows', 'label', 'url'),
        socialLinks: readRepeatRows('socialRows', 'label', 'url'),
      }, 'Website settings saved!');
    } catch (err) { toast(err.message, 'error'); }
  };

  // Image upload bindings
  function bindImageUpload(inputId, folder, pendingKey, previewId, progId) {
    $(inputId).addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const fd = new FormData();
        fd.append('folder', folder);
        fd.append('file', file);
        const res = await uploadWithProgress('/uploads', fd, progId);
        pending[pendingKey] = { url: res.url, path: res.path };
        renderImgPreview(previewId, res.url, () => {
          pending[pendingKey] = { url: '', path: '' };
          $(inputId).value = '';
          renderImgPreview(previewId, '');
        });
        toast('Image uploaded!', 'success');
      } catch (err) {
        $(inputId).value = '';
        toast(err.message, 'error');
      }
    });
  }
  bindImageUpload('hBannerFile', 'branding', 'heroBanner', 'hBannerPreview', 'hBannerProg');
  bindImageUpload('sLogoFile', 'branding', 'logo', 'sLogoPreview', 'sLogoProg');
  bindImageUpload('sFavFile', 'branding', 'favicon', 'sFavPreview', 'sFavProg');
  bindImageUpload('tPhotoFile', 'team', 'teamPhoto', 'tPhotoPreview', 'tPhotoProg');
  bindImageUpload('pBannerFile', 'innovations', 'projBanner', 'pBannerPreview', 'pBannerProg');
  bindImageUpload('aImgFile', 'achievements', 'achImg', 'aImgPreview', 'aImgProg');
  bindImageUpload('eImgFile', 'events', 'evtImg', 'eImgPreview', 'eImgProg');
  bindImageUpload('gImgFile', 'gallery', 'galImg', 'gImgPreview', 'gImgProg');

  // Project PDF / PPT uploads
  function bindProjectDocUpload(inputId, pendingKey, infoId, progId) {
    $(inputId).addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const fd = new FormData();
        fd.append('folder', 'projects');
        fd.append('visibility', 'public');
        fd.append('file', file);
        const res = await uploadWithProgress('/uploads/file', fd, progId);
        pending[pendingKey] = { url: res.url, path: res.path };
        $(infoId).innerHTML = `Uploaded: <a href="${esc(safeUrl(res.url))}" target="_blank">${esc(res.originalName || 'View file')}</a>`;
        toast('File uploaded!', 'success');
      } catch (err) {
        $(inputId).value = '';
        toast(err.message, 'error');
      }
    });
  }
  bindProjectDocUpload('pPdfFile', 'projPdf', 'pPdfInfo', 'pPdfProg');
  bindProjectDocUpload('pPptFile', 'projPpt', 'pPptInfo', 'pPptProg');

  // --- QUOTES & INQUIRIES ---
  function renderQuotes() {
    $('quotesList').innerHTML = state.quotes.map(q => `
      <div class="list-item">
        <div style="flex:1;min-width:0;">
          <strong>${esc(q.author)}</strong> <span class="badge teal">${esc(q.theme || 'Quote')}</span>
          <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:3px;">“${esc(q.text)}”</div>
        </div>
        <div class="form-row">
          <button class="btn btn-outline btn-sm" data-eq="${esc(q.id)}">Edit</button>
          <button class="btn btn-danger btn-sm" data-dq="${esc(q.id)}">Delete</button>
        </div>
      </div>
    `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No quotes yet.</p>';
    $('quotesList').querySelectorAll('[data-eq]').forEach(b => b.onclick = () => {
      const q = state.quotes.find(x => x.id === b.dataset.eq);
      if (!q) return;
      $('editQuoteId').value = q.id; $('qText').value = q.text; $('qAuthor').value = q.author; $('qTheme').value = q.theme || '';
      $('quoteFormHeading').textContent = 'Edit Quote'; $('quoteSubmitBtn').textContent = 'Save Quote'; $('cancelQuoteBtn').style.display = 'inline-flex';
    });
    $('quotesList').querySelectorAll('[data-dq]').forEach(b => b.onclick = async () => {
      if (!confirm('Delete this quote permanently?')) return;
      try { await api(`/quotes/${b.dataset.dq}`, { method: 'DELETE' }); state.quotes = state.quotes.filter(x => x.id !== b.dataset.dq); renderQuotes(); toast('Quote deleted', 'success'); }
      catch (err) { toast(err.message, 'error'); }
    });
  }
  $('cancelQuoteBtn').onclick = () => {
    $('quoteForm').reset(); $('editQuoteId').value = '';
    $('quoteFormHeading').textContent = 'Vision & Mission Quote Rotator'; $('quoteSubmitBtn').textContent = 'Add Quote'; $('cancelQuoteBtn').style.display = 'none';
  };
  $('quoteForm').onsubmit = async e => {
    e.preventDefault();
    const id = $('editQuoteId').value;
    const payload = { text: $('qText').value.trim(), author: $('qAuthor').value.trim(), theme: $('qTheme').value.trim() || 'Science & Innovation' };
    try {
      if (id) { const r = await api(`/quotes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); state.quotes = state.quotes.map(x => x.id === id ? r.item : x); }
      else { const r = await api('/quotes', { method: 'POST', body: JSON.stringify(payload) }); state.quotes.push(r.item); }
      $('cancelQuoteBtn').click(); renderQuotes(); toast('Quote saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  async function loadInquiries() {
    try {
      const p = new URLSearchParams();
      if ($('inqStatus').value !== 'all') p.set('status', $('inqStatus').value);
      if ($('inqSearch').value.trim()) p.set('q', $('inqSearch').value.trim());
      const res = await api(`/inquiries?${p}`);
      state.inquiries = res.items || [];
      $('inquiriesList').innerHTML = state.inquiries.map(i => `
        <div class="list-item" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <strong>${esc(i.subject)}</strong> <span class="badge ${i.status === 'new' ? 'blue' : i.status === 'replied' ? 'green' : 'amber'}">${esc(i.status)}</span>
              <div style="font-size:0.78rem;color:var(--text-muted);">${esc(i.name)} (${esc(i.email)}) • ${esc(fmtDate(i.createdAt))}</div>
            </div>
            <div class="form-row">
              <select data-is="${esc(i.id)}" style="padding:5px 8px;border-radius:8px;border:1px solid var(--border-strong);font-size:0.78rem;">
                ${['new', 'read', 'replied', 'archived'].map(st => `<option value="${st}" ${i.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
              <a class="btn btn-outline btn-sm" href="mailto:${esc(i.email)}?subject=${encodeURIComponent('Re: ' + i.subject)}">Reply</a>
              <button class="btn btn-danger btn-sm" data-di="${esc(i.id)}">Delete</button>
            </div>
          </div>
          <div style="font-size:0.84rem;color:var(--text-secondary);white-space:pre-wrap;margin-top:6px;">${esc(i.message)}</div>
        </div>
      `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No inquiries found.</p>';
      $('inquiriesList').querySelectorAll('[data-is]').forEach(sel => sel.onchange = async () => {
        try { await api(`/inquiries/${sel.dataset.is}/status`, { method: 'PATCH', body: JSON.stringify({ status: sel.value }) }); loadInquiries(); toast('Status updated', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
      $('inquiriesList').querySelectorAll('[data-di]').forEach(b => b.onclick = async () => {
        if (!confirm('Delete this inquiry?')) return;
        try { await api(`/inquiries/${b.dataset.di}`, { method: 'DELETE' }); loadInquiries(); toast('Inquiry deleted', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    } catch (err) { toast(err.message, 'error'); }
  }
  $('inqStatus').onchange = loadInquiries;
  $('inqSearch').oninput = loadInquiries;

  // --- TEAM ---
  function renderTeam() {
    const q = $('teamSearch').value.trim().toLowerCase();
    const list = state.team.filter(m => !q || m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q) || (m.department || '').toLowerCase().includes(q));
    $('teamList').innerHTML = list.map(m => `
      <div class="list-item">
        <div class="list-item-main">
          <div class="thumb">${m.photo ? `<img src="${esc(safeUrl(m.photo))}" alt="">` : esc(initials(m.name))}</div>
          <div>
            <strong>${esc(m.name)}</strong> <span class="badge teal">${esc(m.category)}</span>
            <div style="font-size:0.8rem;color:var(--text-muted);">${esc(m.role)}${m.department ? ' • ' + esc(m.department) : ''}</div>
          </div>
        </div>
        <div class="form-row">
          <button class="btn btn-outline btn-sm" data-et="${esc(m.id)}">Edit</button>
          <button class="btn btn-danger btn-sm" data-dt="${esc(m.id)}">Delete</button>
        </div>
      </div>
    `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No team members found.</p>';

    $('teamList').querySelectorAll('[data-et]').forEach(b => b.onclick = () => {
      const m = state.team.find(x => x.id === b.dataset.et);
      if (!m) return;
      $('editTeamId').value = m.id; $('tName').value = m.name; $('tRole').value = m.role;
      $('tCategory').value = m.category; $('tDept').value = m.department || ''; $('tPortfolio').value = m.portfolio || ''; $('tBio').value = m.bio || '';
      pending.teamPhoto = { url: m.photo || '', path: m.photoPath || '' };
      renderImgPreview('tPhotoPreview', pending.teamPhoto.url, () => { pending.teamPhoto = { url: '', path: '' }; renderImgPreview('tPhotoPreview', ''); });
      $('teamHeading').textContent = `Edit: ${m.name}`; $('teamSubmitBtn').textContent = 'Save Member'; $('cancelTeamBtn').style.display = 'inline-flex';
    });
    $('teamList').querySelectorAll('[data-dt]').forEach(b => b.onclick = async () => {
      if (!confirm('Delete this team member permanently?')) return;
      try { await api(`/team/${b.dataset.dt}`, { method: 'DELETE' }); state.team = state.team.filter(x => x.id !== b.dataset.dt); renderTeam(); toast('Member removed', 'success'); }
      catch (err) { toast(err.message, 'error'); }
    });
  }
  $('teamSearch').oninput = renderTeam;
  $('cancelTeamBtn').onclick = () => {
    $('teamForm').reset(); $('editTeamId').value = ''; pending.teamPhoto = { url: '', path: '' };
    renderImgPreview('tPhotoPreview', ''); $('teamHeading').textContent = 'Add Team Member'; $('teamSubmitBtn').textContent = 'Add Team Member'; $('cancelTeamBtn').style.display = 'none';
  };
  $('teamForm').onsubmit = async e => {
    e.preventDefault();
    const id = $('editTeamId').value;
    const payload = {
      name: $('tName').value.trim(), role: $('tRole').value.trim(), category: $('tCategory').value,
      department: $('tDept').value.trim(), portfolio: $('tPortfolio').value.trim(), bio: $('tBio').value.trim(),
      photo: pending.teamPhoto.url, photoPath: pending.teamPhoto.path,
    };
    try {
      if (id) { const r = await api(`/team/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); state.team = state.team.map(x => x.id === id ? r.item : x); }
      else { const r = await api('/team', { method: 'POST', body: JSON.stringify(payload) }); state.team.push(r.item); }
      $('cancelTeamBtn').click(); renderTeam(); toast('Team member saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  // --- PROJECTS ---
  function renderProjects() {
    const q = $('projSearch').value.trim().toLowerCase();
    const st = $('projStatusFilter').value;
    const list = state.projects.filter(p => (st === 'all' || p.status === st) && (!q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)));
    $('projList').innerHTML = list.map(p => `
      <div class="list-item">
        <div class="list-item-main">
          <div class="thumb">${p.banner ? `<img src="${esc(safeUrl(p.banner))}" alt="">` : esc(p.icon || initials(p.title))}</div>
          <div>
            <strong>${esc(p.title)}</strong> <span class="badge blue">${esc(p.status)}</span> <span class="badge">${esc(p.category)}</span>
            <div style="font-size:0.78rem;color:var(--text-muted);">${esc((p.tags || []).join(' • '))}${p.pdfUrl ? ' • PDF' : ''}${p.pptUrl ? ' • PPT' : ''}</div>
          </div>
        </div>
        <div class="form-row">
          <button class="btn btn-outline btn-sm" data-ep="${esc(p.id)}">Edit</button>
          <button class="btn btn-danger btn-sm" data-dp="${esc(p.id)}">Delete</button>
        </div>
      </div>
    `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No projects found.</p>';

    $('projList').querySelectorAll('[data-ep]').forEach(b => b.onclick = () => {
      const p = state.projects.find(x => x.id === b.dataset.ep);
      if (!p) return;
      $('editProjId').value = p.id; $('pTitle').value = p.title; $('pCategory').value = p.category || 'Healthcare AI';
      $('pStatus').value = p.status || 'Concept R&D'; $('pIcon').value = p.icon || ''; $('pTags').value = (p.tags || []).join(', '); $('pDesc').value = p.description;
      pending.projBanner = { url: p.banner || '', path: p.bannerPath || '' };
      pending.projPdf = { url: p.pdfUrl || '', path: p.pdfPath || '' };
      pending.projPpt = { url: p.pptUrl || '', path: p.pptPath || '' };
      renderImgPreview('pBannerPreview', pending.projBanner.url, () => { pending.projBanner = { url: '', path: '' }; renderImgPreview('pBannerPreview', ''); });
      $('pPdfInfo').innerHTML = p.pdfUrl ? `<a href="${esc(safeUrl(p.pdfUrl))}" target="_blank">Current PDF ↗</a>` : '';
      $('pPptInfo').innerHTML = p.pptUrl ? `<a href="${esc(safeUrl(p.pptUrl))}" target="_blank">Current PPT ↗</a>` : '';
      $('projHeading').textContent = `Edit: ${p.title}`; $('projSubmitBtn').textContent = 'Save Project'; $('cancelProjBtn').style.display = 'inline-flex';
    });
    $('projList').querySelectorAll('[data-dp]').forEach(b => b.onclick = async () => {
      if (!confirm('Delete this project permanently?')) return;
      try { await api(`/innovations/${b.dataset.dp}`, { method: 'DELETE' }); state.projects = state.projects.filter(x => x.id !== b.dataset.dp); renderProjects(); toast('Project deleted', 'success'); }
      catch (err) { toast(err.message, 'error'); }
    });
  }
  $('projSearch').oninput = renderProjects;
  $('projStatusFilter').onchange = renderProjects;
  $('cancelProjBtn').onclick = () => {
    $('projForm').reset(); $('editProjId').value = '';
    pending.projBanner = { url: '', path: '' }; pending.projPdf = { url: '', path: '' }; pending.projPpt = { url: '', path: '' };
    renderImgPreview('pBannerPreview', ''); $('pPdfInfo').innerHTML = ''; $('pPptInfo').innerHTML = '';
    $('projHeading').textContent = 'Add Project / Innovation'; $('projSubmitBtn').textContent = 'Add Project'; $('cancelProjBtn').style.display = 'none';
  };
  $('projForm').onsubmit = async e => {
    e.preventDefault();
    const id = $('editProjId').value;
    const payload = {
      title: $('pTitle').value.trim(), category: $('pCategory').value.trim() || 'Healthcare AI', status: $('pStatus').value,
      icon: $('pIcon').value.trim(), tags: $('pTags').value.split(',').map(x => x.trim()).filter(Boolean), description: $('pDesc').value.trim(),
      banner: pending.projBanner.url, bannerPath: pending.projBanner.path,
      pdfUrl: pending.projPdf.url, pdfPath: pending.projPdf.path,
      pptUrl: pending.projPpt.url, pptPath: pending.projPpt.path,
    };
    try {
      if (id) { const r = await api(`/innovations/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); state.projects = state.projects.map(x => x.id === id ? r.item : x); }
      else { const r = await api('/innovations', { method: 'POST', body: JSON.stringify(payload) }); state.projects.push(r.item); }
      $('cancelProjBtn').click(); renderProjects(); toast('Project saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  // --- ACHIEVEMENTS ---
  function renderAchievements() {
    $('achList').innerHTML = state.achievements.map(a => `
      <div class="list-item">
        <div class="list-item-main">
          <div class="thumb">${a.image ? `<img src="${esc(safeUrl(a.image))}" alt="">` : esc(a.icon || '★')}</div>
          <div>
            <strong>${esc(a.title)}</strong> ${a.category ? `<span class="badge teal">${esc(a.category)}</span>` : ''}
            <div style="font-size:0.78rem;color:var(--text-muted);">${esc(a.issuer || '')}${a.awardDate ? ' • ' + esc(a.awardDate) : ''}</div>
          </div>
        </div>
        <div class="form-row">
          <button class="btn btn-outline btn-sm" data-ea="${esc(a.id)}">Edit</button>
          <button class="btn btn-danger btn-sm" data-da="${esc(a.id)}">Delete</button>
        </div>
      </div>
    `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No achievements yet.</p>';
    $('achList').querySelectorAll('[data-ea]').forEach(b => b.onclick = () => {
      const a = state.achievements.find(x => x.id === b.dataset.ea);
      if (!a) return;
      $('editAchId').value = a.id; $('aTitle').value = a.title; $('aCategory').value = a.category || '';
      $('aIcon').value = a.icon || '★'; $('aIssuer').value = a.issuer || ''; $('aDate').value = a.awardDate || ''; $('aDesc').value = a.description;
      pending.achImg = { url: a.image || '', path: a.imagePath || '' };
      renderImgPreview('aImgPreview', pending.achImg.url, () => { pending.achImg = { url: '', path: '' }; renderImgPreview('aImgPreview', ''); });
      $('achHeading').textContent = `Edit: ${a.title}`; $('achSubmitBtn').textContent = 'Save Changes'; $('cancelAchBtn').style.display = 'inline-flex';
    });
    $('achList').querySelectorAll('[data-da]').forEach(b => b.onclick = async () => {
      if (!confirm('Delete this achievement?')) return;
      try { await api(`/achievements/${b.dataset.da}`, { method: 'DELETE' }); state.achievements = state.achievements.filter(x => x.id !== b.dataset.da); renderAchievements(); toast('Achievement deleted', 'success'); }
      catch (err) { toast(err.message, 'error'); }
    });
  }
  $('cancelAchBtn').onclick = () => {
    $('achForm').reset(); $('editAchId').value = ''; pending.achImg = { url: '', path: '' }; renderImgPreview('aImgPreview', '');
    $('achHeading').textContent = 'Add Achievement / Certification'; $('achSubmitBtn').textContent = 'Add Achievement'; $('cancelAchBtn').style.display = 'none';
  };
  $('achForm').onsubmit = async e => {
    e.preventDefault();
    const id = $('editAchId').value;
    const payload = {
      title: $('aTitle').value.trim(), category: $('aCategory').value, icon: $('aIcon').value.trim() || '★',
      issuer: $('aIssuer').value.trim(), awardDate: $('aDate').value, description: $('aDesc').value.trim(),
      image: pending.achImg.url, imagePath: pending.achImg.path,
    };
    try {
      if (id) { const r = await api(`/achievements/${id}`, { method: 'PUT', body: JSON.stringify(payload) }); state.achievements = state.achievements.map(x => x.id === id ? r.item : x); }
      else { const r = await api('/achievements', { method: 'POST', body: JSON.stringify(payload) }); state.achievements.push(r.item); }
      $('cancelAchBtn').click(); renderAchievements(); toast('Achievement saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  // --- EVENTS ---
  async function loadEvents() {
    try {
      const res = await api('/events?all=1');
      state.events = res.items || [];
      $('evtList').innerHTML = state.events.map(ev => `
        <div class="list-item">
          <div class="list-item-main">
            <div class="thumb">${ev.imageUrl ? `<img src="${esc(safeUrl(ev.imageUrl))}" alt="">` : 'EV'}</div>
            <div>
              <strong>${esc(ev.title)}</strong> <span class="badge blue">${esc(ev.status)}</span> ${ev.isPublished ? '<span class="badge green">Published</span>' : '<span class="badge amber">Draft</span>'}
              <div style="font-size:0.78rem;color:var(--text-muted);">${esc(fmtDate(ev.eventDate))} • ${esc(ev.location || 'TBA')}</div>
            </div>
          </div>
          <div class="form-row">
            <button class="btn btn-outline btn-sm" data-ee="${esc(ev.id)}">Edit</button>
            <button class="btn btn-danger btn-sm" data-de="${esc(ev.id)}">Delete</button>
          </div>
        </div>
      `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No events created yet.</p>';
      $('evtList').querySelectorAll('[data-ee]').forEach(b => b.onclick = () => {
        const ev = state.events.find(x => x.id === b.dataset.ee);
        if (!ev) return;
        $('editEvtId').value = ev.id; $('eTitle').value = ev.title; $('eCategory').value = ev.category || 'Workshop';
        $('eStatus').value = ev.status || 'upcoming';
        $('eDate').value = fmtLocalInput(ev.eventDate);
        $('eEndDate').value = fmtLocalInput(ev.endDate);
        $('eLocation').value = ev.location || ''; $('eRegUrl').value = ev.registrationUrl || ''; $('eDesc').value = ev.description || '';
        $('ePublished').checked = ev.isPublished;
        pending.evtImg = { url: ev.imageUrl || '', path: ev.imagePath || '' };
        renderImgPreview('eImgPreview', pending.evtImg.url, () => { pending.evtImg = { url: '', path: '' }; renderImgPreview('eImgPreview', ''); });
        $('evtHeading').textContent = `Edit: ${ev.title}`; $('evtSubmitBtn').textContent = 'Save Event'; $('cancelEvtBtn').style.display = 'inline-flex';
      });
      $('evtList').querySelectorAll('[data-de]').forEach(b => b.onclick = async () => {
        if (!confirm('Delete this event permanently?')) return;
        try { await api(`/events/${b.dataset.de}`, { method: 'DELETE' }); loadEvents(); toast('Event deleted', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    } catch (err) { toast(err.message, 'error'); }
  }
  $('cancelEvtBtn').onclick = () => {
    $('evtForm').reset(); $('editEvtId').value = ''; pending.evtImg = { url: '', path: '' }; renderImgPreview('eImgPreview', '');
    $('evtHeading').textContent = 'Create Event'; $('evtSubmitBtn').textContent = 'Create Event'; $('cancelEvtBtn').style.display = 'none';
  };
  $('evtForm').onsubmit = async e => {
    e.preventDefault();
    const id = $('editEvtId').value;
    const payload = {
      title: $('eTitle').value.trim(), category: $('eCategory').value.trim() || 'Workshop', status: $('eStatus').value,
      eventDate: $('eDate').value, endDate: $('eEndDate').value, location: $('eLocation').value.trim(),
      registrationUrl: $('eRegUrl').value.trim(), description: $('eDesc').value.trim(),
      isPublished: $('ePublished').checked, imageUrl: pending.evtImg.url, imagePath: pending.evtImg.path,
    };
    try {
      if (id) await api(`/events/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/events', { method: 'POST', body: JSON.stringify(payload) });
      $('cancelEvtBtn').click(); loadEvents(); toast('Event saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  // --- GALLERY ---
  async function loadGallery() {
    try {
      const [alRes, itRes] = await Promise.all([api('/gallery/albums?all=1'), api('/gallery/items?all=1')]);
      state.albums = alRes.items || [];
      state.gallery = itRes.items || [];

      $('gAlbum').innerHTML = '<option value="">No Album</option>' + state.albums.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');
      $('albumsList').innerHTML = state.albums.map(a => `
        <div class="list-item">
          <div><strong>${esc(a.name)}</strong> <span class="badge">${esc(a.category)}</span></div>
          <div class="form-row">
            <button class="btn btn-outline btn-sm" data-eal="${esc(a.id)}">Edit</button>
            <button class="btn btn-danger btn-sm" data-dal="${esc(a.id)}">Delete</button>
          </div>
        </div>
      `).join('') || '<p style="font-size:0.82rem;color:var(--text-muted);">No albums yet.</p>';

      $('albumsList').querySelectorAll('[data-eal]').forEach(b => b.onclick = () => {
        const a = state.albums.find(x => x.id === b.dataset.eal);
        if (!a) return;
        $('editAlbumId').value = a.id; $('alName').value = a.name; $('alCategory').value = a.category || 'General'; $('alDesc').value = a.description || ''; $('alPublished').checked = a.isPublished;
        $('albumHeading').textContent = `Edit Album: ${a.name}`; $('albumSubmitBtn').textContent = 'Save Album'; $('cancelAlbumBtn').style.display = 'inline-flex';
      });
      $('albumsList').querySelectorAll('[data-dal]').forEach(b => b.onclick = async () => {
        if (!confirm('Delete this album? (Images inside will remain ungrouped.)')) return;
        try { await api(`/gallery/albums/${b.dataset.dal}`, { method: 'DELETE' }); loadGallery(); toast('Album deleted', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });

      $('galleryGrid').innerHTML = state.gallery.map(g => `
        <div class="gallery-tile">
          <img src="${esc(safeUrl(g.imageUrl))}" alt="${esc(g.title)}">
          <div class="gallery-tile-body">
            <strong>${esc(g.title)}</strong>
            <span class="badge teal" style="width:max-content;">${esc(g.category)}</span>
            <p>${esc(g.caption || '')}</p>
            <div class="form-row">
              <button class="btn btn-outline btn-sm" data-eg="${esc(g.id)}">Edit</button>
              <button class="btn btn-danger btn-sm" data-dg="${esc(g.id)}">Delete</button>
            </div>
          </div>
        </div>
      `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No gallery images uploaded yet.</p>';

      $('galleryGrid').querySelectorAll('[data-eg]').forEach(b => b.onclick = () => {
        const g = state.gallery.find(x => x.id === b.dataset.eg);
        if (!g) return;
        $('editGalId').value = g.id; $('gTitle').value = g.title; $('gAlbum').value = g.albumId || ''; $('gCategory').value = g.category || 'General'; $('gCaption').value = g.caption || ''; $('gPublished').checked = g.isPublished;
        pending.galImg = { url: g.imageUrl, path: g.imagePath || '' };
        renderImgPreview('gImgPreview', g.imageUrl, () => { pending.galImg = { url: '', path: '' }; renderImgPreview('gImgPreview', ''); });
        $('galHeading').textContent = `Edit Image: ${g.title}`; $('galSubmitBtn').textContent = 'Save Image'; $('cancelGalBtn').style.display = 'inline-flex';
      });
      $('galleryGrid').querySelectorAll('[data-dg]').forEach(b => b.onclick = async () => {
        if (!confirm('Delete this gallery image permanently?')) return;
        try { await api(`/gallery/items/${b.dataset.dg}`, { method: 'DELETE' }); loadGallery(); toast('Image deleted', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    } catch (err) { toast(err.message, 'error'); }
  }
  $('cancelAlbumBtn').onclick = () => {
    $('albumForm').reset(); $('editAlbumId').value = ''; $('albumHeading').textContent = 'Create Album'; $('albumSubmitBtn').textContent = 'Create Album'; $('cancelAlbumBtn').style.display = 'none';
  };
  $('albumForm').onsubmit = async e => {
    e.preventDefault();
    const id = $('editAlbumId').value;
    const payload = { name: $('alName').value.trim(), category: $('alCategory').value.trim() || 'General', description: $('alDesc').value.trim(), isPublished: $('alPublished').checked };
    try {
      if (id) await api(`/gallery/albums/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/gallery/albums', { method: 'POST', body: JSON.stringify(payload) });
      $('cancelAlbumBtn').click(); loadGallery(); toast('Album saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };
  $('cancelGalBtn').onclick = () => {
    $('galForm').reset(); $('editGalId').value = ''; pending.galImg = { url: '', path: '' }; renderImgPreview('gImgPreview', '');
    $('galHeading').textContent = 'Upload Gallery Image'; $('galSubmitBtn').textContent = 'Save Image'; $('cancelGalBtn').style.display = 'none';
  };
  $('galForm').onsubmit = async e => {
    e.preventDefault();
    if (!pending.galImg.url) return toast('Please upload an image first.', 'error');
    const id = $('editGalId').value;
    const payload = {
      title: $('gTitle').value.trim(), albumId: $('gAlbum').value || null, category: $('gCategory').value.trim() || 'General',
      caption: $('gCaption').value.trim(), isPublished: $('gPublished').checked,
      imageUrl: pending.galImg.url, imagePath: pending.galImg.path,
    };
    try {
      if (id) await api(`/gallery/items/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/gallery/items', { method: 'POST', body: JSON.stringify(payload) });
      $('cancelGalBtn').click(); loadGallery(); toast('Gallery image saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  // --- DOCUMENTS ---
  $('dFile').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('folder', 'documents');
      fd.append('visibility', $('dVisibility').value);
      fd.append('file', file);
      const res = await uploadWithProgress('/uploads/file', fd, 'dFileProg');
      pending.docFile = {
        url: res.url, path: res.path, bucket: res.bucket,
        originalName: res.originalName, mimeType: res.mimeType, sizeBytes: res.size,
      };
      $('dFileInfo').textContent = `Uploaded: ${res.originalName} (${fmtBytes(res.size)})`;
      toast('Document uploaded!', 'success');
    } catch (err) {
      $('dFile').value = '';
      toast(err.message, 'error');
    }
  });

  async function loadDocuments() {
    try {
      const p = new URLSearchParams();
      if ($('docVisFilter').value !== 'all') p.set('visibility', $('docVisFilter').value);
      if ($('docSearch').value.trim()) p.set('q', $('docSearch').value.trim());
      const res = await api(`/documents?${p}`);
      state.documents = res.items || [];
      $('docsList').innerHTML = state.documents.map(d => `
        <div class="list-item">
          <div class="list-item-main">
            <div class="thumb">DOC</div>
            <div>
              <strong>${esc(d.title)}</strong> <span class="badge ${d.visibility === 'public' ? 'green' : d.visibility === 'members' ? 'blue' : 'red'}">${esc(d.visibility)}</span>
              <div style="font-size:0.78rem;color:var(--text-muted);">${esc(d.category)} • ${esc(d.originalName || 'file')} • ${esc(fmtBytes(d.sizeBytes))}</div>
            </div>
          </div>
          <div class="form-row">
            <button class="btn btn-outline btn-sm" data-dldoc="${esc(d.id)}">Download</button>
            <button class="btn btn-outline btn-sm" data-ed="${esc(d.id)}">Edit</button>
            <button class="btn btn-danger btn-sm" data-dd="${esc(d.id)}">Delete</button>
          </div>
        </div>
      `).join('') || '<p style="font-size:0.84rem;color:var(--text-muted);">No documents uploaded yet.</p>';
      $('docsList').querySelectorAll('[data-dldoc]').forEach(b => b.onclick = async () => {
        try { const r = await api(`/documents/${b.dataset.dldoc}/download`); window.open(r.url, '_blank', 'noopener'); }
        catch (err) { toast(err.message, 'error'); }
      });
      $('docsList').querySelectorAll('[data-ed]').forEach(b => b.onclick = () => {
        const d = state.documents.find(x => x.id === b.dataset.ed);
        if (!d) return;
        $('editDocId').value = d.id; $('dTitle').value = d.title; $('dCategory').value = d.category; $('dVisibility').value = d.visibility; $('dDesc').value = d.description || '';
        pending.docFile = { url: d.fileUrl, path: d.filePath, bucket: d.bucketName, originalName: d.originalName, mimeType: d.mimeType, sizeBytes: d.sizeBytes };
        $('dFileInfo').textContent = `Current file: ${d.originalName || d.filePath}`;
        $('docHeading').textContent = `Edit Document: ${d.title}`; $('docSubmitBtn').textContent = 'Save Changes'; $('cancelDocBtn').style.display = 'inline-flex';
      });
      $('docsList').querySelectorAll('[data-dd]').forEach(b => b.onclick = async () => {
        if (!confirm('Delete this document permanently?')) return;
        try { await api(`/documents/${b.dataset.dd}`, { method: 'DELETE' }); loadDocuments(); toast('Document deleted', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    } catch (err) { toast(err.message, 'error'); }
  }
  $('docSearch').oninput = loadDocuments;
  $('docVisFilter').onchange = loadDocuments;
  $('cancelDocBtn').onclick = () => {
    $('docForm').reset(); $('editDocId').value = ''; $('dFileInfo').textContent = '';
    pending.docFile = { url: '', path: '', bucket: 'biopulse-public-files', originalName: '', mimeType: '', sizeBytes: 0 };
    $('docHeading').textContent = 'Upload Document'; $('docSubmitBtn').textContent = 'Save Document'; $('cancelDocBtn').style.display = 'none';
  };
  $('docForm').onsubmit = async e => {
    e.preventDefault();
    if (!pending.docFile.path) return toast('Please select and upload a file first.', 'error');
    const id = $('editDocId').value;
    const payload = {
      title: $('dTitle').value.trim(), category: $('dCategory').value.trim() || 'General',
      visibility: $('dVisibility').value, description: $('dDesc').value.trim(),
      fileUrl: pending.docFile.url, filePath: pending.docFile.path, bucketName: pending.docFile.bucket,
      originalName: pending.docFile.originalName, mimeType: pending.docFile.mimeType, sizeBytes: pending.docFile.sizeBytes,
    };
    try {
      if (id) await api(`/documents/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/documents', { method: 'POST', body: JSON.stringify(payload) });
      $('cancelDocBtn').click(); loadDocuments(); toast('Document saved!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  // --- MEMBER MANAGEMENT ---
  async function loadMembers() {
    try {
      const p = new URLSearchParams();
      if ($('memSearch').value.trim()) p.set('q', $('memSearch').value.trim());
      if ($('memDeptFilter').value !== 'all') p.set('department', $('memDeptFilter').value);
      if ($('memStatusFilter').value !== 'all') p.set('status', $('memStatusFilter').value);
      if ($('memRoleFilter').value !== 'all') p.set('role', $('memRoleFilter').value);
      const res = await api(`/super-admin/members?${p}`);
      state.members = res.items || [];

      const currDept = $('memDeptFilter').value;
      $('memDeptFilter').innerHTML = '<option value="all">All Departments</option>' + (res.departments || []).map(d => `<option value="${esc(d)}" ${d === currDept ? 'selected' : ''}>${esc(d)}</option>`).join('');

      $('membersTableBody').innerHTML = state.members.map(m => `
        <tr>
          <td><strong>${esc(m.fullName || '—')}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${esc(m.email)}</div></td>
          <td>${esc(m.department || 'Unassigned')}</td>
          <td><span class="badge ${m.role === 'admin' ? 'blue' : ''}">${esc(m.role)}</span></td>
          <td><span class="badge ${m.approvalStatus === 'approved' ? 'green' : m.approvalStatus === 'pending' ? 'amber' : 'red'}">${esc(m.approvalStatus)}</span></td>
          <td style="font-size:0.78rem;color:var(--text-muted);">${esc(new Date(m.createdAt).toLocaleDateString())}</td>
          <td>
            <div class="form-row" style="gap:6px;">
              ${m.approvalStatus !== 'approved' ? `<button class="btn btn-primary btn-sm" data-mstat="${esc(m.id)}" data-val="approved">${m.approvalStatus === 'suspended' ? 'Restore' : 'Approve'}</button>` : ''}
              ${m.approvalStatus === 'pending' ? `<button class="btn btn-danger btn-sm" data-mstat="${esc(m.id)}" data-val="rejected">Reject</button>` : ''}
              ${m.approvalStatus === 'approved' && m.email !== currentUser.email ? `<button class="btn btn-danger btn-sm" data-mstat="${esc(m.id)}" data-val="suspended">Suspend</button>` : ''}
              <button class="btn btn-outline btn-sm" data-emem="${esc(m.id)}">Edit</button>
            </div>
          </td>
        </tr>
      `).join('') || '<tr><td colspan="6" style="color:var(--text-muted);text-align:center;">No matching members found.</td></tr>';

      $('membersTableBody').querySelectorAll('[data-mstat]').forEach(b => b.onclick = async () => {
        const val = b.dataset.val;
        if (!confirm(`Change this member's status to "${val}"?`)) return;
        try { await api(`/super-admin/members/${b.dataset.mstat}`, { method: 'PATCH', body: JSON.stringify({ approvalStatus: val }) }); loadMembers(); toast(`Member marked ${val}`, 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
      $('membersTableBody').querySelectorAll('[data-emem]').forEach(b => b.onclick = () => {
        const m = state.members.find(x => x.id === b.dataset.emem);
        if (!m) return;
        $('emId').value = m.id; $('emName').value = m.fullName || m.email; $('emPhone').value = m.phone || '';
        $('emDept').value = m.department || ''; $('emDesig').value = m.designation || 'Team Member';
        $('emRole').value = m.role; $('emStatus').value = m.approvalStatus; $('emIntro').value = m.introduction || '';
        $('memberModal').classList.add('open');
      });
    } catch (err) { toast(err.message, 'error'); }
  }
  $('memSearch').oninput = loadMembers;
  $('memDeptFilter').onchange = loadMembers;
  $('memStatusFilter').onchange = loadMembers;
  $('memRoleFilter').onchange = loadMembers;
  $('closeMemberModal').onclick = () => $('memberModal').classList.remove('open');
  $('editMemberForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api(`/super-admin/members/${$('emId').value}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: $('emName').value.trim(), phone: $('emPhone').value.trim() || null,
          department: $('emDept').value.trim() || null, designation: $('emDesig').value.trim() || null,
          role: $('emRole').value, approvalStatus: $('emStatus').value, introduction: $('emIntro').value.trim() || null,
        }),
      });
      $('memberModal').classList.remove('open'); loadMembers(); toast('Member updated!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };
  $('exportMembersBtn').onclick = () => {
    window.location.href = `${API_BASE}/super-admin/members/export`;
  };

  // --- ADMIN ACCOUNTS ---
  async function loadAdmins() {
    try {
      const res = await api('/super-admin/admins');
      state.admins = res.items || [];
      $('adminsList').innerHTML = state.admins.map(a => `
        <div class="list-item">
          <div>
            <strong>${esc(a.email)}</strong>
            <span class="badge ${a.isActive ? 'green' : 'red'}">${a.isActive ? 'Active' : 'Disabled'}</span>
            ${a.requirePasswordReset ? '<span class="badge amber">Reset Pending</span>' : ''}
            <div style="font-size:0.78rem;color:var(--text-muted);">${esc(a.note || 'Super Admin')} • Added ${esc(fmtDate(a.createdAt))}</div>
          </div>
          <div class="form-row">
            ${a.email !== currentUser.email ? `
              <button class="btn btn-outline btn-sm" data-atog="${esc(a.email)}" data-act="${!a.isActive}">${a.isActive ? 'Disable' : 'Enable'}</button>
              <button class="btn btn-danger btn-sm" data-adel="${esc(a.email)}">Remove</button>
            ` : '<span class="badge blue">You</span>'}
          </div>
        </div>
      `).join('');
      $('adminsList').querySelectorAll('[data-atog]').forEach(b => b.onclick = async () => {
        try { await api(`/super-admin/admins/${encodeURIComponent(b.dataset.atog)}`, { method: 'PATCH', body: JSON.stringify({ isActive: b.dataset.act === 'true' }) }); loadAdmins(); toast('Admin updated', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
      $('adminsList').querySelectorAll('[data-adel]').forEach(b => b.onclick = async () => {
        if (!confirm(`Remove Super Admin authorization for ${b.dataset.adel}?`)) return;
        try { await api(`/super-admin/admins/${encodeURIComponent(b.dataset.adel)}`, { method: 'DELETE' }); loadAdmins(); toast('Admin removed', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    } catch (err) { toast(err.message, 'error'); }
  }
  $('addAdminForm').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/super-admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          email: $('naEmail').value.trim(),
          note: $('naNote').value.trim(),
          requirePasswordReset: $('naReset').checked,
        }),
      });
      e.target.reset(); $('naReset').checked = true; loadAdmins(); toast('Super Admin authorized!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  // --- IMMUTABLE AUDIT LOGS ---
  async function loadLogs() {
    try {
      const p = new URLSearchParams();
      if ($('logSearch').value.trim()) p.set('q', $('logSearch').value.trim());
      if ($('logActionFilter').value !== 'all') p.set('action', $('logActionFilter').value);
      const res = await api(`/super-admin/audit-logs?${p}`);
      state.logs = res.items || [];
      const currAct = $('logActionFilter').value;
      $('logActionFilter').innerHTML = '<option value="all">All Actions</option>' + (res.actions || []).map(a => `<option value="${esc(a)}" ${a === currAct ? 'selected' : ''}>${esc(a)}</option>`).join('');
      $('logsTableBody').innerHTML = state.logs.map(l => `
        <tr>
          <td style="white-space:nowrap;font-size:0.78rem;">${esc(fmtDate(l.createdAt))}</td>
          <td>${esc(l.actorEmail)}</td>
          <td><span class="badge blue">${esc(l.action)}</span></td>
          <td>${esc(l.targetType)}</td>
          <td style="font-size:0.76rem;color:var(--text-muted);max-width:340px;word-break:break-word;">${esc(JSON.stringify(l.details))}</td>
        </tr>
      `).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">No logs recorded yet.</td></tr>';
    } catch (err) { toast(err.message, 'error'); }
  }
  $('refreshLogsBtn').onclick = loadLogs;
  $('logSearch').oninput = loadLogs;
  $('logActionFilter').onchange = loadLogs;

  // --- SECURITY ---
  $('secPassForm').onsubmit = async e => {
    e.preventDefault();
    const np = $('secNew').value;
    if (np !== $('secConf').value) return toast('Passwords do not match.', 'error');
    try {
      await api('/auth/password', { method: 'PUT', body: JSON.stringify({ currentPassword: $('secCurr').value, newPassword: np }) });
      e.target.reset();
      currentUser.requirePasswordReset = false;
      $('resetBanner').style.display = 'none';
      toast('Password updated & activation flag cleared!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };

  $('saExportBtn').onclick = async () => {
    try {
      const payload = await api('/backup/export');
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'biopulse-database-backup.json';
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      toast('Database backup downloaded!', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };
  $('saRestoreInput').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!confirm('Restore this JSON backup directly into Supabase? Existing rows in included sections will be replaced.')) return;
      await api('/backup/restore', { method: 'POST', body: JSON.stringify(parsed) });
      await loadAllCms();
      toast('Backup restored!', 'success');
    } catch (err) { toast(err.message, 'error'); }
    finally { e.target.value = ''; }
  });

  // Boot!
  bootAuth();
})();
