-- BioPulse Website CMS Schema (additive to existing Supabase project ouyosxbjraddorukbamk)
-- Reuses existing public.profiles table and public.is_admin() helper function.
-- Safe to re-run (uses IF NOT EXISTS).

-- Helper trigger function for updated_at timestamps (SECURITY INVOKER)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Site Settings (single row id = 1)
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  hero_headline text not null default 'Engineering a Healthier Tomorrow.',
  hero_lead text not null default '',
  hero_quote text not null default '',
  hero_quote_author text not null default '— BioPulse Research Philosophy',
  about1_title text not null default 'Our Background',
  about1_desc text not null default '',
  about2_title text not null default 'What We Do',
  about2_desc text not null default '',
  about3_title text not null default 'Core Objectives',
  about3_desc text not null default '',
  hub_desc text not null default '',
  hub_badge text not null default 'Tamil Nadu, India',
  vision_text text not null default '',
  mission_text text not null default '',
  email text not null default 'biopulse23112026@gmail.com',
  instagram_handle text not null default '@bio__pulse',
  instagram_url text not null default 'https://www.instagram.com/bio__pulse',
  location text not null default 'Erode, Tamil Nadu, India',
  official_portal_label text not null default 'BioPulse Official Portal',
  official_portal_url text not null default '',
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Team Members
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  legacy_key text unique,
  name text not null check (char_length(trim(name)) between 1 and 120),
  role text not null check (char_length(trim(role)) between 1 and 120),
  category text not null check (category in ('Founder', 'Co-founder', 'CEO', 'Research', 'Developers')),
  bio text not null default '' check (char_length(bio) <= 1000),
  photo_url text not null default '',
  photo_path text not null default '',
  portfolio_url text not null default '',
  display_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Innovations / Concepts
create table if not exists public.innovations (
  id uuid primary key default gen_random_uuid(),
  legacy_key text unique,
  icon text not null default '' check (char_length(icon) <= 6),
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text not null check (char_length(trim(description)) between 1 and 2000),
  tags text[] not null default '{}',
  banner_url text not null default '',
  banner_path text not null default '',
  display_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Achievements & Certifications
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  legacy_key text unique,
  icon text not null default '★' check (char_length(icon) <= 6),
  title text not null check (char_length(trim(title)) between 1 and 160),
  category text not null default '' check (category in ('', 'Achievement', 'Certification', 'Award', 'Hackathon')),
  description text not null check (char_length(trim(description)) between 1 and 2000),
  image_url text not null default '',
  image_path text not null default '',
  display_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Vision & Mission Quotes Rotator
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  legacy_key text unique,
  text text not null check (char_length(trim(text)) between 1 and 1000),
  author text not null check (char_length(trim(author)) between 1 and 120),
  theme text not null default 'Science & Innovation' check (char_length(theme) <= 120),
  display_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Contact Form Inquiries
create table if not exists public.contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  email text not null check (char_length(trim(email)) between 3 and 254),
  subject text not null check (char_length(trim(subject)) between 1 and 200),
  message text not null check (char_length(trim(message)) between 1 and 5000),
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  submitted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for query performance and FK coverage
create index if not exists idx_team_members_cat_order on public.team_members (category, display_order, created_at);
create index if not exists idx_team_members_created_by on public.team_members (created_by);
create index if not exists idx_innovations_order on public.innovations (display_order, created_at);
create index if not exists idx_innovations_created_by on public.innovations (created_by);
create index if not exists idx_achievements_cat_order on public.achievements (category, display_order, created_at);
create index if not exists idx_achievements_created_by on public.achievements (created_by);
create index if not exists idx_quotes_order on public.quotes (display_order, created_at);
create index if not exists idx_quotes_created_by on public.quotes (created_by);
create index if not exists idx_contact_inquiries_status_created on public.contact_inquiries (status, created_at desc);
create index if not exists idx_contact_inquiries_submitted_by on public.contact_inquiries (submitted_by);
create index if not exists idx_site_settings_updated_by on public.site_settings (updated_by);

-- Triggers for automatic updated_at updates
drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_team_members_updated_at on public.team_members;
create trigger trg_team_members_updated_at
  before update on public.team_members
  for each row execute function public.set_updated_at();

drop trigger if exists trg_innovations_updated_at on public.innovations;
create trigger trg_innovations_updated_at
  before update on public.innovations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_achievements_updated_at on public.achievements;
create trigger trg_achievements_updated_at
  before update on public.achievements
  for each row execute function public.set_updated_at();

drop trigger if exists trg_quotes_updated_at on public.quotes;
create trigger trg_quotes_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_contact_inquiries_updated_at on public.contact_inquiries;
create trigger trg_contact_inquiries_updated_at
  before update on public.contact_inquiries
  for each row execute function public.set_updated_at();

-- Storage bucket for BioPulse public CMS images (team photos, innovation banners, milestone photos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'biopulse-media',
  'biopulse-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
