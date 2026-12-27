-- BioPulse Complete Super Admin Portal Schema (additive to existing Supabase project ouyosxbjraddorukbamk)
-- Preserves all existing tables, data, and portal functionality.
-- Safe to re-run (idempotent).

-- 1. Safely widen profiles.approval_status check constraint to support 'suspended'
alter table public.profiles drop constraint if exists profiles_approval_status_check;
alter table public.profiles add constraint profiles_approval_status_check
  check (approval_status = any (array['pending'::text, 'approved'::text, 'rejected'::text, 'suspended'::text]));

-- 2. Super Admin Permissions (source of truth for authorized Super Admin emails)
create table if not exists public.admin_permissions (
  email text primary key check (email = lower(trim(email)) and char_length(email) between 3 and 254),
  role text not null default 'super_admin' check (role in ('super_admin')),
  is_active boolean not null default true,
  require_password_reset boolean not null default false,
  note text not null default '',
  added_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_admin_permissions_added_by on public.admin_permissions (added_by);

insert into public.admin_permissions (email, role, is_active, require_password_reset, note)
values
  ('biopulse23112026@gmail.com', 'super_admin', true, true, 'Primary BioPulse Super Admin (confirmed spelling)'),
  ('shankarmbj3072007@gmail.com', 'super_admin', true, false, 'Founder Super Admin (already active)')
on conflict (email) do update
set is_active = excluded.is_active;

-- Keep legacy allowlist synced if it exists
insert into public.admin_email_allowlist (email, note)
values
  ('biopulse23112026@gmail.com', 'Official BioPulse Super Admin'),
  ('shankarmbj3072007@gmail.com', 'Founder Super Admin')
on conflict (email) do nothing;

-- 3. Super Admin authorization helper (checks verified auth.users email + approved admin profile + active admin_permissions row)
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    join public.admin_permissions ap on ap.email = lower(trim(u.email))
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
      and p.role = 'admin'
      and p.approval_status = 'approved'
      and ap.role = 'super_admin'
      and ap.is_active = true
  );
$$;

revoke execute on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

-- Update auto-promotion trigger function to read admin_permissions too
create or replace function private.auto_promote_allowlisted_admin()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if (
    exists (
      select 1 from public.admin_permissions ap
      where ap.email = lower(trim(new.email)) and ap.is_active = true
    )
    or exists (
      select 1 from public.admin_email_allowlist a
      where a.email = lower(trim(new.email))
    )
  )
  and exists (
    select 1 from auth.users u
    where u.id = new.id and u.email_confirmed_at is not null
  ) then
    new.role := 'admin';
    new.approval_status := 'approved';
  end if;
  return new;
end;
$$;

revoke all on function private.auto_promote_allowlisted_admin() from public, anon, authenticated;

-- 4. Extend site_settings with full CMS / Theme / Navigation / Announcement / Logo controls
alter table public.site_settings
  add column if not exists site_title text not null default 'BioPulse — Healthcare & AI',
  add column if not exists hero_eyebrow text not null default 'BioPulse • Healthcare & AI',
  add column if not exists hero_cta_primary_label text not null default 'Explore Innovations',
  add column if not exists hero_cta_primary_url text not null default '#innovations',
  add column if not exists hero_cta_secondary_label text not null default 'Partner With Us',
  add column if not exists hero_cta_secondary_url text not null default '#contact',
  add column if not exists announcement_text text not null default '',
  add column if not exists announcement_url text not null default '',
  add column if not exists announcement_active boolean not null default false,
  add column if not exists hero_banner_url text not null default '',
  add column if not exists hero_banner_path text not null default '',
  add column if not exists logo_url text not null default '/assets/biopulse-logo.jpg',
  add column if not exists logo_path text not null default '',
  add column if not exists favicon_url text not null default '/assets/biopulse-logo.jpg',
  add column if not exists favicon_path text not null default '',
  add column if not exists about_section_title text not null default 'Advancing Precision Healthcare Through Research & Engineering',
  add column if not exists about_section_subtitle text not null default 'Combining applied AI, embedded biomedical systems, and software innovation to address real-world healthcare challenges.',
  add column if not exists team_section_subtitle text not null default 'Founders, biomedical researchers, and software engineers committed to engineering a healthier tomorrow.',
  add column if not exists footer_tagline text not null default 'Engineering a Healthier Tomorrow.',
  add column if not exists footer_copyright text not null default '© BioPulse. All rights reserved.',
  add column if not exists footer_disclaimer text not null default 'Sample concepts shown are for R&D illustration only.',
  add column if not exists nav_items jsonb not null default '[{"label":"About","url":"#about"},{"label":"Vision","url":"#vision"},{"label":"Innovations","url":"#innovations"},{"label":"Team","url":"#team"},{"label":"Milestones","url":"#achievements"},{"label":"Events","url":"#events"},{"label":"Gallery","url":"#gallery"},{"label":"Documents","url":"#documents"},{"label":"Contact","url":"#contact"}]'::jsonb,
  add column if not exists theme_settings jsonb not null default '{"primary":"#104E7B","teal":"#389896","green":"#46A87E","accent":"#C9655D"}'::jsonb,
  add column if not exists stats jsonb not null default '[]'::jsonb,
  add column if not exists social_links jsonb not null default '[]'::jsonb;

