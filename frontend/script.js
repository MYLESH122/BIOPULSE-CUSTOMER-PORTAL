(() => {
  'use strict';

  // Read optional separate API host from <meta name="biopulse-api-base"> (useful for Netlify static hosting)
  const apiMeta = document.querySelector('meta[name="biopulse-api-base"]');
  const API_BASE = (apiMeta && apiMeta.content ? apiMeta.content.trim().replace(/\/+$/, '') : '') + '/api';

  // Application state hydrated strictly from the Express API / Supabase database
  let appState = {
    site: null,
    quotes: [],
    innovations: [],
    team: [],
    achievements: [],
    events: [],
    galleryAlbums: [],
    galleryItems: [],
    documents: [],
    inquiries: [],
  };

  let currentUser = null;
  let currentFilter = 'all';
  let qIdx = 0;

  // Pending uploaded file state (stored in Supabase Storage upon file selection or submit)
  let pendingMemberPhoto = { url: '', path: '' };
  let pendingInnovationBanner = { url: '', path: '' };
  let pendingMilestoneImage = { url: '', path: '' };

  // Utilities
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url, fallback = '') {
    const s = String(url ?? '').trim();
    if (!s) return fallback;
    if (s.startsWith('/assets/') || s === '/admin' || s.startsWith('#')) return s;
    if (/^(https?:\/\/|mailto:)/i.test(s)) return s;
    return fallback;
  }

  function initials(name) {
    const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'BP';
    return parts.slice(0, 2).map(n => n[0]).join('').toUpperCase();
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return String(iso);
    }
  }

  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  async function apiFetch(endpoint, options = {}) {
    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      credentials: 'include',
    });

    let data = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      const text = await res.text();
      data = text ? { message: text } : {};
    }

    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  async function uploadImageToStorage(file, folder) {
    if (!file) return null;
    const formData = new FormData();
    formData.append('folder', folder);
    formData.append('file', file);
    const data = await apiFetch('/uploads', { method: 'POST', body: formData });
    return { url: data.url, path: data.path };
  }

  // --- PUBLIC RENDERERS ---
  function renderSiteText() {
    const s = appState.site;
    if (!s) return;

    // Title & Favicon & Theme Colors
    if (s.siteTitle) document.title = s.siteTitle;
    if (s.faviconUrl) {
      const iconLink = document.querySelector('link[rel="icon"]');
      if (iconLink) iconLink.href = sanitizeUrl(s.faviconUrl, '/assets/biopulse-logo.jpg');
    }
    if (s.logoUrl) {
      const logoSrc = sanitizeUrl(s.logoUrl, '/assets/biopulse-logo.jpg');
      const hl = document.getElementById('headerLogoImg');
      const fl = document.getElementById('footerLogoImg');
      if (hl) hl.src = logoSrc;
      if (fl) fl.src = logoSrc;
    }
    if (s.themeSettings && typeof s.themeSettings === 'object') {
      const root = document.documentElement.style;
      if (s.themeSettings.primary) root.setProperty('--logo-blue', s.themeSettings.primary);
      if (s.themeSettings.teal) root.setProperty('--logo-teal', s.themeSettings.teal);
      if (s.themeSettings.green) root.setProperty('--logo-green', s.themeSettings.green);
    }

    // Live Announcement Banner
    const annBar = document.getElementById('announcementBar');
    if (annBar) {
      if (s.announcementActive && s.announcementText) {
        const safeAnnUrl = sanitizeUrl(s.announcementUrl, '');
        annBar.innerHTML = escapeHtml(s.announcementText) +
          (safeAnnUrl ? ` <a href="${escapeHtml(safeAnnUrl)}" target="_blank" rel="noopener noreferrer">Learn more →</a>` : '');
        annBar.style.display = 'block';
      } else {
        annBar.style.display = 'none';
      }
    }

    // Hero Logo / Banner & CTAs & Stats
    const hb = document.getElementById('heroBannerImg');
    if (hb && s.heroBannerUrl) hb.src = sanitizeUrl(s.heroBannerUrl, '/assets/hero-logo.jpg');
    const cta1 = document.getElementById('heroCtaPrimary');
    if (cta1) {
      cta1.textContent = s.heroCtaPrimaryLabel || 'Explore Innovations';
      cta1.href = sanitizeUrl(s.heroCtaPrimaryUrl, '#innovations') || '#innovations';
    }
    const cta2 = document.getElementById('heroCtaSecondary');
    if (cta2) {
      cta2.textContent = s.heroCtaSecondaryLabel || 'Partner With Us';
      cta2.href = sanitizeUrl(s.heroCtaSecondaryUrl, '#contact') || '#contact';
    }
    const statsRow = document.getElementById('publicStatsRow');
    if (statsRow) {
      const stList = Array.isArray(s.stats) ? s.stats : [];
      if (stList.length) {
        statsRow.innerHTML = stList.map(st =>
          `<div class="public-stat-pill"><strong>${escapeHtml(st.value)}</strong><span>${escapeHtml(st.label)}</span></div>`
        ).join('');
        statsRow.style.display = 'flex';
      } else {
        statsRow.style.display = 'none';
      }
    }

    document.getElementById('heroHeadline').textContent = s.heroHeadline;
    document.getElementById('heroLead').textContent = s.heroLead;
    document.getElementById('heroQuote').textContent = `“${String(s.heroQuote || '').replace(/^“|”$/g, '')}”`;
    document.getElementById('heroQuoteAuthor').textContent = s.heroQuoteAuthor || '— BioPulse Research Philosophy';

    const ast = document.getElementById('aboutSectionTitle');
    if (ast && s.aboutSectionTitle) ast.textContent = s.aboutSectionTitle;
    const ass = document.getElementById('aboutSectionSubtitle');
    if (ass && s.aboutSectionSubtitle) ass.textContent = s.aboutSectionSubtitle;
    const tss = document.getElementById('teamSectionSubtitle');
    if (tss && s.teamSectionSubtitle) tss.textContent = s.teamSectionSubtitle;

    document.getElementById('about1Title').textContent = s.about1Title;
    document.getElementById('about1Desc').textContent = s.about1Desc;
    document.getElementById('about2Title').textContent = s.about2Title;
    document.getElementById('about2Desc').textContent = s.about2Desc;
    document.getElementById('about3Title').textContent = s.about3Title;
    document.getElementById('about3Desc').textContent = s.about3Desc;
    document.getElementById('hubDesc').textContent = s.hubDesc;
    document.getElementById('hubBadge').textContent = s.hubBadge;

    document.getElementById('visionText').textContent = s.visionText;
    document.getElementById('missionText').textContent = s.missionText;

    const emailEl = document.getElementById('contactEmailLink');
    emailEl.textContent = s.email;
    emailEl.href = `mailto:${s.email}`;

    const instaEl = document.getElementById('contactInstaLink');
    instaEl.textContent = s.instagramHandle;
    instaEl.href = sanitizeUrl(s.instagramUrl, 'https://www.instagram.com/bio__pulse');

    document.getElementById('contactLocationText').textContent = s.location;
    document.getElementById('footerLocationText').textContent = s.location;
    const ft = document.getElementById('footerTagline');
    if (ft && s.footerTagline) ft.textContent = s.footerTagline;
    const fc = document.getElementById('footerCopyright');
    if (fc && s.footerCopyright) fc.textContent = s.footerCopyright;
    const fd = document.getElementById('footerDisclaimer');
    if (fd && s.footerDisclaimer) fd.textContent = s.footerDisclaimer;

    const portalItem = document.getElementById('officialPortalFooterItem');
    const portalLink = document.getElementById('officialPortalFooterLink');
    const safePortalUrl = sanitizeUrl(s.officialPortalUrl, '');
    if (safePortalUrl) {
      portalLink.href = safePortalUrl;
      portalLink.textContent = `${s.officialPortalLabel || 'BioPulse Official Portal'} ↗`;
      portalItem.style.display = 'block';
    } else {
      portalItem.style.display = 'none';
    }
  }

  function renderQuoteRotator() {
    const list = appState.quotes;
    const quoteEl = document.getElementById('valQuote');
    const authorEl = document.getElementById('valAuthor');
    const themeEl = document.getElementById('valTheme');
    const counterEl = document.getElementById('quoteCounter');
    if (!list.length) {
      themeEl.textContent = 'BioPulse';
      quoteEl.textContent = 'No quotes added yet. Add quotes from the Admin Portal.';
      authorEl.textContent = 'Admin Portal';
      counterEl.textContent = '0 / 0';
      return;
    }
    if (qIdx >= list.length) qIdx = 0;
    const item = list[qIdx];
    themeEl.textContent = item.theme || 'Science & Innovation';
    quoteEl.textContent = item.text;
    authorEl.textContent = item.author;
    counterEl.textContent = `${qIdx + 1} / ${list.length}`;
  }

  document.getElementById('prevQuote').onclick = () => {
    if (!appState.quotes.length) return;
    qIdx = (qIdx - 1 + appState.quotes.length) % appState.quotes.length;
    renderQuoteRotator();
  };
  document.getElementById('nextQuote').onclick = () => {
    if (!appState.quotes.length) return;
    qIdx = (qIdx + 1) % appState.quotes.length;
    renderQuoteRotator();
  };

  function renderInnovations() {
    const grid = document.getElementById('innovationsGrid');
    const q = (document.getElementById('innovationSearch').value || '').trim().toLowerCase();
    const list = appState.innovations.filter(item => {
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.tags || []).some(t => t.toLowerCase().includes(q))
      );
    });

    if (!list.length) {
      grid.innerHTML = `<div class="card empty-state"><p>${q ? 'No innovations match your search.' : 'No innovation concepts added yet.'}</p></div>`;
      return;
    }

    grid.innerHTML = list.map(item => {
      const tags = Array.isArray(item.tags) ? item.tags : [];
      const bannerUrl = sanitizeUrl(item.banner, '');
      const bannerHtml = bannerUrl
        ? `<img class="project-banner" src="${escapeHtml(bannerUrl)}" alt="${escapeHtml(item.title)} banner" loading="lazy" />`
        : '';
      const pdfUrl = sanitizeUrl(item.pdfUrl, '');
      const pptUrl = sanitizeUrl(item.pptUrl, '');
      const filesHtml = (pdfUrl || pptUrl)
        ? `<div class="proj-doc-links">${pdfUrl ? `<a href="${escapeHtml(pdfUrl)}" target="_blank" rel="noopener noreferrer">PDF Report ↗</a>` : ''}${pptUrl ? `<a href="${escapeHtml(pptUrl)}" target="_blank" rel="noopener noreferrer">Presentation (PPT) ↗</a>` : ''}</div>`
        : '';
      return `
        <div class="card">
          ${bannerHtml}
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div class="card-icon">${escapeHtml(item.icon || initials(item.title))}</div>
            ${item.status ? `<span class="tag teal">${escapeHtml(item.status)}</span>` : ''}
          </div>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.description)}</p>
          <div class="tag-row">
            ${tags.map((t, idx) => `<span class="tag ${idx === 0 ? 'teal' : ''}">${escapeHtml(t)}</span>`).join('')}
          </div>
          ${filesHtml}
        </div>
      `;
    }).join('');
  }

  function renderTeam() {
    const grid = document.getElementById('teamGrid');
    const q = (document.getElementById('teamSearch').value || '').trim().toLowerCase();
    const team = appState.team.filter(m => {
      const matchCat = currentFilter === 'all' || m.category === currentFilter;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.bio || '').toLowerCase().includes(q)
      );
    });

    if (!team.length) {
      grid.innerHTML = `<div class="card empty-state"><p>${q ? 'No team members match your search.' : 'No members in this category yet.'}</p></div>`;
      return;
    }

    grid.innerHTML = team.map(m => {
      const photoUrl = sanitizeUrl(m.photo, '');
      const avatarContent = photoUrl
        ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(m.name)}" loading="lazy" />`
        : escapeHtml(initials(m.name));
      const safePortfolio = sanitizeUrl(m.portfolio, '');
      const portfolioHtml = safePortfolio
        ? `<a class="portfolio-link" href="${escapeHtml(safePortfolio)}" target="_blank" rel="noopener noreferrer">Portfolio ↗</a>`
        : '';
      return `
        <div class="card team-card">
          <div class="avatar">${avatarContent}</div>
          <span class="role-badge">${escapeHtml(m.role)}</span>
          <h3>${escapeHtml(m.name)}</h3>
          <p style="margin-top:8px; margin-bottom:${portfolioHtml ? '16px' : '0'};">${escapeHtml(m.bio || 'BioPulse team member contributing to Healthcare & AI innovation.')}</p>
          ${portfolioHtml}
        </div>
      `;
    }).join('');
  }

  function renderAchievements() {
    const grid = document.getElementById('achievementsGrid');
    const q = (document.getElementById('achievementSearch').value || '').trim().toLowerCase();
    const list = appState.achievements.filter(a => {
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        (a.category || '').toLowerCase().includes(q)
      );
    });

    if (!list.length) {
      grid.innerHTML = `<div class="card empty-state"><p>${q ? 'No achievements match your search.' : 'No achievements or certifications added yet.'}</p></div>`;
      return;
    }

    grid.innerHTML = list.map(a => {
      const imgUrl = sanitizeUrl(a.image, '');
      const imgHtml = imgUrl
        ? `<img class="project-banner" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(a.title)}" loading="lazy" />`
        : '';
      const badgeHtml = a.category
        ? `<div class="tag-row"><span class="tag teal">${escapeHtml(a.category)}</span></div>`
        : '';
      return `
        <div class="card">
          ${imgHtml}
          <div class="card-icon">${escapeHtml(a.icon || '★')}</div>
          <h3>${escapeHtml(a.title)}</h3>
          <p>${escapeHtml(a.description)}</p>
          ${badgeHtml}
        </div>
      `;
    }).join('');
  }

  function renderEvents() {
    const sec = document.getElementById('events');
    const grid = document.getElementById('eventsGrid');
    if (!sec || !grid) return;
    if (!appState.events.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    grid.innerHTML = appState.events.map(ev => {
      const imgUrl = sanitizeUrl(ev.imageUrl, '');
      const regUrl = sanitizeUrl(ev.registrationUrl, '');
      return `
        <div class="card">
          ${imgUrl ? `<img class="project-banner" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(ev.title)}" loading="lazy" />` : ''}
          <div class="tag-row" style="margin-bottom:8px;">
            <span class="tag teal">${escapeHtml(ev.category || 'Event')}</span>
            <span class="tag">${escapeHtml(ev.status || 'upcoming')}</span>
          </div>
          <h3>${escapeHtml(ev.title)}</h3>
          <p style="font-size:0.84rem;color:var(--logo-blue);font-weight:600;margin-top:4px;">${escapeHtml(formatDate(ev.eventDate))}${ev.location ? ' • ' + escapeHtml(ev.location) : ''}</p>
          <p style="margin-top:8px;">${escapeHtml(ev.description || '')}</p>
          ${regUrl ? `<div class="proj-doc-links"><a href="${escapeHtml(regUrl)}" target="_blank" rel="noopener noreferrer">Register ↗</a></div>` : ''}
        </div>
      `;
    }).join('');
  }

  function renderGallery() {
    const sec = document.getElementById('gallery');
    const grid = document.getElementById('publicGalleryGrid');
    if (!sec || !grid) return;
    if (!appState.galleryItems.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    grid.innerHTML = appState.galleryItems.map(g => `
      <div class="gallery-pub-card">
        <img src="${escapeHtml(sanitizeUrl(g.imageUrl, ''))}" alt="${escapeHtml(g.title)}" loading="lazy" />
        <div>
          <h3>${escapeHtml(g.title)}</h3>
          ${g.caption ? `<p>${escapeHtml(g.caption)}</p>` : ''}
        </div>
      </div>
    `).join('');
  }

  function renderPublicDocs() {
    const sec = document.getElementById('documents');
    const grid = document.getElementById('publicDocsGrid');
    if (!sec || !grid) return;
    if (!appState.documents.length) { sec.style.display = 'none'; return; }
    sec.style.display = 'block';
    grid.innerHTML = appState.documents.map(d => {
      const dlUrl = sanitizeUrl(d.fileUrl, '');
      return `
        <div class="card">
          <div class="card-icon">PDF</div>
          <h3>${escapeHtml(d.title)}</h3>
          <p>${escapeHtml(d.description || d.originalName || '')}</p>
          <div class="proj-doc-links">
            ${dlUrl ? `<a href="${escapeHtml(dlUrl)}" target="_blank" rel="noopener noreferrer">Download ↗</a>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAllPublic() {
    renderSiteText();
    renderQuoteRotator();
    renderInnovations();
    renderTeam();
    renderAchievements();
    renderEvents();
    renderGallery();
    renderPublicDocs();
  }

  // Public search & filter bindings
  document.getElementById('innovationSearch').addEventListener('input', renderInnovations);
  document.getElementById('teamSearch').addEventListener('input', renderTeam);
  document.getElementById('achievementSearch').addEventListener('input', renderAchievements);

  document.querySelectorAll('#teamFilters .filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#teamFilters .filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderTeam();
    });
  });

  // Load initial content from Express API (Supabase PostgreSQL)
  async function loadBootstrapData() {
    const statusEl = document.getElementById('footerDbStatus');
    try {
      const data = await apiFetch('/site/bootstrap');
      appState.site = data.site;
      appState.team = data.team || [];
      appState.innovations = data.innovations || [];
      appState.achievements = data.achievements || [];
      appState.quotes = data.quotes || [];
      appState.events = data.events || [];
      appState.galleryAlbums = data.galleryAlbums || [];
      appState.galleryItems = data.galleryItems || [];
      appState.documents = data.documents || [];
      renderAllPublic();
      statusEl.innerHTML = '<span class="db-status-dot"></span>Connected to Supabase DB';
    } catch (err) {
      console.error('Failed to load site data:', err);
      statusEl.innerHTML = '<span class="db-status-dot error"></span>Database Offline';
      document.getElementById('heroLead').textContent = 'Unable to connect to the server. Please check backend & Supabase configuration.';
      document.getElementById('innovationsGrid').innerHTML = `<div class="card empty-state"><p>${escapeHtml(err.message)}</p></div>`;
      document.getElementById('teamGrid').innerHTML = `<div class="card empty-state"><p>${escapeHtml(err.message)}</p></div>`;
      document.getElementById('achievementsGrid').innerHTML = `<div class="card empty-state"><p>${escapeHtml(err.message)}</p></div>`;
      showToast('Failed to load database content.');
    }
  }

  // Mobile Menu
  const siteHeader = document.querySelector('header');
  const menuBtn = document.getElementById('menuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  function setMobileMenuOpen(open) {
    mobileMenu.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  menuBtn.onclick = () => setMobileMenuOpen(!mobileMenu.classList.contains('open'));
  mobileMenu.querySelectorAll('a').forEach(a => a.onclick = () => setMobileMenuOpen(false));
  document.addEventListener('click', e => {
    if (mobileMenu.classList.contains('open') && siteHeader && !siteHeader.contains(e.target)) {
      setMobileMenuOpen(false);
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 960) setMobileMenuOpen(false);
  });

  // --- CONTACT FORM (Saves directly to Supabase contact_inquiries) ---
  function getInquiryText() {
    const name = document.getElementById('cName').value.trim();
    const email = document.getElementById('cEmail').value.trim();
    const subject = document.getElementById('cSubject').value.trim();
    const message = document.getElementById('cMessage').value.trim();
    return { name, email, subject, message, body: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}` };
  }

  document.getElementById('contactForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = document.getElementById('contactSubmitBtn');
    const okEl = document.getElementById('contactSuccess');
    const errEl = document.getElementById('contactError');
    okEl.style.display = 'none';
    errEl.style.display = 'none';

    const { name, email, subject, message } = getInquiryText();
    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
      const res = await apiFetch('/inquiries', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      okEl.textContent = res.message || 'Your message has been saved! The BioPulse team will reply soon.';
      okEl.style.display = 'block';
      e.target.reset();
      showToast('Message sent successfully!');
      if (currentUser) loadInquiries();
    } catch (err) {
      errEl.textContent = err.message || 'Could not send message. Please try again.';
      errEl.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send Message';
    }
  });

  document.getElementById('openMailtoBtn').addEventListener('click', () => {
    const { subject, body } = getInquiryText();
    const targetEmail = (appState.site && appState.site.email) || 'biopulse23112026@gmail.com';
    window.location.href = `mailto:${targetEmail}?subject=${encodeURIComponent('[BioPulse Inquiry] ' + (subject || 'Hello'))}&body=${encodeURIComponent(body)}`;
  });

  document.getElementById('copyInquiryBtn').addEventListener('click', async () => {
    const { name, email, subject, message, body } = getInquiryText();
    if (!name && !email && !subject && !message) {
      showToast('Please fill in the form first.');
      return;
    }
    const targetEmail = (appState.site && appState.site.email) || 'biopulse23112026@gmail.com';
    try {
      await navigator.clipboard.writeText(`To: ${targetEmail}\nSubject: ${subject}\n\n${body}`);
      showToast('Inquiry copied to clipboard!');
    } catch {
      showToast('Could not copy automatically. Please copy manually.');
    }
  });

  // --- AUTH MODAL & SESSION ---
  const adminModal = document.getElementById('adminModal');
  const loginView = document.getElementById('adminLoginView');
  const memberView = document.getElementById('memberDashboardView');
  const dashView = document.getElementById('adminDashboardView');
  const loginError = document.getElementById('loginError');
  const loginSuccess = document.getElementById('loginSuccess');
  const adminSub = document.getElementById('adminSub');
  const adminTitle = document.getElementById('adminTitle');
  const headerBtn = document.getElementById('openAccountHeader');
  const footerBtn = document.getElementById('openAdminFooter');

  function updatePortalButtons() {
    if (!currentUser) {
      headerBtn.textContent = 'Sign In';
      footerBtn.textContent = 'Admin Portal Login';
    } else if (currentUser.isSuperAdmin) {
      headerBtn.textContent = 'Admin Panel';
      footerBtn.textContent = `Admin Dashboard (${currentUser.email})`;
    } else {
      headerBtn.textContent = 'My Account';
      footerBtn.textContent = `My Account (${currentUser.email})`;
    }
  }

  function closeAdminModal() {
    adminModal.classList.remove('open');
    adminModal.setAttribute('aria-hidden', 'true');
  }

  function syncPortalView() {
    loginError.style.display = 'none';
    loginSuccess.style.display = 'none';
    updatePortalButtons();

    if (!currentUser) {
      adminTitle.textContent = 'BioPulse Portal';
      adminSub.textContent = 'Sign in or create an account with Supabase Authentication.';
      loginView.style.display = 'block';
      memberView.style.display = 'none';
      dashView.style.display = 'none';
    } else if (currentUser.isSuperAdmin) {
      adminTitle.textContent = 'BioPulse Admin Portal';
      adminSub.textContent = `Signed in as ${currentUser.email} (Super Admin)`;
      loginView.style.display = 'none';
      memberView.style.display = 'none';
      dashView.style.display = 'block';
      populateAdminForms();
      loadInquiries();
    } else {
      adminTitle.textContent = 'BioPulse Member Portal';
      adminSub.textContent = `Signed in as ${currentUser.email} (${currentUser.role} • ${currentUser.approvalStatus})`;
      loginView.style.display = 'none';
      memberView.style.display = 'block';
      dashView.style.display = 'none';
      populateMemberProfile();
      loadInquiries();
    }
  }

  function openPortalModal() {
    syncPortalView();
    adminModal.classList.add('open');
    adminModal.setAttribute('aria-hidden', 'false');
  }

  headerBtn.onclick = openPortalModal;
  footerBtn.onclick = openPortalModal;
  document.getElementById('openAccountMobile').onclick = e => {
    e.preventDefault();
    setMobileMenuOpen(false);
    openPortalModal();
  };
  document.getElementById('closeAdmin').onclick = closeAdminModal;
  adminModal.addEventListener('click', e => {
    if (e.target === adminModal) closeAdminModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      setMobileMenuOpen(false);
      closeAdminModal();
    }
  });

  // Switch between Sign In / Register
  const authTabLogin = document.getElementById('authTabLogin');
  const authTabRegister = document.getElementById('authTabRegister');
  const loginFormEl = document.getElementById('loginForm');
  const registerFormEl = document.getElementById('registerForm');

  authTabLogin.onclick = () => {
    authTabLogin.classList.add('active');
    authTabRegister.classList.remove('active');
    loginFormEl.style.display = 'block';
    registerFormEl.style.display = 'none';
    loginError.style.display = 'none';
    loginSuccess.style.display = 'none';
  };
  authTabRegister.onclick = () => {
    authTabRegister.classList.add('active');
    authTabLogin.classList.remove('active');
    registerFormEl.style.display = 'block';
    loginFormEl.style.display = 'none';
    loginError.style.display = 'none';
    loginSuccess.style.display = 'none';
  };

  loginFormEl.addEventListener('submit', async e => {
    e.preventDefault();
    loginError.style.display = 'none';
    loginSuccess.style.display = 'none';
    const btn = document.getElementById('loginSubmitBtn');
    const email = document.getElementById('adminEmail').value.trim();
    const password = document.getElementById('adminPass').value;

    btn.disabled = true;
    btn.textContent = 'Signing in...';
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      currentUser = res.user;
      e.target.reset();
      syncPortalView();
      showToast(currentUser.isSuperAdmin ? 'Welcome to BioPulse Admin Dashboard' : 'Signed in successfully');
    } catch (err) {
      loginError.textContent = err.message || 'Invalid email or password.';
      loginError.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });

  registerFormEl.addEventListener('submit', async e => {
    e.preventDefault();
    loginError.style.display = 'none';
    loginSuccess.style.display = 'none';
    const btn = document.getElementById('registerSubmitBtn');
    const fullName = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPass').value;

    btn.disabled = true;
    btn.textContent = 'Creating account...';
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password }),
      });
      e.target.reset();
      if (res.needsEmailVerification) {
        loginSuccess.textContent = res.message;
        loginSuccess.style.display = 'block';
        authTabLogin.click();
        loginSuccess.style.display = 'block';
      } else {
        currentUser = res.user;
        syncPortalView();
        showToast('Account created and signed in!');
      }
    } catch (err) {
      loginError.textContent = err.message || 'Registration failed.';
      loginError.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });

  async function handleLogout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch { }
    currentUser = null;
    appState.inquiries = [];
    syncPortalView();
    showToast('Logged out successfully');
  }
  document.getElementById('logoutBtn').onclick = handleLogout;
  document.getElementById('memberLogoutBtn').onclick = handleLogout;

  async function restoreSession() {
    try {
      const data = await apiFetch('/auth/me');
      currentUser = data.user;
    } catch {
      currentUser = null;
    }
    updatePortalButtons();
  }

  // --- MEMBER PROFILE & PASSWORD ---
  function populateMemberProfile() {
    if (!currentUser) return;
    document.getElementById('memberRoleBadge').textContent = `${currentUser.designation || 'Member'} • ${currentUser.approvalStatus}`;
    document.getElementById('mpName').value = currentUser.fullName || '';
    document.getElementById('mpPhone').value = currentUser.phone || '';
    document.getElementById('mpDepartment').value = currentUser.department || '';
    document.getElementById('mpIntro').value = currentUser.introduction || '';
  }

  document.getElementById('memberProfileForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const res = await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: document.getElementById('mpName').value.trim(),
          phone: document.getElementById('mpPhone').value.trim() || null,
          department: document.getElementById('mpDepartment').value.trim() || null,
          introduction: document.getElementById('mpIntro').value.trim() || null,
        }),
      });
      currentUser = res.user;
      populateMemberProfile();
      showToast('Profile saved!');
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById('memberChangePasswordForm').addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = document.getElementById('memberPassError');
    errEl.style.display = 'none';
    const currentPassword = document.getElementById('mCurrPass').value;
    const newPassword = document.getElementById('mNewPass').value;
    const confirmPass = document.getElementById('mConfirmPass').value;

    if (newPassword !== confirmPass) {
      errEl.textContent = 'New password and confirmation do not match.';
      errEl.style.display = 'block';
      return;
    }
    try {
      await apiFetch('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      e.target.reset();
      showToast('Password updated!');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = 'block';
    }
  });

  // --- ADMIN TABS ---
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
      if (tab.dataset.tab === 'inquiries') loadInquiries();
    });
  });

  // --- ADMIN PROFILE ---
  function populateAdminProfile() {
    if (!currentUser) return;
    document.getElementById('adminProfileMeta').textContent =
      `Email: ${currentUser.email} • Role: ${currentUser.role} (${currentUser.approvalStatus})${currentUser.memberCode ? ' • ID: ' + currentUser.memberCode : ''}`;
    document.getElementById('apName').value = currentUser.fullName || '';
    document.getElementById('apPhone').value = currentUser.phone || '';
    document.getElementById('apDepartment').value = currentUser.department || '';
    document.getElementById('apIntro').value = currentUser.introduction || '';
  }

  document.getElementById('adminProfileForm').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const res = await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: document.getElementById('apName').value.trim(),
          phone: document.getElementById('apPhone').value.trim() || null,
          department: document.getElementById('apDepartment').value.trim() || null,
          introduction: document.getElementById('apIntro').value.trim() || null,
        }),
      });
      currentUser = res.user;
      populateAdminProfile();
      showToast('Admin profile updated!');
    } catch (err) {
      showToast(err.message);
    }
  });

  // --- ADMIN PASSWORD CHANGE ---
  document.getElementById('changePasswordForm').addEventListener('submit', async e => {
    e.preventDefault();
    const errEl = document.getElementById('passChangeError');
    errEl.style.display = 'none';
    const currentPassword = document.getElementById('currPass').value;
    const newPassword = document.getElementById('newPass').value;
    const conf = document.getElementById('confirmPass').value;

    if (newPassword.length < 8) {
      errEl.textContent = 'New password must be at least 8 characters.';
      errEl.style.display = 'block';
      return;
    }
    if (newPassword !== conf) {
      errEl.textContent = 'New password and confirmation do not match.';
      errEl.style.display = 'block';
      return;
    }
    try {
      await apiFetch('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      e.target.reset();
      showToast('Password updated securely in Supabase Auth');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.style.display = 'block';
    }
  });

  // --- ADMIN TEAM CRUD ---
  const mPhotoInput = document.getElementById('mPhoto');
  const mPhotoPreviewWrap = document.getElementById('mPhotoPreviewWrap');
  const mPhotoPreview = document.getElementById('mPhotoPreview');

  function updateMemberPhotoPreview(url, path = '') {
    pendingMemberPhoto = { url: url || '', path: path || '' };
    if (pendingMemberPhoto.url) {
      mPhotoPreview.src = pendingMemberPhoto.url;
      mPhotoPreviewWrap.style.display = 'flex';
    } else {
      mPhotoPreview.src = '';
      mPhotoPreviewWrap.style.display = 'none';
    }
  }

  mPhotoInput.addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      showToast('Uploading photo to Supabase Storage...');
      const uploaded = await uploadImageToStorage(file, 'team');
      updateMemberPhotoPreview(uploaded.url, uploaded.path);
      showToast('Member photo uploaded!');
    } catch (err) {
      mPhotoInput.value = '';
      showToast(err.message || 'Image upload failed');
    }
  });

  document.getElementById('removeMemberPhotoBtn').onclick = () => {
    mPhotoInput.value = '';
    updateMemberPhotoPreview('', '');
  };

  function resetTeamForm() {
    document.getElementById('teamForm').reset();
    document.getElementById('editMemberId').value = '';
    document.getElementById('teamFormTitle').textContent = 'Add Team Member';
    document.getElementById('teamSubmitBtn').textContent = 'Add Member';
    document.getElementById('cancelMemberEditBtn').style.display = 'none';
    updateMemberPhotoPreview('', '');
  }
  document.getElementById('cancelMemberEditBtn').onclick = resetTeamForm;

  document.getElementById('teamForm').addEventListener('submit', async e => {
    e.preventDefault();
    const id = document.getElementById('editMemberId').value;
    const payload = {
      name: document.getElementById('mName').value.trim(),
      role: document.getElementById('mRole').value.trim(),
      category: document.getElementById('mCategory').value,
      portfolio: document.getElementById('mPortfolio').value.trim(),
      bio: document.getElementById('mBio').value.trim(),
      photo: pendingMemberPhoto.url,
      photoPath: pendingMemberPhoto.path,
    };

    try {
      if (id) {
        const res = await apiFetch(`/team/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        appState.team = appState.team.map(m => (m.id === id ? res.item : m));
        showToast('Team member updated');
      } else {
        const res = await apiFetch('/team', { method: 'POST', body: JSON.stringify(payload) });
        appState.team.push(res.item);
        showToast('Team member added');
      }
      resetTeamForm();
      renderTeam();
      renderAdminTeam();
    } catch (err) {
      showToast(err.message);
    }
  });

  function renderAdminTeam() {
    const q = (document.getElementById('adminTeamSearch').value || '').trim().toLowerCase();
    const list = document.getElementById('adminTeamList');
    const items = appState.team.filter(m =>
      !q || m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)
    );

    if (!items.length) {
      list.innerHTML = '<p style="font-size:0.85rem; color:var(--text-muted);">No matching team members found.</p>';
      return;
    }

    list.innerHTML = items.map(m => `
      <div class="admin-item">
        <div class="admin-item-info">
          <div class="admin-thumb">${m.photo ? `<img src="${escapeHtml(sanitizeUrl(m.photo))}" alt="" />` : escapeHtml(initials(m.name))}</div>
          <div>
            <strong>${escapeHtml(m.name)}</strong>
            <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(m.role)} (${escapeHtml(m.category)})${m.portfolio ? ' • Portfolio Linked' : ''}</div>
          </div>
        </div>
        <div class="admin-item-actions">
          <button class="btn-sm" type="button" data-edit-member="${escapeHtml(m.id)}">Edit</button>
          <button class="btn-sm danger" type="button" data-del-member="${escapeHtml(m.id)}">Delete</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-edit-member]').forEach(btn => {
      btn.onclick = () => {
        const m = appState.team.find(x => x.id === btn.dataset.editMember);
        if (!m) return;
        document.getElementById('editMemberId').value = m.id;
        document.getElementById('mName').value = m.name;
        document.getElementById('mRole').value = m.role;
        document.getElementById('mCategory').value = m.category;
        document.getElementById('mPortfolio').value = m.portfolio || '';
        document.getElementById('mBio').value = m.bio || '';
        updateMemberPhotoPreview(m.photo || '', m.photoPath || '');
        document.getElementById('teamFormTitle').textContent = `Edit: ${m.name}`;
        document.getElementById('teamSubmitBtn').textContent = 'Save Changes';
        document.getElementById('cancelMemberEditBtn').style.display = 'inline-flex';
        document.getElementById('teamForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });

    list.querySelectorAll('[data-del-member]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Delete this team member permanently?')) return;
        try {
          await apiFetch(`/team/${btn.dataset.delMember}`, { method: 'DELETE' });
          appState.team = appState.team.filter(m => m.id !== btn.dataset.delMember);
          renderTeam();
          renderAdminTeam();
          showToast('Team member removed');
        } catch (err) {
          showToast(err.message);
        }
      };
    });
  }
  document.getElementById('adminTeamSearch').addEventListener('input', renderAdminTeam);

  // --- ADMIN INNOVATIONS CRUD ---
  const iBannerInput = document.getElementById('iBanner');
  const iBannerPreviewWrap = document.getElementById('iBannerPreviewWrap');
  const iBannerPreview = document.getElementById('iBannerPreview');

  function updateInnovationBannerPreview(url, path = '') {
    pendingInnovationBanner = { url: url || '', path: path || '' };
    if (pendingInnovationBanner.url) {
      iBannerPreview.src = pendingInnovationBanner.url;
      iBannerPreviewWrap.style.display = 'flex';
    } else {
      iBannerPreview.src = '';
      iBannerPreviewWrap.style.display = 'none';
    }
  }

  iBannerInput.addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      showToast('Uploading banner to Supabase Storage...');
      const uploaded = await uploadImageToStorage(file, 'innovations');
      updateInnovationBannerPreview(uploaded.url, uploaded.path);
      showToast('Project banner uploaded!');
    } catch (err) {
      iBannerInput.value = '';
      showToast(err.message || 'Image upload failed');
    }
  });

  document.getElementById('removeInnovationBannerBtn').onclick = () => {
    iBannerInput.value = '';
    updateInnovationBannerPreview('', '');
  };

  function resetInnovationForm() {
    document.getElementById('innovationForm').reset();
    document.getElementById('editInnovationId').value = '';
    document.getElementById('innovationFormTitle').textContent = 'Add Innovation / Concept';
    document.getElementById('innovationSubmitBtn').textContent = 'Add Innovation';
    document.getElementById('cancelInnovationEditBtn').style.display = 'none';
    updateInnovationBannerPreview('', '');
  }
  document.getElementById('cancelInnovationEditBtn').onclick = resetInnovationForm;

  document.getElementById('innovationForm').addEventListener('submit', async e => {
    e.preventDefault();
    const id = document.getElementById('editInnovationId').value;
    const title = document.getElementById('iTitle').value.trim();
    const payload = {
      title,
      icon: document.getElementById('iIcon').value.trim() || initials(title),
      description: document.getElementById('iDesc').value.trim(),
      tags: document.getElementById('iTags').value.split(',').map(t => t.trim()).filter(Boolean),
      banner: pendingInnovationBanner.url,
      bannerPath: pendingInnovationBanner.path,
    };

    try {
      if (id) {
        const res = await apiFetch(`/innovations/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        appState.innovations = appState.innovations.map(x => (x.id === id ? res.item : x));
        showToast('Innovation updated');
      } else {
        const res = await apiFetch('/innovations', { method: 'POST', body: JSON.stringify(payload) });
        appState.innovations.push(res.item);
        showToast('Innovation added');
      }
      resetInnovationForm();
      renderInnovations();
      renderAdminInnovations();
    } catch (err) {
      showToast(err.message);
    }
  });

  function renderAdminInnovations() {
    const q = (document.getElementById('adminInnovationSearch').value || '').trim().toLowerCase();
    const list = document.getElementById('adminInnovationList');
    const items = appState.innovations.filter(i =>
      !q || i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q) || (i.tags || []).some(t => t.toLowerCase().includes(q))
    );

    if (!items.length) {
      list.innerHTML = '<p style="font-size:0.85rem; color:var(--text-muted);">No matching innovations found.</p>';
      return;
    }

    list.innerHTML = items.map(item => `
      <div class="admin-item">
        <div class="admin-item-info">
          <div class="admin-thumb">${item.banner ? `<img src="${escapeHtml(sanitizeUrl(item.banner))}" alt="" />` : escapeHtml(item.icon || initials(item.title))}</div>
          <div>
            <strong>${escapeHtml(item.title)}</strong>
            <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml((item.tags || []).join(' • '))}</div>
          </div>
        </div>
        <div class="admin-item-actions">
          <button class="btn-sm" type="button" data-edit-innov="${escapeHtml(item.id)}">Edit</button>
          <button class="btn-sm danger" type="button" data-del-innov="${escapeHtml(item.id)}">Delete</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-edit-innov]').forEach(btn => {
      btn.onclick = () => {
        const item = appState.innovations.find(x => x.id === btn.dataset.editInnov);
        if (!item) return;
        document.getElementById('editInnovationId').value = item.id;
        document.getElementById('iTitle').value = item.title;
        document.getElementById('iIcon').value = item.icon || '';
        document.getElementById('iDesc').value = item.description;
        document.getElementById('iTags').value = (item.tags || []).join(', ');
        updateInnovationBannerPreview(item.banner || '', item.bannerPath || '');
        document.getElementById('innovationFormTitle').textContent = `Edit: ${item.title}`;
        document.getElementById('innovationSubmitBtn').textContent = 'Save Changes';
        document.getElementById('cancelInnovationEditBtn').style.display = 'inline-flex';
        document.getElementById('innovationForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });

    list.querySelectorAll('[data-del-innov]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Delete this innovation permanently?')) return;
        try {
          await apiFetch(`/innovations/${btn.dataset.delInnov}`, { method: 'DELETE' });
          appState.innovations = appState.innovations.filter(x => x.id !== btn.dataset.delInnov);
          renderInnovations();
          renderAdminInnovations();
          showToast('Innovation removed');
        } catch (err) {
          showToast(err.message);
        }
      };
    });
  }
  document.getElementById('adminInnovationSearch').addEventListener('input', renderAdminInnovations);

  // --- ADMIN ACHIEVEMENTS CRUD ---
  const aImageInput = document.getElementById('aImage');
  const aImagePreviewWrap = document.getElementById('aImagePreviewWrap');
  const aImagePreview = document.getElementById('aImagePreview');

  function updateMilestoneImagePreview(url, path = '') {
    pendingMilestoneImage = { url: url || '', path: path || '' };
    if (pendingMilestoneImage.url) {
      aImagePreview.src = pendingMilestoneImage.url;
      aImagePreviewWrap.style.display = 'flex';
    } else {
      aImagePreview.src = '';
      aImagePreviewWrap.style.display = 'none';
    }
  }

  aImageInput.addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      showToast('Uploading photo to Supabase Storage...');
      const uploaded = await uploadImageToStorage(file, 'achievements');
      updateMilestoneImagePreview(uploaded.url, uploaded.path);
      showToast('Certificate / award photo uploaded!');
    } catch (err) {
      aImageInput.value = '';
      showToast(err.message || 'Image upload failed');
    }
  });

  document.getElementById('removeMilestoneImageBtn').onclick = () => {
    aImageInput.value = '';
    updateMilestoneImagePreview('', '');
  };

  function resetMilestoneForm() {
    document.getElementById('milestoneForm').reset();
    document.getElementById('editMilestoneId').value = '';
    document.getElementById('milestoneFormTitle').textContent = 'Add Achievement / Certification';
    document.getElementById('milestoneSubmitBtn').textContent = 'Add Achievement';
    document.getElementById('cancelMilestoneEditBtn').style.display = 'none';
    updateMilestoneImagePreview('', '');
  }
  document.getElementById('cancelMilestoneEditBtn').onclick = resetMilestoneForm;

  document.getElementById('milestoneForm').addEventListener('submit', async e => {
    e.preventDefault();
    const id = document.getElementById('editMilestoneId').value;
    const payload = {
      title: document.getElementById('aTitle').value.trim(),
      category: document.getElementById('aCategory').value,
      icon: document.getElementById('aIcon').value.trim() || '★',
      description: document.getElementById('aDesc').value.trim(),
      image: pendingMilestoneImage.url,
      imagePath: pendingMilestoneImage.path,
    };

    try {
      if (id) {
        const res = await apiFetch(`/achievements/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        appState.achievements = appState.achievements.map(a => (a.id === id ? res.item : a));
        showToast('Achievement updated');
      } else {
        const res = await apiFetch('/achievements', { method: 'POST', body: JSON.stringify(payload) });
        appState.achievements.push(res.item);
        showToast('Achievement added');
      }
      resetMilestoneForm();
      renderAchievements();
      renderAdminMilestones();
    } catch (err) {
      showToast(err.message);
    }
  });

  function renderAdminMilestones() {
    const q = (document.getElementById('adminMilestoneSearch').value || '').trim().toLowerCase();
    const list = document.getElementById('adminMilestoneList');
    const items = appState.achievements.filter(a =>
      !q || a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q) || (a.category || '').toLowerCase().includes(q)
    );

    if (!items.length) {
      list.innerHTML = '<p style="font-size:0.85rem; color:var(--text-muted);">No matching achievements found.</p>';
      return;
    }

    list.innerHTML = items.map(a => `
      <div class="admin-item">
        <div class="admin-item-info">
          <div class="admin-thumb">${a.image ? `<img src="${escapeHtml(sanitizeUrl(a.image))}" alt="" />` : escapeHtml(a.icon || '★')}</div>
          <div>
            <strong>${escapeHtml(a.title)}</strong>${a.category ? ` <span style="font-size:0.75rem; color:var(--logo-teal);">(${escapeHtml(a.category)})</span>` : ''}
            <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(a.description)}</div>
          </div>
        </div>
        <div class="admin-item-actions">
          <button class="btn-sm" type="button" data-edit-milestone="${escapeHtml(a.id)}">Edit</button>
          <button class="btn-sm danger" type="button" data-del-milestone="${escapeHtml(a.id)}">Delete</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-edit-milestone]').forEach(btn => {
      btn.onclick = () => {
        const a = appState.achievements.find(x => x.id === btn.dataset.editMilestone);
        if (!a) return;
        document.getElementById('editMilestoneId').value = a.id;
        document.getElementById('aTitle').value = a.title;
        document.getElementById('aCategory').value = a.category || '';
        document.getElementById('aIcon').value = a.icon || '★';
        document.getElementById('aDesc').value = a.description;
        updateMilestoneImagePreview(a.image || '', a.imagePath || '');
        document.getElementById('milestoneFormTitle').textContent = `Edit: ${a.title}`;
        document.getElementById('milestoneSubmitBtn').textContent = 'Save Changes';
        document.getElementById('cancelMilestoneEditBtn').style.display = 'inline-flex';
        document.getElementById('milestoneForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });

    list.querySelectorAll('[data-del-milestone]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Delete this achievement permanently?')) return;
        try {
          await apiFetch(`/achievements/${btn.dataset.delMilestone}`, { method: 'DELETE' });
          appState.achievements = appState.achievements.filter(a => a.id !== btn.dataset.delMilestone);
          renderAchievements();
          renderAdminMilestones();
          showToast('Achievement removed');
        } catch (err) {
          showToast(err.message);
        }
      };
    });
  }
  document.getElementById('adminMilestoneSearch').addEventListener('input', renderAdminMilestones);

  // --- ADMIN QUOTES CRUD ---
  document.getElementById('heroQuoteForm').addEventListener('submit', async e => {
    e.preventDefault();
    const heroQuote = document.getElementById('editHeroQuote').value.trim();
    const heroQuoteAuthor = document.getElementById('editHeroQuoteAuthor').value.trim() || '— BioPulse Research Philosophy';
    if (!heroQuote) return;
    try {
      const res = await apiFetch('/site', {
        method: 'PUT',
        body: JSON.stringify({ heroQuote, heroQuoteAuthor }),
      });
      appState.site = res.site;
      renderSiteText();
      showToast('Hero quote updated');
    } catch (err) {
      showToast(err.message);
    }
  });

  function resetRotatorForm() {
    document.getElementById('rotatorQuoteForm').reset();
    document.getElementById('editRotatorId').value = '';
    document.getElementById('rotatorFormTitle').textContent = 'Add Quote to Vision & Mission Rotator';
    document.getElementById('rotatorSubmitBtn').textContent = 'Add Quote';
    document.getElementById('cancelRotatorEditBtn').style.display = 'none';
  }
  document.getElementById('cancelRotatorEditBtn').onclick = resetRotatorForm;

  document.getElementById('rotatorQuoteForm').addEventListener('submit', async e => {
    e.preventDefault();
    const id = document.getElementById('editRotatorId').value;
    const payload = {
      text: document.getElementById('qText').value.trim(),
      author: document.getElementById('qAuthor').value.trim(),
      theme: document.getElementById('qTheme').value.trim() || 'Science & Innovation',
    };
    try {
      if (id) {
        const res = await apiFetch(`/quotes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        appState.quotes = appState.quotes.map(q => (q.id === id ? res.item : q));
        showToast('Quote updated');
      } else {
        const res = await apiFetch('/quotes', { method: 'POST', body: JSON.stringify(payload) });
        appState.quotes.push(res.item);
        qIdx = appState.quotes.length - 1;
        showToast('Quote added');
      }
      resetRotatorForm();
      renderQuoteRotator();
      renderAdminQuotes();
    } catch (err) {
      showToast(err.message);
    }
  });

  function renderAdminQuotes() {
    const list = document.getElementById('adminQuoteList');
    if (!appState.quotes.length) {
      list.innerHTML = '<p style="font-size:0.85rem; color:var(--text-muted);">No quotes added yet.</p>';
      return;
    }
    list.innerHTML = appState.quotes.map(q => `
      <div class="admin-item">
        <div style="min-width:0; flex:1;">
          <strong>${escapeHtml(q.author)}</strong> <span style="font-size:0.75rem; color:var(--teal-bright);">(${escapeHtml(q.theme || 'Quote')})</span>
          <div style="font-size:0.82rem; color:var(--text-muted); margin-top:2px;">“${escapeHtml(q.text)}”</div>
        </div>
        <div class="admin-item-actions">
          <button class="btn-sm" type="button" data-edit-quote="${escapeHtml(q.id)}">Edit</button>
          <button class="btn-sm danger" type="button" data-del-quote="${escapeHtml(q.id)}">Delete</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-edit-quote]').forEach(btn => {
      btn.onclick = () => {
        const q = appState.quotes.find(x => x.id === btn.dataset.editQuote);
        if (!q) return;
        document.getElementById('editRotatorId').value = q.id;
        document.getElementById('qText').value = q.text;
        document.getElementById('qAuthor').value = q.author;
        document.getElementById('qTheme').value = q.theme || '';
        document.getElementById('rotatorFormTitle').textContent = `Edit Quote (${q.author})`;
        document.getElementById('rotatorSubmitBtn').textContent = 'Save Quote';
        document.getElementById('cancelRotatorEditBtn').style.display = 'inline-flex';
      };
    });

    list.querySelectorAll('[data-del-quote]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Delete this quote permanently?')) return;
        try {
          await apiFetch(`/quotes/${btn.dataset.delQuote}`, { method: 'DELETE' });
          appState.quotes = appState.quotes.filter(q => q.id !== btn.dataset.delQuote);
          renderQuoteRotator();
          renderAdminQuotes();
          showToast('Quote removed');
        } catch (err) {
          showToast(err.message);
        }
      };
    });
  }

  // --- INQUIRIES (Admin sees all; Member sees own) ---
  async function loadInquiries() {
    if (!currentUser) return;
    try {
      const status = currentUser.isSuperAdmin ? document.getElementById('inquiryStatusFilter').value : 'all';
      const q = currentUser.isSuperAdmin ? document.getElementById('inquirySearch').value.trim() : '';
      const params = new URLSearchParams();
      if (status && status !== 'all') params.set('status', status);
      if (q) params.set('q', q);
      const data = await apiFetch(`/inquiries?${params.toString()}`);
      appState.inquiries = data.items || [];
      if (currentUser.isSuperAdmin) {
        renderAdminInquiries();
      } else {
        renderMemberInquiries();
      }
    } catch (err) {
      console.warn('Could not load inquiries:', err);
    }
  }

  function renderMemberInquiries() {
    const list = document.getElementById('myInquiriesList');
    if (!appState.inquiries.length) {
      list.innerHTML = '<p style="font-size:0.85rem; color:var(--text-muted);">No inquiries submitted from this account yet.</p>';
      return;
    }
    list.innerHTML = appState.inquiries.map(i => `
      <div class="admin-item">
        <div class="inquiry-card">
          <div class="inquiry-top">
            <div>
              <strong>${escapeHtml(i.subject)}</strong>
              <div class="inquiry-meta">${escapeHtml(formatDate(i.createdAt))}</div>
            </div>
            <span class="status-pill ${escapeHtml(i.status)}">${escapeHtml(i.status)}</span>
          </div>
          <div class="inquiry-body">${escapeHtml(i.message)}</div>
        </div>
      </div>
    `).join('');
  }

  function renderAdminInquiries() {
    const list = document.getElementById('adminInquiryList');
    if (!appState.inquiries.length) {
      list.innerHTML = '<p style="font-size:0.85rem; color:var(--text-muted);">No inquiries found.</p>';
      return;
    }
    list.innerHTML = appState.inquiries.map(i => `
      <div class="admin-item">
        <div class="inquiry-card">
          <div class="inquiry-top">
            <div>
              <strong>${escapeHtml(i.subject)}</strong>
              <span class="status-pill ${escapeHtml(i.status)}" style="margin-left:8px;">${escapeHtml(i.status)}</span>
              <div class="inquiry-meta">From: <strong>${escapeHtml(i.name)}</strong> (${escapeHtml(i.email)}) • ${escapeHtml(formatDate(i.createdAt))}</div>
            </div>
            <div class="inquiry-controls">
              <select data-inquiry-status="${escapeHtml(i.id)}" aria-label="Inquiry status">
                ${['new', 'read', 'replied', 'archived'].map(st => `<option value="${st}" ${i.status === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
              <a class="btn-sm" href="mailto:${escapeHtml(i.email)}?subject=${encodeURIComponent('Re: ' + i.subject)}" style="text-decoration:none;">Reply</a>
              <button class="btn-sm danger" type="button" data-del-inquiry="${escapeHtml(i.id)}">Delete</button>
            </div>
          </div>
          <div class="inquiry-body">${escapeHtml(i.message)}</div>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-inquiry-status]').forEach(sel => {
      sel.onchange = async () => {
        try {
          const res = await apiFetch(`/inquiries/${sel.dataset.inquiryStatus}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value }),
          });
          appState.inquiries = appState.inquiries.map(i => (i.id === res.item.id ? res.item : i));
          renderAdminInquiries();
          showToast('Inquiry status updated');
        } catch (err) {
          showToast(err.message);
        }
      };
    });

    list.querySelectorAll('[data-del-inquiry]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Delete this inquiry permanently?')) return;
        try {
          await apiFetch(`/inquiries/${btn.dataset.delInquiry}`, { method: 'DELETE' });
          appState.inquiries = appState.inquiries.filter(i => i.id !== btn.dataset.delInquiry);
          renderAdminInquiries();
          showToast('Inquiry deleted');
        } catch (err) {
          showToast(err.message);
        }
      };
    });
  }

  document.getElementById('inquiryStatusFilter').addEventListener('change', loadInquiries);
  let inqTimer = null;
  document.getElementById('inquirySearch').addEventListener('input', () => {
    clearTimeout(inqTimer);
    inqTimer = setTimeout(loadInquiries, 250);
  });

  // --- ADMIN SITE TEXT & CONTACT ---
  document.getElementById('siteTextForm').addEventListener('submit', async e => {
    e.preventDefault();
    const payload = {
      heroHeadline: document.getElementById('sHeroHeadline').value.trim(),
      heroLead: document.getElementById('sHeroLead').value.trim(),
      visionText: document.getElementById('sVision').value.trim(),
      missionText: document.getElementById('sMission').value.trim(),
      about1Title: document.getElementById('sAbout1Title').value.trim(),
      about1Desc: document.getElementById('sAbout1Desc').value.trim(),
      about2Title: document.getElementById('sAbout2Title').value.trim(),
      about2Desc: document.getElementById('sAbout2Desc').value.trim(),
      about3Title: document.getElementById('sAbout3Title').value.trim(),
      about3Desc: document.getElementById('sAbout3Desc').value.trim(),
      hubDesc: document.getElementById('sHubDesc').value.trim(),
      hubBadge: document.getElementById('sHubBadge').value.trim(),
      email: document.getElementById('sEmail').value.trim(),
      location: document.getElementById('sLocation').value.trim(),
      instagramHandle: document.getElementById('sInstaHandle').value.trim(),
      instagramUrl: document.getElementById('sInstaUrl').value.trim(),
      officialPortalLabel: document.getElementById('sPortalLabel').value.trim() || 'BioPulse Official Portal',
      officialPortalUrl: document.getElementById('sPortalUrl').value.trim(),
    };
    try {
      const res = await apiFetch('/site', { method: 'PUT', body: JSON.stringify(payload) });
      appState.site = res.site;
      renderSiteText();
      showToast('Site text & contact details saved to Supabase!');
    } catch (err) {
      showToast(err.message);
    }
  });

  function populateAdminForms() {
    const s = appState.site || {};
    document.getElementById('editHeroQuote').value = s.heroQuote || '';
    document.getElementById('editHeroQuoteAuthor').value = s.heroQuoteAuthor || '';
    document.getElementById('sHeroHeadline').value = s.heroHeadline || '';
    document.getElementById('sHeroLead').value = s.heroLead || '';
    document.getElementById('sVision').value = s.visionText || '';
    document.getElementById('sMission').value = s.missionText || '';
    document.getElementById('sAbout1Title').value = s.about1Title || '';
    document.getElementById('sAbout1Desc').value = s.about1Desc || '';
    document.getElementById('sAbout2Title').value = s.about2Title || '';
    document.getElementById('sAbout2Desc').value = s.about2Desc || '';
    document.getElementById('sAbout3Title').value = s.about3Title || '';
    document.getElementById('sAbout3Desc').value = s.about3Desc || '';
    document.getElementById('sHubDesc').value = s.hubDesc || '';
    document.getElementById('sHubBadge').value = s.hubBadge || '';
    document.getElementById('sEmail').value = s.email || '';
    document.getElementById('sLocation').value = s.location || '';
    document.getElementById('sInstaHandle').value = s.instagramHandle || '';
    document.getElementById('sInstaUrl').value = s.instagramUrl || '';
    document.getElementById('sPortalLabel').value = s.officialPortalLabel || 'BioPulse Official Portal';
    document.getElementById('sPortalUrl').value = s.officialPortalUrl || '';

    renderAdminTeam();
    renderAdminInnovations();
    renderAdminQuotes();
    renderAdminMilestones();
    populateAdminProfile();
  }

  // --- BACKUP EXPORT & RESTORE (Live Supabase DB) ---
  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.getElementById('exportJsonBtn').onclick = async () => {
    try {
      const payload = await apiFetch('/backup/export');
      triggerDownload('biopulse-database-backup.json', JSON.stringify(payload, null, 2), 'application/json');
      showToast('Live database JSON backup downloaded');
    } catch (err) {
      showToast(err.message);
    }
  };

  let pendingRestorePayload = null;
  const importInput = document.getElementById('importJsonInput');
  const importErrEl = document.getElementById('importJsonError');
  const importPreviewBox = document.getElementById('importPreviewBox');
  const importPreviewList = document.getElementById('importPreviewList');

  function clearRestorePreview() {
    pendingRestorePayload = null;
    importInput.value = '';
    importPreviewBox.style.display = 'none';
    importPreviewList.innerHTML = '';
  }

  importInput.addEventListener('change', e => {
    importErrEl.style.display = 'none';
    importPreviewBox.style.display = 'none';
    pendingRestorePayload = null;
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Backup must be a JSON object.');
        }
        const hasAny = parsed.site || Array.isArray(parsed.team) || Array.isArray(parsed.innovations) || Array.isArray(parsed.quotes) || Array.isArray(parsed.achievements);
        if (!hasAny) throw new Error('JSON does not contain valid BioPulse sections.');
        pendingRestorePayload = parsed;
        importPreviewList.innerHTML = `
          <li>• File: <strong>${escapeHtml(file.name)}</strong></li>
          <li>• Team Members: <strong>${Array.isArray(parsed.team) ? parsed.team.length : 'Unchanged'}</strong></li>
          <li>• Innovations: <strong>${Array.isArray(parsed.innovations) ? parsed.innovations.length : 'Unchanged'}</strong></li>
          <li>• Quotes: <strong>${Array.isArray(parsed.quotes) ? parsed.quotes.length : 'Unchanged'}</strong></li>
          <li>• Achievements: <strong>${Array.isArray(parsed.achievements) ? parsed.achievements.length : 'Unchanged'}</strong></li>
          <li>• Site Text: <strong>${parsed.site ? 'Will overwrite' : 'Unchanged'}</strong></li>
        `;
        importPreviewBox.style.display = 'block';
      } catch (err) {
        importErrEl.textContent = err.message || 'Invalid JSON file.';
        importErrEl.style.display = 'block';
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('confirmRestoreBtn').onclick = async () => {
    if (!pendingRestorePayload) return;
    if (!confirm('Restore this backup directly into the live Supabase database? Existing rows in included sections will be replaced.')) return;
    try {
      await apiFetch('/backup/restore', { method: 'POST', body: JSON.stringify(pendingRestorePayload) });
      clearRestorePreview();
      await loadBootstrapData();
      populateAdminForms();
      showToast('Backup restored to Supabase!');
    } catch (err) {
      showToast(err.message);
    }
  };

  document.getElementById('cancelRestoreBtn').onclick = () => {
    clearRestorePreview();
    importErrEl.style.display = 'none';
    showToast('Restore cancelled');
  };

  // Boot app
  loadBootstrapData();
  restoreSession();
})();
