const { env } = require('../config/env');

function mapSiteRow(row) {
  if (!row) return null;
  return {
    siteTitle: row.site_title || 'BioPulse — Healthcare & AI',
    heroEyebrow: row.hero_eyebrow || 'BioPulse • Healthcare & AI',
    heroHeadline: row.hero_headline,
    heroLead: row.hero_lead,
    heroQuote: row.hero_quote,
    heroQuoteAuthor: row.hero_quote_author,
    heroCtaPrimaryLabel: row.hero_cta_primary_label || 'Explore Innovations',
    heroCtaPrimaryUrl: row.hero_cta_primary_url || '#innovations',
    heroCtaSecondaryLabel: row.hero_cta_secondary_label || 'Partner With Us',
    heroCtaSecondaryUrl: row.hero_cta_secondary_url || '#contact',
    heroBannerUrl: row.hero_banner_url || '',
    heroBannerPath: row.hero_banner_path || '',
    announcementText: row.announcement_text || '',
    announcementUrl: row.announcement_url || '',
    announcementActive: Boolean(row.announcement_active),
    logoUrl: row.logo_url || '/assets/biopulse-logo.jpg',
    logoPath: row.logo_path || '',
    faviconUrl: row.favicon_url || '/assets/biopulse-logo.jpg',
    faviconPath: row.favicon_path || '',
    aboutSectionTitle: row.about_section_title || 'Advancing Precision Healthcare Through Research & Engineering',
    aboutSectionSubtitle: row.about_section_subtitle || '',
    teamSectionSubtitle: row.team_section_subtitle || '',
    about1Title: row.about1_title,
    about1Desc: row.about1_desc,
    about2Title: row.about2_title,
    about2Desc: row.about2_desc,
    about3Title: row.about3_title,
    about3Desc: row.about3_desc,
    hubDesc: row.hub_desc,
    hubBadge: row.hub_badge,
    visionText: row.vision_text,
    missionText: row.mission_text,
    email: row.email,
    instagramHandle: row.instagram_handle,
    instagramUrl: row.instagram_url,
    location: row.location,
    officialPortalLabel: row.official_portal_label,
    officialPortalUrl: row.official_portal_url,
    footerTagline: row.footer_tagline || 'Engineering a Healthier Tomorrow.',
    footerCopyright: row.footer_copyright || '© BioPulse. All rights reserved.',
    footerDisclaimer: row.footer_disclaimer || '',
    navItems: Array.isArray(row.nav_items) ? row.nav_items : [],
    themeSettings: row.theme_settings && typeof row.theme_settings === 'object' ? row.theme_settings : {},
    stats: Array.isArray(row.stats) ? row.stats : [],
    socialLinks: Array.isArray(row.social_links) ? row.social_links : [],
    updatedAt: row.updated_at,
  };
}

function mapSiteInput(input) {
  const map = {
    siteTitle: 'site_title',
    heroEyebrow: 'hero_eyebrow',
    heroHeadline: 'hero_headline',
    heroLead: 'hero_lead',
    heroQuote: 'hero_quote',
    heroQuoteAuthor: 'hero_quote_author',
    heroCtaPrimaryLabel: 'hero_cta_primary_label',
    heroCtaPrimaryUrl: 'hero_cta_primary_url',
    heroCtaSecondaryLabel: 'hero_cta_secondary_label',
    heroCtaSecondaryUrl: 'hero_cta_secondary_url',
    heroBannerUrl: 'hero_banner_url',
    heroBannerPath: 'hero_banner_path',
    announcementText: 'announcement_text',
    announcementUrl: 'announcement_url',
    announcementActive: 'announcement_active',
    logoUrl: 'logo_url',
    logoPath: 'logo_path',
    faviconUrl: 'favicon_url',
    faviconPath: 'favicon_path',
    aboutSectionTitle: 'about_section_title',
    aboutSectionSubtitle: 'about_section_subtitle',
    teamSectionSubtitle: 'team_section_subtitle',
    about1Title: 'about1_title',
    about1Desc: 'about1_desc',
    about2Title: 'about2_title',
    about2Desc: 'about2_desc',
    about3Title: 'about3_title',
    about3Desc: 'about3_desc',
    hubDesc: 'hub_desc',
    hubBadge: 'hub_badge',
    visionText: 'vision_text',
    missionText: 'mission_text',
    email: 'email',
    instagramHandle: 'instagram_handle',
    instagramUrl: 'instagram_url',
    location: 'location',
    officialPortalLabel: 'official_portal_label',
    officialPortalUrl: 'official_portal_url',
    footerTagline: 'footer_tagline',
    footerCopyright: 'footer_copyright',
    footerDisclaimer: 'footer_disclaimer',
    navItems: 'nav_items',
    themeSettings: 'theme_settings',
    stats: 'stats',
    socialLinks: 'social_links',
  };
  const payload = {};
  for (const [k, col] of Object.entries(map)) {
    if (input[k] !== undefined) payload[col] = input[k];
  }
  return payload;
}