-- 5. Extend existing CMS tables cleanly
alter table public.team_members
  add column if not exists department text not null default '';

alter table public.innovations
  add column if not exists category text not null default 'Healthcare AI',
  add column if not exists status text not null default 'Concept R&D',
  add column if not exists pdf_url text not null default '',
  add column if not exists pdf_path text not null default '',
  add column if not exists ppt_url text not null default '',
  add column if not exists ppt_path text not null default '';

alter table public.innovations drop constraint if exists innovations_status_check;
alter table public.innovations add constraint innovations_status_check
  check (status in ('Concept R&D', 'In Progress', 'Prototype', 'Testing', 'Completed', 'Archived'));

alter table public.achievements
  add column if not exists award_date date,
  add column if not exists issuer text not null default '';

-- 6. Events Management
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null default '' check (char_length(description) <= 4000),
  event_date timestamptz not null default now(),
  end_date timestamptz,
  location text not null default '' check (char_length(location) <= 240),
  category text not null default 'Workshop' check (char_length(category) <= 80),
  status text not null default 'upcoming' check (status in ('upcoming', 'ongoing', 'completed', 'cancelled')),
  image_url text not null default '',
  image_path text not null default '',
  registration_url text not null default '',
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_events_date on public.events (event_date desc);
create index if not exists idx_events_status on public.events (status, is_published);
create index if not exists idx_events_created_by on public.events (created_by);

