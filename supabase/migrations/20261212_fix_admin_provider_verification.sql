-- Repair admin verification access in an existing Supabase project.
-- Run in Supabase Dashboard → SQL Editor while signed in as the project owner.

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
  ) or lower(coalesce(auth.jwt() ->> 'email', '')) in (
    'jacegeeks@gmail.com',
    'jacobsihul911@gmail.com'
  );
$$;

grant usage on schema public to authenticated;
grant execute on function public.is_admin() to authenticated;
grant select, insert, update on public.admins to authenticated;
grant select, update on public.providers to authenticated;

drop policy if exists "admins_read" on public.admins;
create policy "admins_read"
on public.admins
for select
to authenticated
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "admins_manage" on public.admins;
create policy "admins_manage"
on public.admins
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "providers_read_active" on public.providers;
create policy "providers_read_active"
on public.providers
for select
to authenticated
using (account_status = 'active' or owner_uid = auth.uid() or public.is_admin());

drop policy if exists "providers_update_owner_or_admin" on public.providers;
create policy "providers_update_owner_or_admin"
on public.providers
for update
to authenticated
using (owner_uid = auth.uid() or public.is_admin())
with check (owner_uid = auth.uid() or public.is_admin());
