# BioPulse — Full-Stack Web Application

Your existing BioPulse HTML website has been converted into a complete, production-ready full-stack web application while preserving the original design, layout, colors, sections, and responsive behavior. Your original file (`index (3).html`) is kept untouched in the project root as a backup.

## Technology Stack

- **Frontend:** Existing HTML, CSS, JavaScript (`frontend/`)
- **Backend:** Node.js + Express.js REST API (`backend/`)
- **Database:** Supabase PostgreSQL with Row Level Security (RLS)
- **Authentication:** Supabase Authentication (httpOnly session cookies + role-based access control)
- **File Storage:** Supabase Storage (`biopulse-media` public image bucket)
- **Hosting-Ready:** Vercel (`vercel.json`) and Netlify (`netlify.toml`)

## Project Structure

```
/
  index (3).html           # Original untouched HTML backup
  frontend/
    index.html             # Connected frontend markup
    style.css              # Original CSS + minimal search/auth/inquiry helpers
    script.js              # REST API integration (no localStorage CMS, no hardcoded password)
    assets/                # Extracted logos and member photo
  backend/
    server.js              # Express server (serves both /api/* and frontend/)
    config/
      env.js               # Environment variable loader
      supabase.js          # Supabase public + per-request JWT clients
    middleware/
      auth.js              # JWT verification, cookie refresh, requireAuth, requireAdmin
      validate.js          # Zod input validation & URL sanitization
      upload.js            # Multer image validation (5MB, JPEG/PNG/WEBP/GIF)
      errorHandler.js      # Centralized error & 404 handlers
    controllers/           # Business logic for auth, site, team, innovations, achievements, quotes, inquiries, uploads, backup
    routes/                # Express REST API routes
  supabase/
    schema.sql             # Database tables, indexes, triggers, storage bucket
    policies.sql           # RLS policies & explicit Data API grants
    seed.sql               # Initial BioPulse content extracted from index (3).html
  .env                     # Local Supabase credentials (never commit to Git!)
  .env.example             # Safe template for deployment
  .gitignore
  package.json
  vercel.json
  netlify.toml
```

## Connected Supabase Project

- **Project:** `ouyosxbjraddorukbamk` (`shankarmbj3072007@gmail.com's Project`)
- **URL:** `https://ouyosxbjraddorukbamk.supabase.co`
- **Reused Tables:** `public.profiles` and helper `public.is_admin()` (existing portal tables were not modified)
- **New Tables Added:**
  - `public.site_settings` (single-row hero, about, vision, mission, contact, footer portal link)
  - `public.team_members`
  - `public.innovations`
  - `public.achievements`
  - `public.quotes`
  - `public.contact_inquiries`
- **Storage Bucket Added:** `biopulse-media` (public read, admin-only upload/update/delete, max 5MB images)

## How to Run Locally (Beginner Steps)

1. Open a terminal in this project folder.
2. Install packages (only needed once):
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
   (For auto-reload during edits, run `npm run dev`.)
4. Open your browser at:
   **http://localhost:3000**

## How to Sign In as Admin

The old hardcoded browser password (`BioPulse@2026`) has been removed for security.

- Click **Sign In** (top navigation) or **Admin Portal Login** (footer).
- Sign in with your Supabase Auth **email and password** for an account whose `public.profiles` row has:
  - `role = 'admin'`
  - `approval_status = 'approved'`
- Currently approved admin in your Supabase project:
  - `shankarmbj3072007@gmail.com`
- If you don't remember that account's password, open Supabase Dashboard → **Authentication → Users**, click the user, and send a password recovery email or update the password there.
- New users who click **Create Account** are created as `role = 'member'`, `approval_status = 'pending'`. They can edit their own profile and view their own submitted inquiries, but **cannot** edit public website content or read other visitors' messages.