-- 7. Gallery Albums & Images
create table if not exists public.gallery_albums (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 140),
  description text not null default '' check (char_length(description) <= 1000),
  category text not null default 'General' check (char_length(category) <= 80),
  cover_url text not null default '',
  cover_path text not null default '',
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_gallery_albums_order on public.gallery_albums (display_order, created_at desc);
create index if not exists idx_gallery_albums_created_by on public.gallery_albums (created_by);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  album_id uuid references public.gallery_albums(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  caption text not null default '' check (char_length(caption) <= 1000),
  category text not null default 'General' check (char_length(category) <= 80),
  image_url text not null,
  image_path text not null default '',
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_gallery_items_album on public.gallery_items (album_id, display_order, created_at desc);
create index if not exists idx_gallery_items_category on public.gallery_items (category, is_published);
create index if not exists idx_gallery_items_created_by on public.gallery_items (created_by);

-- 8. Public / Members / Admin Downloadable Documents (CMS Documents)
create table if not exists public.cms_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null default 'General' check (char_length(category) <= 80),
  file_url text not null default '',
  file_path text not null default '',
  bucket_name text not null default 'biopulse-public-files' check (bucket_name in ('biopulse-public-files', 'biopulse-private-files', 'biopulse-media')),
  original_name text not null default '',
  mime_type text not null default '',
  size_bytes bigint not null default 0,
  visibility text not null default 'public' check (visibility in ('public', 'members', 'admin')),
  downloads integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cms_documents_visibility on public.cms_documents (visibility, created_at desc);
create index if not exists idx_cms_documents_category on public.cms_documents (category);
create index if not exists idx_cms_documents_created_by on public.cms_documents (created_by);

-- 9. Immutable Admin Activity / Audit Logs (append-only!)
create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null,
  action text not null check (char_length(trim(action)) between 1 and 120),
  target_type text not null check (char_length(trim(target_type)) between 1 and 80),
  target_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  ip_address text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_activity_logs_created on public.admin_activity_logs (created_at desc);
create index if not exists idx_admin_activity_logs_actor on public.admin_activity_logs (actor_id, created_at desc);
create index if not exists idx_admin_activity_logs_action on public.admin_activity_logs (action, target_type);

-- updated_at triggers for new tables
drop trigger if exists trg_admin_permissions_updated_at on public.admin_permissions;
create trigger trg_admin_permissions_updated_at before update on public.admin_permissions for each row execute function public.set_updated_at();
drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at before update on public.events for each row execute function public.set_updated_at();
drop trigger if exists trg_gallery_albums_updated_at on public.gallery_albums;
create trigger trg_gallery_albums_updated_at before update on public.gallery_albums for each row execute function public.set_updated_at();
drop trigger if exists trg_gallery_items_updated_at on public.gallery_items;
create trigger trg_gallery_items_updated_at before update on public.gallery_items for each row execute function public.set_updated_at();
drop trigger if exists trg_cms_documents_updated_at on public.cms_documents;
create trigger trg_cms_documents_updated_at before update on public.cms_documents for each row execute function public.set_updated_at();

-- 10. Storage buckets for Documents, PDFs, PPTs (public + private visibility split)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'biopulse-public-files',
    'biopulse-public-files',
    true,
    20971520,
    array[
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif'
    ]
  ),
  (
    'biopulse-private-files',
    'biopulse-private-files',
    false,
    20971520,
    array[
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif'
    ]
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 11. Grants & RLS Policies
revoke all on table public.admin_permissions from anon;
grant select, insert, update, delete on table public.admin_permissions to authenticated;

grant select on public.events, public.gallery_albums, public.gallery_items, public.cms_documents to anon, authenticated;
grant insert, update, delete on public.events, public.gallery_albums, public.gallery_items, public.cms_documents to authenticated;

-- Audit log is strictly append-only (NO UPDATE/DELETE/TRUNCATE)
revoke all on table public.admin_activity_logs from anon;
revoke update, delete, truncate on table public.admin_activity_logs from authenticated;
grant select, insert on table public.admin_activity_logs to authenticated;

alter table public.admin_permissions enable row level security;
alter table public.events enable row level security;
alter table public.gallery_albums enable row level security;
alter table public.gallery_items enable row level security;
alter table public.cms_documents enable row level security;
alter table public.admin_activity_logs enable row level security;

-- admin_permissions RLS
drop policy if exists "Super admins read own or all permissions" on public.admin_permissions;
create policy "Super admins read own or all permissions"
  on public.admin_permissions for select
  to authenticated
  using ((select public.is_super_admin()) or email = lower(trim(coalesce(auth.jwt()->>'email', ''))));

drop policy if exists "Super admins insert permissions" on public.admin_permissions;
create policy "Super admins insert permissions"
  on public.admin_permissions for insert
  to authenticated
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins update permissions" on public.admin_permissions;
create policy "Super admins update permissions"
  on public.admin_permissions for update
  to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins delete permissions" on public.admin_permissions;
create policy "Super admins delete permissions"
  on public.admin_permissions for delete
  to authenticated
  using ((select public.is_super_admin()));

-- events RLS
drop policy if exists "Public read published events" on public.events;
drop policy if exists "Anon read published events" on public.events;
drop policy if exists "Authenticated read events" on public.events;
create policy "Anon read published events"
  on public.events for select
  to anon
  using (is_published = true);
create policy "Authenticated read events"
  on public.events for select
  to authenticated
  using (is_published = true or (select public.is_super_admin()));

drop policy if exists "Super admins insert events" on public.events;
create policy "Super admins insert events"
  on public.events for insert
  to authenticated
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins update events" on public.events;
create policy "Super admins update events"
  on public.events for update
  to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins delete events" on public.events;
create policy "Super admins delete events"
  on public.events for delete
  to authenticated
  using ((select public.is_super_admin()));

-- gallery_albums RLS
drop policy if exists "Public read published albums" on public.gallery_albums;
drop policy if exists "Anon read published albums" on public.gallery_albums;
drop policy if exists "Authenticated read albums" on public.gallery_albums;
create policy "Anon read published albums"
  on public.gallery_albums for select
  to anon
  using (is_published = true);
create policy "Authenticated read albums"
  on public.gallery_albums for select
  to authenticated
  using (is_published = true or (select public.is_super_admin()));

drop policy if exists "Super admins insert albums" on public.gallery_albums;
create policy "Super admins insert albums"
  on public.gallery_albums for insert
  to authenticated
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins update albums" on public.gallery_albums;
create policy "Super admins update albums"
  on public.gallery_albums for update
  to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins delete albums" on public.gallery_albums;
create policy "Super admins delete albums"
  on public.gallery_albums for delete
  to authenticated
  using ((select public.is_super_admin()));

-- gallery_items RLS
drop policy if exists "Public read published gallery items" on public.gallery_items;
drop policy if exists "Anon read published gallery items" on public.gallery_items;
drop policy if exists "Authenticated read gallery items" on public.gallery_items;
create policy "Anon read published gallery items"
  on public.gallery_items for select
  to anon
  using (is_published = true);
create policy "Authenticated read gallery items"
  on public.gallery_items for select
  to authenticated
  using (is_published = true or (select public.is_super_admin()));

drop policy if exists "Super admins insert gallery items" on public.gallery_items;
create policy "Super admins insert gallery items"
  on public.gallery_items for insert
  to authenticated
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins update gallery items" on public.gallery_items;
create policy "Super admins update gallery items"
  on public.gallery_items for update
  to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins delete gallery items" on public.gallery_items;
create policy "Super admins delete gallery items"
  on public.gallery_items for delete
  to authenticated
  using ((select public.is_super_admin()));

-- cms_documents RLS (enforces public / members / admin visibility)
drop policy if exists "Public read public cms documents" on public.cms_documents;
drop policy if exists "Anon read public cms documents" on public.cms_documents;
drop policy if exists "Authenticated read cms documents" on public.cms_documents;
create policy "Anon read public cms documents"
  on public.cms_documents for select
  to anon
  using (visibility = 'public');
create policy "Authenticated read cms documents"
  on public.cms_documents for select
  to authenticated
  using (
    visibility = 'public'
    or (visibility = 'members' and (select public.is_approved_member()))
    or (select public.is_super_admin())
  );

drop policy if exists "Super admins insert cms documents" on public.cms_documents;
create policy "Super admins insert cms documents"
  on public.cms_documents for insert
  to authenticated
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins update cms documents" on public.cms_documents;
create policy "Super admins update cms documents"
  on public.cms_documents for update
  to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

drop policy if exists "Super admins delete cms documents" on public.cms_documents;
create policy "Super admins delete cms documents"
  on public.cms_documents for delete
  to authenticated
  using ((select public.is_super_admin()));

-- admin_activity_logs RLS (STRICTLY append-only for Super Admins)
drop policy if exists "Super admins read audit logs" on public.admin_activity_logs;
create policy "Super admins read audit logs"
  on public.admin_activity_logs for select
  to authenticated
  using ((select public.is_super_admin()));

drop policy if exists "Super admins insert audit logs" on public.admin_activity_logs;
create policy "Super admins insert audit logs"
  on public.admin_activity_logs for insert
  to authenticated
  with check ((select public.is_super_admin()) and actor_id = (select auth.uid()));

-- Tighten existing CMS write policies to require is_super_admin() where needed?
-- Keep public.is_admin() working for backward compatibility, and also note all /api/super-admin/* routes strictly require is_super_admin().

-- Storage policies for biopulse-public-files
drop policy if exists "Public read biopulse public files" on storage.objects;
create policy "Public read biopulse public files"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'biopulse-public-files');

drop policy if exists "Super admins insert biopulse public files" on storage.objects;
create policy "Super admins insert biopulse public files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'biopulse-public-files' and (select public.is_super_admin()));

drop policy if exists "Super admins update biopulse public files" on storage.objects;
create policy "Super admins update biopulse public files"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'biopulse-public-files' and (select public.is_super_admin()))
  with check (bucket_id = 'biopulse-public-files' and (select public.is_super_admin()));

drop policy if exists "Super admins delete biopulse public files" on storage.objects;
create policy "Super admins delete biopulse public files"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'biopulse-public-files' and (select public.is_super_admin()));

-- Storage policies for biopulse-private-files
drop policy if exists "Members or admins read biopulse private files" on storage.objects;
create policy "Members or admins read biopulse private files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'biopulse-private-files'
    and (
      (select public.is_super_admin())
      or (
        (select public.is_approved_member())
        and exists (
          select 1 from public.cms_documents d
          where d.bucket_name = 'biopulse-private-files'
            and d.file_path = storage.objects.name
            and d.visibility = 'members'
        )
      )
    )
  );

drop policy if exists "Super admins insert biopulse private files" on storage.objects;
create policy "Super admins insert biopulse private files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'biopulse-private-files' and (select public.is_super_admin()));

drop policy if exists "Super admins update biopulse private files" on storage.objects;
create policy "Super admins update biopulse private files"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'biopulse-private-files' and (select public.is_super_admin()))
  with check (bucket_id = 'biopulse-private-files' and (select public.is_super_admin()));

drop policy if exists "Super admins delete biopulse private files" on storage.objects;
create policy "Super admins delete biopulse private files"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'biopulse-private-files' and (select public.is_super_admin()));
