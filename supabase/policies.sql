-- BioPulse Website CMS Row Level Security (RLS) & Grants
-- Uses explicit TO anon / TO authenticated clauses (never deprecated auth.role()).
-- Reuses public.is_admin() which checks public.profiles (role='admin' AND approval_status='approved').
-- Note: Safe to re-run (drops & recreates only policies defined here).

-- Explicit Data API table privileges
grant usage on schema public to anon, authenticated;

grant select on public.site_settings, public.team_members, public.innovations, public.achievements, public.quotes to anon, authenticated;
grant insert, update, delete on public.site_settings, public.team_members, public.innovations, public.achievements, public.quotes to authenticated;

grant insert on public.contact_inquiries to anon, authenticated;
grant select, update, delete on public.contact_inquiries to authenticated;

-- Enable RLS on every new table
alter table public.site_settings enable row level security;
alter table public.team_members enable row level security;
alter table public.innovations enable row level security;
alter table public.achievements enable row level security;
alter table public.quotes enable row level security;
alter table public.contact_inquiries enable row level security;

-- 1. site_settings policies
drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins insert site settings" on public.site_settings;
create policy "Admins insert site settings"
  on public.site_settings for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Admins update site settings" on public.site_settings;
create policy "Admins update site settings"
  on public.site_settings for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins delete site settings" on public.site_settings;
create policy "Admins delete site settings"
  on public.site_settings for delete
  to authenticated
  using ((select public.is_admin()));

-- 2. team_members policies
drop policy if exists "Public read team members" on public.team_members;
create policy "Public read team members"
  on public.team_members for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins insert team members" on public.team_members;
create policy "Admins insert team members"
  on public.team_members for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Admins update team members" on public.team_members;
create policy "Admins update team members"
  on public.team_members for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins delete team members" on public.team_members;
create policy "Admins delete team members"
  on public.team_members for delete
  to authenticated
  using ((select public.is_admin()));

-- 3. innovations policies
drop policy if exists "Public read innovations" on public.innovations;
create policy "Public read innovations"
  on public.innovations for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins insert innovations" on public.innovations;
create policy "Admins insert innovations"
  on public.innovations for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Admins update innovations" on public.innovations;
create policy "Admins update innovations"
  on public.innovations for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins delete innovations" on public.innovations;
create policy "Admins delete innovations"
  on public.innovations for delete
  to authenticated
  using ((select public.is_admin()));

-- 4. achievements policies
drop policy if exists "Public read achievements" on public.achievements;
create policy "Public read achievements"
  on public.achievements for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins insert achievements" on public.achievements;
create policy "Admins insert achievements"
  on public.achievements for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Admins update achievements" on public.achievements;
create policy "Admins update achievements"
  on public.achievements for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins delete achievements" on public.achievements;
create policy "Admins delete achievements"
  on public.achievements for delete
  to authenticated
  using ((select public.is_admin()));

-- 5. quotes policies
drop policy if exists "Public read quotes" on public.quotes;
create policy "Public read quotes"
  on public.quotes for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins insert quotes" on public.quotes;
create policy "Admins insert quotes"
  on public.quotes for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "Admins update quotes" on public.quotes;
create policy "Admins update quotes"
  on public.quotes for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins delete quotes" on public.quotes;
create policy "Admins delete quotes"
  on public.quotes for delete
  to authenticated
  using ((select public.is_admin()));

-- 6. contact_inquiries policies
drop policy if exists "Anyone can submit contact inquiry" on public.contact_inquiries;
create policy "Anyone can submit contact inquiry"
  on public.contact_inquiries for insert
  to anon, authenticated
  with check (
    status = 'new'
    and (
      submitted_by is null
      or submitted_by = (select auth.uid())
    )
  );

drop policy if exists "Admins or owner can view inquiries" on public.contact_inquiries;
create policy "Admins or owner can view inquiries"
  on public.contact_inquiries for select
  to authenticated
  using (
    (select public.is_admin())
    or submitted_by = (select auth.uid())
  );

drop policy if exists "Admins update inquiries" on public.contact_inquiries;
create policy "Admins update inquiries"
  on public.contact_inquiries for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins delete inquiries" on public.contact_inquiries;
create policy "Admins delete inquiries"
  on public.contact_inquiries for delete
  to authenticated
  using ((select public.is_admin()));

-- Storage policies for biopulse-media bucket (upsert requires INSERT + SELECT + UPDATE)
drop policy if exists "Public read biopulse media" on storage.objects;
create policy "Public read biopulse media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'biopulse-media');

drop policy if exists "Admins upload biopulse media" on storage.objects;
create policy "Admins upload biopulse media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'biopulse-media' and (select public.is_admin()));

drop policy if exists "Admins update biopulse media" on storage.objects;
create policy "Admins update biopulse media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'biopulse-media' and (select public.is_admin()))
  with check (bucket_id = 'biopulse-media' and (select public.is_admin()));

drop policy if exists "Admins delete biopulse media" on storage.objects;
create policy "Admins delete biopulse media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'biopulse-media' and (select public.is_admin()));
