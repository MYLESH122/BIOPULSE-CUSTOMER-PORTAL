const { z } = require('zod');

function isSafeHttpUrl(val) {
  if (!val) return true;
  if (val.startsWith('/assets/') || val === '/admin' || val.startsWith('#')) return true;
  try {
    const u = new URL(val);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidDateString(val) {
  if (!val) return true;
  return !Number.isNaN(Date.parse(val));
}

const optionalUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .default('')
  .refine(isSafeHttpUrl, 'URL must start with http://, https://, /assets/, or #');

const uuidParamSchema = z.string().uuid('Invalid record ID.');

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  password: z.string().min(1, 'Password is required.').max(128),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(1, 'Full name cannot be empty.').max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  department: z.string().trim().max(120).nullable().optional(),
  introduction: z.string().trim().max(1000).nullable().optional(),
});

const navItemSchema = z.object({
  label: z.string().trim().min(1).max(60),
  url: z.string().trim().min(1).max(300).refine(isSafeHttpUrl, 'Invalid nav URL'),
});

const statItemSchema = z.object({
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(40),
});

const socialLinkSchema = z.object({
  label: z.string().trim().min(1).max(60),
  url: z.string().trim().min(1).max(400).refine(isSafeHttpUrl, 'Invalid social URL'),
});

const themeSettingsSchema = z.object({
  primary: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  teal: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  green: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const siteSettingsSchema = z.object({
  siteTitle: z.string().trim().min(1).max(160).optional(),
  heroEyebrow: z.string().trim().max(120).optional(),
  heroHeadline: z.string().trim().min(1).max(200).optional(),
  heroLead: z.string().trim().min(1).max(1200).optional(),
  heroQuote: z.string().trim().min(1).max(1000).optional(),
  heroQuoteAuthor: z.string().trim().min(1).max(200).optional(),
  heroCtaPrimaryLabel: z.string().trim().max(60).optional(),
  heroCtaPrimaryUrl: optionalUrl,
  heroCtaSecondaryLabel: z.string().trim().max(60).optional(),
  heroCtaSecondaryUrl: optionalUrl,
  heroBannerUrl: optionalUrl,
  heroBannerPath: z.string().trim().max(500).optional(),
  announcementText: z.string().trim().max(300).optional(),
  announcementUrl: optionalUrl,
  announcementActive: z.boolean().optional(),
  logoUrl: optionalUrl,
  logoPath: z.string().trim().max(500).optional(),
  faviconUrl: optionalUrl,
  faviconPath: z.string().trim().max(500).optional(),
  aboutSectionTitle: z.string().trim().max(240).optional(),
  aboutSectionSubtitle: z.string().trim().max(600).optional(),
  teamSectionSubtitle: z.string().trim().max(600).optional(),
  about1Title: z.string().trim().min(1).max(120).optional(),
  about1Desc: z.string().trim().min(1).max(1000).optional(),
  about2Title: z.string().trim().min(1).max(120).optional(),
  about2Desc: z.string().trim().min(1).max(1000).optional(),
  about3Title: z.string().trim().min(1).max(120).optional(),
  about3Desc: z.string().trim().min(1).max(1000).optional(),
  hubDesc: z.string().trim().min(1).max(1000).optional(),
  hubBadge: z.string().trim().min(1).max(100).optional(),
  visionText: z.string().trim().min(1).max(1500).optional(),
  missionText: z.string().trim().min(1).max(1500).optional(),
  email: z.string().trim().email('Please enter a valid official email.').max(254).optional(),
  instagramHandle: z.string().trim().min(1).max(80).optional(),
  instagramUrl: optionalUrl,
  location: z.string().trim().min(1).max(200).optional(),
  officialPortalLabel: z.string().trim().min(1).max(120).optional(),
  officialPortalUrl: optionalUrl,
  footerTagline: z.string().trim().max(240).optional(),
  footerCopyright: z.string().trim().max(200).optional(),
  footerDisclaimer: z.string().trim().max(400).optional(),
  navItems: z.array(navItemSchema).max(15).optional(),
  themeSettings: themeSettingsSchema.optional(),
  stats: z.array(statItemSchema).max(8).optional(),
  socialLinks: z.array(socialLinkSchema).max(12).optional(),
});

const teamMemberSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120),
  role: z.string().trim().min(1, 'Role title is required.').max(120),
  category: z.enum(['Founder', 'Co-founder', 'CEO', 'Research', 'Developers']),
  department: z.string().trim().max(120).optional().default(''),
  bio: z.string().trim().max(1000).optional().default(''),
  photo: optionalUrl,
  photoPath: z.string().trim().max(500).optional().default(''),
  portfolio: optionalUrl,
  displayOrder: z.number().int().min(0).max(10000).optional().default(0),
});

const innovationSchema = z.object({
  icon: z.string().trim().max(6).optional().default(''),
  title: z.string().trim().min(1, 'Project title is required.').max(160),
  category: z.string().trim().max(80).optional().default('Healthcare AI'),
  status: z.enum(['Concept R&D', 'In Progress', 'Prototype', 'Testing', 'Completed', 'Archived']).optional().default('Concept R&D'),
  description: z.string().trim().min(1, 'Description is required.').max(2000),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  banner: optionalUrl,
  bannerPath: z.string().trim().max(500).optional().default(''),
  pdfUrl: optionalUrl,
  pdfPath: z.string().trim().max(500).optional().default(''),
  pptUrl: optionalUrl,
  pptPath: z.string().trim().max(500).optional().default(''),
  displayOrder: z.number().int().min(0).max(10000).optional().default(0),
});

