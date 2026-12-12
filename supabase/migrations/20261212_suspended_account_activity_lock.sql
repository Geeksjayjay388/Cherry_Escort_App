-- Immediately lock suspended accounts out of protected app data, even when
-- the client has not refreshed its local account state yet.
create or replace function public.is_active_account()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.users u
      where u.id = auth.uid()
        and u.account_status = 'active'
        and not exists (
          select 1 from public.providers p
          where p.owner_uid = u.id and p.account_status = 'suspended'
        )
    );
$$;

grant execute on function public.is_active_account() to authenticated;

-- Account status is an administrator-controlled field. Do not let a user
-- unsuspend themselves through the normal profile update policies.
create or replace function public.prevent_self_account_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.account_status is distinct from old.account_status and not public.is_admin() then
    raise exception 'Only an administrator can change account status';
  end if;
  return new;
end;
$$;

drop trigger if exists users_protect_account_status on public.users;
create trigger users_protect_account_status
before update of account_status on public.users
for each row execute function public.prevent_self_account_status_change();

drop trigger if exists providers_protect_account_status on public.providers;
create trigger providers_protect_account_status
before update of account_status on public.providers
for each row execute function public.prevent_self_account_status_change();

-- Permissive policies are ORed in PostgreSQL. These restrictive policies are
-- ANDed with them, so existing participant policies cannot allow a suspended
-- account through. Appeals and own account status reads remain available.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'admins',
    'provider_reviews',
    'bookings',
    'conversations',
    'messages',
    'calls',
    'call_candidates',
    'payment_requests',
    'notifications',
    'swipes',
    'reports'
  ] loop
    execute format('drop policy if exists suspended_account_activity_lock on public.%I', table_name);
    execute format(
      'create policy suspended_account_activity_lock on public.%I as restrictive for all to authenticated using (public.is_active_account() or public.is_admin()) with check (public.is_active_account() or public.is_admin())',
      table_name
    );
  end loop;
end;
$$;

drop policy if exists users_suspended_update_lock on public.users;
create policy users_suspended_update_lock on public.users as restrictive
  for update to authenticated
  using (public.is_active_account() or public.is_admin())
  with check (public.is_active_account() or public.is_admin());

drop policy if exists providers_suspended_insert_lock on public.providers;
create policy providers_suspended_insert_lock on public.providers as restrictive
  for insert to authenticated
  with check (public.is_active_account() or public.is_admin());

drop policy if exists providers_suspended_update_lock on public.providers;
create policy providers_suspended_update_lock on public.providers as restrictive
  for update to authenticated
  using (public.is_active_account() or public.is_admin())
  with check (public.is_active_account() or public.is_admin());

drop policy if exists providers_suspended_delete_lock on public.providers;
create policy providers_suspended_delete_lock on public.providers as restrictive
  for delete to authenticated
  using (public.is_active_account() or public.is_admin());

-- Public profile photos stay publicly readable, but suspended users cannot
-- upload, replace, or remove files; chat media is fully unavailable to them.
drop policy if exists suspended_chat_media_activity_lock on storage.objects;
create policy suspended_chat_media_activity_lock on storage.objects as restrictive
  for all to authenticated
  using (bucket_id <> 'chat-media' or public.is_active_account() or public.is_admin())
  with check (bucket_id <> 'chat-media' or public.is_active_account() or public.is_admin());

drop policy if exists suspended_provider_photo_write_lock on storage.objects;
create policy suspended_provider_photo_write_lock on storage.objects as restrictive
  for insert to authenticated
  with check (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin());

drop policy if exists suspended_provider_photo_update_lock on storage.objects;
create policy suspended_provider_photo_update_lock on storage.objects as restrictive
  for update to authenticated
  using (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin())
  with check (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin());

drop policy if exists suspended_provider_photo_delete_lock on storage.objects;
create policy suspended_provider_photo_delete_lock on storage.objects as restrictive
  for delete to authenticated
  using (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin());

-- SECURITY DEFINER helpers bypass RLS, so enforce account state inside them too.
create or replace function public.increment_provider_views(p_provider_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if not public.is_active_account() and not public.is_admin() then
    raise exception 'Account suspended';
  end if;
  update public.providers
  set profile_views = profile_views + 1,
      updated_at = now()
  where id = p_provider_id;
end;
$$;

create or replace function public.get_chat_last_seen(target_user_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select u.last_seen_at
  from public.users u
  where u.id = target_user_id
    and (public.is_active_account() or public.is_admin())
    and coalesce((u.privacy ->> 'hideLastSeen')::boolean, false) = false
    and exists (
      select 1
      from public.conversations c
      where ((c.client_id = auth.uid() and c.provider_owner_uid = target_user_id)
         or (c.provider_owner_uid = auth.uid() and c.client_id = target_user_id))
        and c.is_blocked = false
    );
$$;

grant execute on function public.get_chat_last_seen(uuid) to authenticated;