function mapTeamRow(row) {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    category: row.category,
    department: row.department || '',
    bio: row.bio || '',
    photo: row.photo_url || '',
    photoPath: row.photo_path || '',
    portfolio: row.portfolio_url || '',
    displayOrder: row.display_order || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInnovationRow(row) {
  return {
    id: row.id,
    icon: row.icon || '',
    title: row.title,
    category: row.category || 'Healthcare AI',
    status: row.status || 'Concept R&D',
    description: row.description,
    tags: Array.isArray(row.tags) ? row.tags : [],
    banner: row.banner_url || '',
    bannerPath: row.banner_path || '',
    pdfUrl: row.pdf_url || '',
    pdfPath: row.pdf_path || '',
    pptUrl: row.ppt_url || '',
    pptPath: row.ppt_path || '',
    displayOrder: row.display_order || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAchievementRow(row) {
  return {
    id: row.id,
    icon: row.icon || '★',
    title: row.title,
    category: row.category || '',
    issuer: row.issuer || '',
    awardDate: row.award_date || '',
    description: row.description,
    image: row.image_url || '',
    imagePath: row.image_path || '',
    displayOrder: row.display_order || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapQuoteRow(row) {
  return {
    id: row.id,
    text: row.text,
    author: row.author,
    theme: row.theme || 'Science & Innovation',
    displayOrder: row.display_order || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInquiryRow(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    status: row.status,
    submittedBy: row.submitted_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEventRow(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    eventDate: row.event_date,
    endDate: row.end_date || '',
    location: row.location || '',
    category: row.category || 'Workshop',
    status: row.status || 'upcoming',
    imageUrl: row.image_url || '',
    imagePath: row.image_path || '',
    registrationUrl: row.registration_url || '',
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAlbumRow(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    category: row.category || 'General',
    coverUrl: row.cover_url || '',
    coverPath: row.cover_path || '',
    displayOrder: row.display_order || 0,
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapGalleryItemRow(row) {
  return {
    id: row.id,
    albumId: row.album_id || null,
    title: row.title,
    caption: row.caption || '',
    category: row.category || 'General',
    imageUrl: row.image_url,
    imagePath: row.image_path || '',
    displayOrder: row.display_order || 0,
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCmsDocumentRow(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    category: row.category || 'General',
    fileUrl: row.file_url || '',
    filePath: row.file_path || '',
    bucketName: row.bucket_name || 'biopulse-public-files',
    originalName: row.original_name || '',
    mimeType: row.mime_type || '',
    sizeBytes: Number(row.size_bytes || 0),
    visibility: row.visibility || 'public',
    downloads: Number(row.downloads || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMemberRow(row) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name || '',
    phone: row.phone || '',
    department: row.department || '',
    designation: row.designation || 'Team Member',
    introduction: row.introduction || '',
    role: row.role || 'member',
    approvalStatus: row.approval_status || 'pending',
    memberCode: row.member_code || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAuditLogRow(row) {
  return {
    id: row.id,
    actorId: row.actor_id,
    actorEmail: row.actor_email,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id || '',
    details: row.details || {},
    ipAddress: row.ip_address || '',
    createdAt: row.created_at,
  };
}

function mapAdminPermissionRow(row) {
  return {
    email: row.email,
    role: row.role,
    isActive: Boolean(row.is_active),
    requirePasswordReset: Boolean(row.require_password_reset),
    note: row.note || '',
    addedBy: row.added_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function removeStorageFile(userClient, objectPath, bucket = env.storageBucket) {
  if (!objectPath || !userClient) return;
  try {
    await userClient.storage.from(bucket).remove([objectPath]);
  } catch (err) {
    console.warn('[Storage cleanup warning]', err.message || err);
  }
}

module.exports = {
  mapSiteRow,
  mapSiteInput,
  mapTeamRow,
  mapInnovationRow,
  mapAchievementRow,
  mapQuoteRow,
  mapInquiryRow,
  mapEventRow,
  mapAlbumRow,
  mapGalleryItemRow,
  mapCmsDocumentRow,
  mapMemberRow,
  mapAuditLogRow,
  mapAdminPermissionRow,
  removeStorageFile,
};
