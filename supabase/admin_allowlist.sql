-- Pre-authorized admin email allowlist for BioPulse Website.
-- Promotes an allowlisted email to role='admin' and approval_status='approved'
-- ONLY when the account's email is already confirmed in Supabase Auth.
-- Uses a non-exposed `private` schema so the trigger function cannot be called via PostgREST RPC.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.admin_email_allowlist (
  email text primary key check (email = lower(trim(email)) and char_length(email) between 3 and 254),
  note text not null default '',
  added_at timestamptz not null default now()
);

alter table public.admin_email_allowlist enable row level security;

revoke all on table public.admin_email_allowlist from anon;
grant select, insert, delete on table public.admin_email_allowlist to authenticated;

drop policy if exists "Admins manage admin allowlist" on public.admin_email_allowlist;
create policy "Admins manage admin allowlist"
  on public.admin_email_allowlist
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

insert into public.admin_email_allowlist (email, note)
values ('biopulse23112026@gmail.com', 'Official BioPulse admin account')
on conflict (email) do nothing;

create or replace function private.auto_promote_allowlisted_admin()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if exists (
    select 1
    from public.admin_email_allowlist a
    where a.email = lower(trim(new.email))
  )
  and exists (
    select 1
    from auth.users u
    where u.id = new.id
      and u.email_confirmed_at is not null
  ) then
    new.role := 'admin';
    new.approval_status := 'approved';
  end if;
  return new;
end;
$$;

revoke all on function private.auto_promote_allowlisted_admin() from public, anon, authenticated;

drop trigger if exists trg_auto_promote_allowlisted_admin on public.profiles;
create trigger trg_auto_promote_allowlisted_admin
  before insert on public.profiles
  for each row
  execute function private.auto_promote_allowlisted_admin();
