-- Enforce mandatory 100% companion profile completion (no ID requirement)
-- at the database & RLS layer so incomplete or inactive companion accounts
-- cannot be queried, viewed, booked, or messaged by clients, and transition
-- cleanly when 100% completion is reached or revoked.

create or replace function public.is_provider_profile_complete(p public.providers)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id is not null
    and char_length(trim(coalesce(p.display_name, ''))) >= 2
    and coalesce(p.age, 0) >= 18
    and char_length(trim(coalesce(p.neighborhood, ''))) > 0
    and coalesce(array_length(p.service_areas, 1), 0) >= 1
    and char_length(trim(coalesce(p.short_bio, ''))) > 0
    and coalesce(p.starting_price_kes, 0) > 0
    and exists (
      select 1
      from unnest(coalesce(p.languages, '{}')) as lang
      where char_length(trim(lang)) > 0
    )
    and exists (
      select 1
      from unnest(coalesce(p.boundaries, '{}')) as bnd
      where char_length(trim(bnd)) > 0
    )
    and jsonb_typeof(coalesce(p.photos, '[]'::jsonb)) = 'array'
    and (
      select count(*)
      from jsonb_array_elements(coalesce(p.photos, '[]'::jsonb)) as ph
      where char_length(trim(coalesce(ph ->> 'url', ''))) > 0
    ) >= 2
    and exists (
      select 1
      from jsonb_array_elements(coalesce(p.photos, '[]'::jsonb)) as ph
      where lower(coalesce(ph ->> 'isPrimary', 'false')) = 'true'
        and char_length(trim(coalesce(ph ->> 'url', ''))) > 0
    )
    and jsonb_typeof(coalesce(p.availability, '[]'::jsonb)) = 'array'
    and exists (
      select 1
      from jsonb_array_elements(coalesce(p.availability, '[]'::jsonb)) as av
      where lower(coalesce(av ->> 'enabled', 'false')) = 'true'
        and jsonb_typeof(av -> 'slots') = 'array'
        and jsonb_array_length(av -> 'slots') >= 1
    )
    and exists (
      select 1
      from public.provider_payout_accounts ppa
      where ppa.provider_id = p.id
        and char_length(regexp_replace(coalesce(ppa.mpesa_phone, ''), '\D', '', 'g')) >= 9
    );
$$;

grant execute on function public.is_provider_profile_complete(public.providers) to authenticated, service_role;

create or replace function public.enforce_provider_completion_visibility()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_complete boolean;
begin
  v_complete := public.is_provider_profile_complete(new);

  if new.account_status = 'suspended' then
    new.is_online := false;
    new.availability_label := 'Account suspended';
    return new;
  end if;

  if not v_complete then
    new.is_online := false;
    new.availability_label := 'Inactive · Complete profile';
    return new;
  end if;

  if TG_OP = 'INSERT' then
    new.is_online := true;
    new.availability_label := 'Available now';
  elsif old.is_online = false and coalesce(old.availability_label, '') in (
    '',
    'Not available',
    'Inactive · Complete profile',
    'Profile incomplete'
  ) then
    new.is_online := true;
    new.availability_label := 'Available now';
  elsif coalesce(new.availability_label, '') in (
    '',
    'Not available',
    'Inactive · Complete profile',
    'Profile incomplete',
    'Account suspended'
  ) then
    new.availability_label := case when new.is_online then 'Available now' else 'Currently offline' end;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_provider_completion_visibility() from public, anon, authenticated;

drop trigger if exists providers_enforce_completion_visibility on public.providers;
create trigger providers_enforce_completion_visibility
  before insert or update on public.providers
  for each row execute function public.enforce_provider_completion_visibility();

create or replace function public.sync_provider_visibility_on_payout()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_provider_id text;
begin
  target_provider_id := coalesce(new.provider_id, old.provider_id);
  if target_provider_id is not null then
    update public.providers
    set updated_at = now()
    where id = target_provider_id;
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function public.sync_provider_visibility_on_payout() from public, anon, authenticated;

drop trigger if exists payout_accounts_sync_provider_visibility on public.provider_payout_accounts;
create trigger payout_accounts_sync_provider_visibility
  after insert or update or delete on public.provider_payout_accounts
  for each row execute function public.sync_provider_visibility_on_payout();

-- Allow owners to remove/clear their payout number if needed, while revoking public visibility automatically
drop policy if exists "payout_account_delete_owner_or_admin" on public.provider_payout_accounts;
create policy "payout_account_delete_owner_or_admin"
  on public.provider_payout_accounts
  for delete
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- Enforce 100% profile completion in client-facing RLS queries
drop policy if exists "providers_read_active" on public.providers;
create policy "providers_read_active"
  on public.providers
  for select
  to authenticated
  using (
    owner_uid = auth.uid()
    or public.is_admin()
    or (
      account_status = 'active'
      and public.is_provider_profile_complete(providers)
    )
  );

drop policy if exists "bookings_insert_client" on public.bookings;
create policy "bookings_insert_client"
  on public.bookings
  for insert
  to authenticated
  with check (
    auth.uid() = client_id
    and status = 'pending'
    and exists (
      select 1
      from public.providers pr
      where pr.id = provider_id
        and pr.account_status = 'active'
        and public.is_provider_profile_complete(pr)
    )
  );

drop policy if exists "conversations_insert_participant" on public.conversations;
create policy "conversations_insert_participant"
  on public.conversations
  for insert
  to authenticated
  with check (
    auth.uid() = provider_owner_uid
    or (
      auth.uid() = client_id
      and exists (
        select 1
        from public.providers pr
        where pr.id = provider_id
          and pr.account_status = 'active'
          and public.is_provider_profile_complete(pr)
      )
    )
  );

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
  where id = p_provider_id
    and account_status = 'active'
    and public.is_provider_profile_complete(providers);
end;
$$;

-- Re-evaluate existing provider rows under the mandatory completion rule
update public.providers
set updated_at = now();

notify pgrst, 'reload schema';