## REST API Endpoints

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/health` | Public | Server & Supabase connectivity check |
| POST | `/api/auth/register` | Public | Register a new user via Supabase Auth |
| POST | `/api/auth/login` | Public | Sign in and set httpOnly session cookies |
| POST | `/api/auth/logout` | Any | Sign out and clear session cookies |
| GET | `/api/auth/me` | Authenticated | Get logged-in user + profile + role |
| PUT | `/api/auth/profile` | Authenticated | Update own profile fields |
| PUT | `/api/auth/password` | Authenticated | Verify current password and change password |
| GET | `/api/site/bootstrap` | Public | Load site settings, team, innovations, achievements, quotes |
| PUT | `/api/site` | Admin | Update site text, hero quote, and contact info |
| GET | `/api/team` | Public | List/filter/search team members (`?category=&q=`) |
| POST/PUT/DELETE | `/api/team`, `/api/team/:id` | Admin | Create, update, delete team member |
| GET | `/api/innovations` | Public | List/search innovations (`?q=&tag=`) |
| POST/PUT/DELETE | `/api/innovations`, `/api/innovations/:id` | Admin | Create, update, delete innovation |
| GET | `/api/achievements` | Public | List/filter/search achievements (`?category=&q=`) |
| POST/PUT/DELETE | `/api/achievements`, `/api/achievements/:id` | Admin | Create, update, delete achievement |
| GET | `/api/quotes` | Public | List/search quotes (`?q=`) |
| POST/PUT/DELETE | `/api/quotes`, `/api/quotes/:id` | Admin | Create, update, delete quote |
| POST | `/api/inquiries` | Public | Submit contact form inquiry to database |
| GET | `/api/inquiries` | Authenticated | Admin sees all (`?status=&q=`); Member sees own |
| PATCH | `/api/inquiries/:id/status` | Admin | Update inquiry status (`new`, `read`, `replied`, `archived`) |
| DELETE | `/api/inquiries/:id` | Admin | Delete an inquiry |
| POST/DELETE | `/api/uploads` | Admin | Upload/remove image in Supabase Storage (`biopulse-media`) |
| GET/POST | `/api/backup/export`, `/api/backup/restore` | Admin | Export or restore JSON backup directly from Supabase |

## Security Notes

- **No `SERVICE_ROLE_KEY` is used or exposed** anywhere in the backend or frontend. Every authenticated request forwards the user's Supabase JWT so **PostgreSQL RLS** enforces admin permissions inside the database itself.
- Optional hardening recommended in Supabase Dashboard → Authentication:
  1. Enable **Leaked Password Protection** (HaveIBeenPwned check).
  2. Reduce **Email OTP expiry** to under 1 hour (3600 seconds).
  3. On pre-existing functions (`handle_new_user`, `is_admin`, `is_approved_member`, `prevent_profile_escalation`), review Supabase Security Advisors as noted in the final summary.

## Deploying to Vercel or Netlify

### Vercel (Full-stack in one deploy)
1. Push this project to GitHub (`.env` is gitignored).
2. Import the repo into Vercel.
3. Add Environment Variables in Vercel Project Settings:
   - `NODE_ENV=production`
   - `CORS_ORIGIN=https://your-vercel-domain.vercel.app`
   - `SUPABASE_URL=https://ouyosxbjraddorukbamk.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY=<your publishable key>`
   - `SUPABASE_STORAGE_BUCKET=biopulse-media`
4. Deploy! `vercel.json` routes `/api/*` to Express and everything else to `frontend/`.

### Netlify (Static Frontend + Hosted Backend)
1. Deploy `backend/` to a Node host (Render / Railway / Vercel).
2. Update `netlify.toml` redirect target (`https://YOUR_BACKEND_HOST/api/:splat`) and/or `<meta name="biopulse-api-base">` in `frontend/index.html`.
3. Set `CORS_ORIGIN` on the backend to your Netlify site URL.
4. Deploy `frontend/` to Netlify.