const achievementSchema = z.object({
  icon: z.string().trim().max(6).optional().default('★'),
  title: z.string().trim().min(1, 'Title is required.').max(160),
  category: z.enum(['', 'Achievement', 'Certification', 'Award', 'Hackathon']).optional().default(''),
  issuer: z.string().trim().max(160).optional().default(''),
  awardDate: z.string().trim().max(30).optional().default(''),
  description: z.string().trim().min(1, 'Description is required.').max(2000),
  image: optionalUrl,
  imagePath: z.string().trim().max(500).optional().default(''),
  displayOrder: z.number().int().min(0).max(10000).optional().default(0),
});

const quoteSchema = z.object({
  text: z.string().trim().min(1, 'Quote text is required.').max(1000),
  author: z.string().trim().min(1, 'Author is required.').max(120),
  theme: z.string().trim().max(120).optional().default('Science & Innovation'),
  displayOrder: z.number().int().min(0).max(10000).optional().default(0),
});

const eventSchema = z.object({
  title: z.string().trim().min(1, 'Event title is required.').max(180),
  description: z.string().trim().max(4000).optional().default(''),
  eventDate: z.string().trim().min(1, 'Event date is required.').refine(isValidDateString, 'Please enter a valid start date and time.'),
  endDate: z.string().trim().optional().default('').refine(isValidDateString, 'Please enter a valid end date and time.'),
  location: z.string().trim().max(240).optional().default(''),
  category: z.string().trim().max(80).optional().default('Workshop'),
  status: z.enum(['upcoming', 'ongoing', 'completed', 'cancelled']).optional().default('upcoming'),
  imageUrl: optionalUrl,
  imagePath: z.string().trim().max(500).optional().default(''),
  registrationUrl: optionalUrl,
  isPublished: z.boolean().optional().default(true),
});

const albumSchema = z.object({
  name: z.string().trim().min(1, 'Album name is required.').max(140),
  description: z.string().trim().max(1000).optional().default(''),
  category: z.string().trim().max(80).optional().default('General'),
  coverUrl: optionalUrl,
  coverPath: z.string().trim().max(500).optional().default(''),
  displayOrder: z.number().int().min(0).max(10000).optional().default(0),
  isPublished: z.boolean().optional().default(true),
});

const galleryItemSchema = z.object({
  albumId: z.string().uuid().nullable().optional().default(null),
  title: z.string().trim().min(1, 'Image title is required.').max(160),
  caption: z.string().trim().max(1000).optional().default(''),
  category: z.string().trim().max(80).optional().default('General'),
  imageUrl: z.string().trim().min(1, 'Image is required.').refine(isSafeHttpUrl, 'Invalid image URL'),
  imagePath: z.string().trim().max(500).optional().default(''),
  displayOrder: z.number().int().min(0).max(10000).optional().default(0),
  isPublished: z.boolean().optional().default(true),
});

const cmsDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Document title is required.').max(180),
  description: z.string().trim().max(2000).optional().default(''),
  category: z.string().trim().max(80).optional().default('General'),
  fileUrl: z.string().trim().max(1000).optional().default(''),
  filePath: z.string().trim().max(500).optional().default(''),
  bucketName: z.enum(['biopulse-public-files', 'biopulse-private-files', 'biopulse-media']).optional().default('biopulse-public-files'),
  originalName: z.string().trim().max(300).optional().default(''),
  mimeType: z.string().trim().max(150).optional().default(''),
  sizeBytes: z.number().int().min(0).optional().default(0),
  visibility: z.enum(['public', 'members', 'admin']).optional().default('public'),
});

const memberUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  department: z.string().trim().max(120).nullable().optional(),
  designation: z.string().trim().max(120).nullable().optional(),
  introduction: z.string().trim().max(1000).nullable().optional(),
  role: z.enum(['admin', 'member']).optional(),
  approvalStatus: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional(),
});

const adminPermissionCreateSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  note: z.string().trim().max(240).optional().default(''),
  requirePasswordReset: z.boolean().optional().default(true),
});

const adminPermissionToggleSchema = z.object({
  isActive: z.boolean().optional(),
  requirePasswordReset: z.boolean().optional(),
  note: z.string().trim().max(240).optional(),
});

const inquiryCreateSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  subject: z.string().trim().min(2, 'Subject is required.').max(200),
  message: z.string().trim().min(5, 'Message must be at least 5 characters.').max(5000),
});

const inquiryStatusSchema = z.object({
  status: z.enum(['new', 'read', 'replied', 'archived']),
});

function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = (result.error.issues || []).map(i => `${i.path.join('.') || 'field'}: ${i.message}`);
      return res.status(400).json({ error: details[0] || 'Invalid input.', details });
    }
    req.validated = result.data;
    next();
  };
}

function validateUuidParam(paramName = 'id') {
  return (req, res, next) => {
    const result = uuidParamSchema.safeParse(req.params[paramName]);
    if (!result.success) {
      return res.status(400).json({ error: `Invalid ${paramName} parameter.` });
    }
    next();
  };
}

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  changePasswordSchema,
  profileUpdateSchema,
  siteSettingsSchema,
  teamMemberSchema,
  innovationSchema,
  achievementSchema,
  quoteSchema,
  eventSchema,
  albumSchema,
  galleryItemSchema,
  cmsDocumentSchema,
  memberUpdateSchema,
  adminPermissionCreateSchema,
  adminPermissionToggleSchema,
  inquiryCreateSchema,
  inquiryStatusSchema,
  validateBody,
  validateUuidParam,
  isSafeHttpUrl,
};
