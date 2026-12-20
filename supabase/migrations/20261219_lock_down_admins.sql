-- Strictly lock down admin access:
-- 1. Preserve currently existing founder admin accounts in public.admins before tightening is_admin()
-- 2. Remove email-based auto-admin fallback from public.is_admin()
-- 3. Drop any overly permissive policies on public.admins and enforce strict RLS + FORCE RLS
-- 4. Add a BEFORE INSERT OR UPDATE trigger so ONLY existing admins (or service_role / DB owner) can grant admin access

-- Step 1: Ensure existing founder accounts (already in auth.users) remain in public.admins
-- (No future sign-up will ever be auto-added.)
insert into public.admins (user_id, email, role, created_at, updated_at)
select id, lower(email), 'admin', now(), now()
from auth.users
where lower(coalesce(email, '')) in ('jacegeeks@gmail.com', 'jacobsihul911@gmail.com')
on conflict (user_id) do nothing;

-- Step 2: Check admin status strictly against public.admins (no email fallback)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins
    where user_id = auth.uid()
  );
$$;

-- Step 3: Lock down privileges and policies on public.admins
alter table public.admins enable row level security;
alter table public.admins force row level security;

revoke all on public.admins from public, anon;
grant select, insert, update, delete on public.admins to authenticated;
grant execute on function public.is_admin() to authenticated;

do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'admins'
  loop
    execute format('drop policy if exists %I on public.admins', pol.policyname);
  end loop;
end $$;

create policy "admins_read_own_or_admin"
  on public.admins
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "admins_insert_only_by_admin"
  on public.admins
  for insert
  to authenticated
  with check (public.is_admin());

create policy "admins_update_only_by_admin"
  on public.admins
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "admins_delete_only_by_admin"
  on public.admins
  for delete
  to authenticated
  using (public.is_admin());

-- Step 4: Trigger defense-in-depth so even misconfigured policies cannot allow non-admin elevation
create or replace function public.enforce_admin_grant_authorization()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_user in ('postgres', 'supabase_admin')
     or auth.role() = 'service_role'
     or public.is_admin() then
    return new;
  end if;
  raise exception 'Only existing administrators can grant or modify admin access.';
end;
$$;

drop trigger if exists trg_enforce_admin_grant_authorization on public.admins;
create trigger trg_enforce_admin_grant_authorization
  before insert or update on public.admins
  for each row
  execute function public.enforce_admin_grant_authorization();
