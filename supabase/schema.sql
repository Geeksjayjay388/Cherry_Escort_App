-- Cherry Marketplace: Complete Supabase Free-Tier Schema (PostgreSQL + RLS + Realtime + Storage)
-- Run this once in your Supabase Dashboard -> SQL Editor -> New Query.

create extension if not exists "pgcrypto";
create extension if not exists pg_net;

-- 1. Admins table
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper: check if current authenticated user is explicitly listed in public.admins
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid()
  );
$$;

-- 2. Users table (clients + provider base accounts)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('client', 'provider')) default 'client',
  display_name text not null,
  email text not null,
  phone text not null default '',
  initials text not null default 'CH',
  avatar_url text,
  neighborhood text not null default 'Westlands',
  city text not null default 'Nairobi, Kenya',
  bio text not null default '',
  age_confirmed boolean not null default true check (age_confirmed = true),
  is_verified boolean not null default false,
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  preferred_currency text not null default 'KES' check (preferred_currency in ('KES', 'USD')),
  saved_provider_ids text[] not null default '{}',
  recently_viewed_ids text[] not null default '{}',
  blocked_ids text[] not null default '{}',
  privacy jsonb not null default '{
    "discreetBillingDescriptor": true,
    "hideLastSeen": false,
    "requireMutualLocationConsent": true,
    "allowProfilePreviewToProviders": true
  }'::jsonb,
  security jsonb not null default '{
    "twoFactorEnabled": false,
    "loginAlerts": true,
    "autoLockMinutes": 30
  }'::jsonb,
  trusted_contact jsonb not null default '{"name":"","phone":""}'::jsonb,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Providers (Companions)
create table if not exists public.providers (
  id text primary key,
  owner_uid uuid not null references public.users(id) on delete cascade,
  display_name text not null,
  age int not null check (age >= 18 and age <= 99),
  headline text not null,
  short_bio text not null default '',
  full_bio text not null default '',
  neighborhood text not null,
  city text not null default 'Nairobi, Kenya',
  lat double precision not null,
  lng double precision not null,
  starting_price_kes integer not null default 0 check (starting_price_kes >= 0),
  rating numeric(3,2) not null default 0,
  review_count integer not null default 0,
  profile_views integer not null default 0,
  is_online boolean not null default true,
  availability_label text not null default 'Available',
  is_featured boolean not null default false,
  is_discreet_portfolio boolean not null default false,
  verification_status text not null default 'pending' check (verification_status in ('verified', 'pending', 'unverified', 'rejected')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  joined_date text not null default to_char(now(), 'YYYY-MM'),
  response_time text not null default 'Replies within 15 mins',
  languages text[] not null default '{}',
  service_areas text[] not null default '{}',
  durations integer[] not null default '{2,3,4}',
  boundaries text[] not null default '{}',
  categories text[] not null default '{}',
  photos jsonb not null default '[]'::jsonb,
  services jsonb not null default '[]'::jsonb,
  availability jsonb not null default '[]'::jsonb,
  cancellation_policy text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Provider Reviews
create table if not exists public.provider_reviews (
  id text primary key,
  provider_id text not null references public.providers(id) on delete cascade,
  client_id uuid not null references public.users(id) on delete cascade,
  client_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  service_title text not null,
  verified_booking boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. Bookings
create table if not exists public.bookings (
  id text primary key,
  reference_code text not null unique,
  client_id uuid not null references public.users(id) on delete cascade,
  client_name text not null,
  client_initials text not null,
  provider_id text not null references public.providers(id) on delete cascade,
  provider_owner_uid uuid not null references public.users(id) on delete cascade,
  provider_name text not null,
  provider_photo text,
  provider_neighborhood text not null,
  service_id text not null,
  service_title text not null,
  date text not null,
  time text not null,
  duration_hours integer not null check (duration_hours between 1 and 48),
  hourly_rate_kes integer not null,
  subtotal_kes integer not null,
  platform_fee_kes integer not null,
  total_amount_kes integer not null,
  provider_payout_kes integer not null,
  meeting_arrangement text not null,
  venue_notes text not null default '',
  client_notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  rejection_reason text,
  cancellation_reason text,
  cancelled_by text check (cancelled_by in ('client', 'provider', 'admin')),
  location_sharing jsonb not null default '{"clientConsent":true,"providerConsent":true}'::jsonb,
  escrow_status text not null default 'unpaid' check (escrow_status in ('unpaid', 'held_in_escrow', 'released', 'refunded')),
  review_submitted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Conversations & Messages
create table if not exists public.conversations (
  id text primary key,
  client_id uuid not null references public.users(id) on delete cascade,
  client_name text not null,
  client_initials text not null,
  client_photo text,
  provider_id text not null references public.providers(id) on delete cascade,
  provider_owner_uid uuid not null references public.users(id) on delete cascade,
  provider_name text not null,
  provider_photo text,
  provider_neighborhood text not null,
  last_message_text text not null default '',
  last_message_sender_id uuid,
  unread_by_client integer not null default 0,
  unread_by_provider integer not null default 0,
  client_typing boolean not null default false,
  provider_typing boolean not null default false,
  is_blocked boolean not null default false,
  blocked_by text check (blocked_by in ('client', 'provider')),
  cleared_by_client_at timestamptz,
  cleared_by_provider_at timestamptz,
  hidden_by_client_at timestamptz,
  hidden_by_provider_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversations add column if not exists client_photo text;

-- Keep the client identity snapshot current for provider inbox avatars without
-- granting providers direct access to the users table.
create or replace function public.sync_client_conversation_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations c
  set client_photo = case
        when coalesce(new.privacy ->> 'allowProfilePreviewToProviders', 'true') = 'false' then null
        else new.avatar_url
      end,
      client_name = new.display_name,
      client_initials = new.initials
  where c.client_id = new.id
    and (
      c.client_photo is distinct from case
        when coalesce(new.privacy ->> 'allowProfilePreviewToProviders', 'true') = 'false' then null
        else new.avatar_url
      end
      or c.client_name is distinct from new.display_name
      or c.client_initials is distinct from new.initials
    );
  return new;
end;
$$;

revoke all on function public.sync_client_conversation_profile() from public, anon, authenticated;

drop trigger if exists sync_client_conversation_profile_after_update on public.users;
create trigger sync_client_conversation_profile_after_update
  after update of avatar_url, display_name, initials, privacy on public.users
  for each row
  when (
    old.avatar_url is distinct from new.avatar_url
    or old.display_name is distinct from new.display_name
    or old.initials is distinct from new.initials
    or old.privacy is distinct from new.privacy
  )
  execute function public.sync_client_conversation_profile();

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

create table if not exists public.messages (
  id text primary key,
  conversation_id text not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('client', 'provider', 'system')),
  message_type text not null default 'text' check (message_type in ('text', 'payment_request', 'system', 'image', 'video_note')),
  payment_request_id text,
  attachment_path text,
  attachment_content_type text,
  text text not null,
  read boolean not null default false,
  booking_ref text,
  created_at timestamptz not null default now()
);

-- 7. WebRTC Calls & ICE Signaling
create table if not exists public.calls (
  id text primary key,
  conversation_id text not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references public.users(id) on delete cascade,
  caller_name text not null,
  callee_id uuid not null references public.users(id) on delete cascade,
  callee_name text not null,
  mode text not null check (mode in ('audio', 'video')),
  offer jsonb not null,
  answer jsonb,
  re_offer jsonb,
  re_answer jsonb,
  status text not null default 'ringing' check (status in ('ringing', 'connected', 'rejected', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.call_candidates (
  id text primary key,
  call_id text not null references public.calls(id) on delete cascade,
  conversation_id text not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  side text not null check (side in ('caller', 'callee')),
  candidate text not null,
  sdp_mid text,
  sdp_m_line_index integer,
  created_at timestamptz not null default now()
);

-- 8. Payment Requests & Escrow Ledger (backed by Gifted API)
create table if not exists public.payment_requests (
  id text primary key,
  conversation_id text not null references public.conversations(id) on delete cascade,
  booking_id text references public.bookings(id) on delete set null,
  client_id uuid not null references public.users(id) on delete cascade,
  client_name text not null,
  provider_id text not null references public.providers(id) on delete cascade,
  provider_owner_uid uuid not null references public.users(id) on delete cascade,
  provider_name text not null,
  amount_kes integer not null check (amount_kes >= 1),
  platform_fee_kes integer not null check (platform_fee_kes >= 0),
  provider_payout_kes integer not null check (provider_payout_kes >= 0),
  description text not null,
  status text not null default 'requested' check (status in ('requested', 'held_in_escrow', 'released', 'declined', 'refunded')),
  payment_method text check (payment_method in ('mpesa', 'card', 'wallet', 'gifted')),
  external_reference text,
  paid_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Notifications, Swipes & Safety Reports
create table if not exists public.notifications (
  id text primary key,
  sender_id uuid not null references public.users(id) on delete cascade,
  recipient_id uuid not null references public.users(id) on delete cascade,
  recipient_role text not null check (recipient_role in ('client', 'provider')),
  type text not null,
  title text not null,
  body text not null,
  read boolean not null default false,
  related_booking_id text,
  related_conversation_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, expo_push_token)
);

create table if not exists public.swipes (
  id text primary key,
  client_id uuid not null references public.users(id) on delete cascade,
  provider_id text not null references public.providers(id) on delete cascade,
  direction text not null check (direction in ('left', 'right')),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id text primary key,
  reporter_id uuid not null references public.users(id) on delete cascade,
  reporter_role text not null check (reporter_role in ('client', 'provider')),
  reporter_name text not null,
  target_type text not null check (target_type in ('provider', 'client', 'booking', 'message')),
  target_id text not null,
  target_name text not null,
  reason text not null,
  details text not null,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.suspension_appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  display_name text not null,
  email text not null default '',
  contact_info text not null default '',
  role text not null check (role in ('client', 'provider')),
  message text not null check (char_length(message) between 20 and 3000),
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'resolved', 'dismissed')),
  admin_response text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists suspension_appeals_one_per_account
  on public.suspension_appeals (user_id);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.users(id) on delete cascade,
  admin_name text not null,
  action text not null check (char_length(btrim(action)) between 1 and 80),
  entity_type text not null check (entity_type in ('report', 'provider', 'user', 'booking', 'appeal', 'admin')),
  entity_id text not null,
  details text not null default '' check (char_length(details) <= 800),
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_logs_created_at_idx
  on public.admin_audit_logs (created_at desc);

create index if not exists admin_audit_logs_entity_idx
  on public.admin_audit_logs (entity_type, entity_id);

alter table public.admin_audit_logs enable row level security;

-- Enable Row Level Security across every table
alter table public.admins enable row level security;
alter table public.users enable row level security;
alter table public.providers enable row level security;
alter table public.provider_reviews enable row level security;
alter table public.bookings enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.calls enable row level security;
alter table public.call_candidates enable row level security;
alter table public.payment_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;
alter table public.swipes enable row level security;
alter table public.reports enable row level security;
alter table public.suspension_appeals enable row level security;

-- Core RLS Policies
create policy "admins_read" on public.admins for select using (auth.uid() = user_id or public.is_admin());
create policy "admins_manage" on public.admins for all using (public.is_admin()) with check (public.is_admin());

create policy "users_select_own_or_admin" on public.users for select using (auth.uid() = id or public.is_admin());
create policy "users_insert_self" on public.users for insert with check (auth.uid() = id and is_verified = false and account_status = 'active');
create policy "users_update_self_or_admin" on public.users for update using (auth.uid() = id or public.is_admin()) with check (auth.uid() = id or public.is_admin());
create policy "users_delete_admin" on public.users for delete using (public.is_admin());

create table if not exists public.provider_payout_accounts (
  id text primary key,
  provider_id text not null references public.providers(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  mpesa_phone text not null,
  account_name text not null,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_provider_payout_account unique (provider_id)
);

alter table public.provider_payout_accounts enable row level security;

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
      select 1 from unnest(coalesce(p.languages, '{}')) as lang
      where char_length(trim(lang)) > 0
    )
    and exists (
      select 1 from unnest(coalesce(p.boundaries, '{}')) as bnd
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
    '', 'Not available', 'Inactive · Complete profile', 'Profile incomplete'
  ) then
    new.is_online := true;
    new.availability_label := 'Available now';
  elsif coalesce(new.availability_label, '') in (
    '', 'Not available', 'Inactive · Complete profile', 'Profile incomplete', 'Account suspended'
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
    update public.providers set updated_at = now() where id = target_provider_id;
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function public.sync_provider_visibility_on_payout() from public, anon, authenticated;

drop trigger if exists payout_accounts_sync_provider_visibility on public.provider_payout_accounts;
create trigger payout_accounts_sync_provider_visibility
  after insert or update or delete on public.provider_payout_accounts
  for each row execute function public.sync_provider_visibility_on_payout();

create policy "providers_read_active" on public.providers for select using (
  auth.role() = 'authenticated'
  and (
    owner_uid = auth.uid()
    or public.is_admin()
    or (account_status = 'active' and public.is_provider_profile_complete(providers))
  )
);
create policy "providers_insert_owner" on public.providers for insert with check (auth.uid() = owner_uid and verification_status = 'pending' and is_featured = false);
create policy "providers_update_owner_or_admin" on public.providers for update using (auth.uid() = owner_uid or public.is_admin());
create policy "providers_delete_admin" on public.providers for delete using (public.is_admin());

-- Atomic provider profile view increment callable by any signed-in client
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
  update public.providers
  set profile_views = profile_views + 1,
      updated_at = now()
  where id = p_provider_id;
end;
$$;

-- Automatic provider rating & review_count sync when a verified review is added
create or replace function public.sync_provider_rating_on_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.providers
  set review_count = (
        select count(*)::integer from public.provider_reviews
        where provider_id = new.provider_id and verified_booking = true
      ),
      rating = coalesce((
        select round(avg(rating)::numeric, 2) from public.provider_reviews
        where provider_id = new.provider_id and verified_booking = true
      ), 0),
      updated_at = now()
  where id = new.provider_id;
  return new;
end;
$$;

drop trigger if exists trg_sync_provider_rating on public.provider_reviews;
create trigger trg_sync_provider_rating
after insert on public.provider_reviews
for each row execute function public.sync_provider_rating_on_review();

create policy "reviews_read" on public.provider_reviews for select using (auth.role() = 'authenticated' and verified_booking = true);
create policy "reviews_insert" on public.provider_reviews for insert with check (
  auth.uid() = client_id
  and char_length(btrim(comment)) between 1 and 800
  and rating between 1 and 5
  and (
    exists (
      select 1
      from public.bookings b
      where b.client_id = auth.uid()
        and b.provider_id = provider_reviews.provider_id
        and (b.status = 'completed' or b.escrow_status = 'released')
    )
    or exists (
      select 1
      from public.payment_requests pr
      where pr.client_id = auth.uid()
        and pr.provider_id = provider_reviews.provider_id
        and pr.status = 'released'
    )
  )
);
create policy "reviews_admin_manage" on public.provider_reviews for all using (public.is_admin()) with check (public.is_admin());

create policy "bookings_participant_or_admin" on public.bookings for select using (auth.uid() = client_id or auth.uid() = provider_owner_uid or public.is_admin());
create policy "bookings_insert_client" on public.bookings for insert with check (
  auth.uid() = client_id
  and status = 'pending'
  and exists (
    select 1 from public.providers pr
    where pr.id = provider_id
      and pr.account_status = 'active'
      and public.is_provider_profile_complete(pr)
  )
);
create policy "bookings_update_participant_or_admin" on public.bookings for update using (auth.uid() = client_id or auth.uid() = provider_owner_uid or public.is_admin());
create policy "bookings_delete_admin" on public.bookings for delete using (public.is_admin());

create policy "conversations_participant_or_admin" on public.conversations for select using (auth.uid() = client_id or auth.uid() = provider_owner_uid or public.is_admin());
create policy "conversations_insert_participant" on public.conversations for insert with check (
  auth.uid() = provider_owner_uid
  or (
    auth.uid() = client_id
    and exists (
      select 1 from public.providers pr
      where pr.id = provider_id
        and pr.account_status = 'active'
        and public.is_provider_profile_complete(pr)
    )
  )
);
create policy "conversations_update_participant_or_admin" on public.conversations for update using (auth.uid() = client_id or auth.uid() = provider_owner_uid or public.is_admin());
create policy "conversations_delete_admin" on public.conversations for delete using (public.is_admin());

create policy "messages_participant_or_admin" on public.messages for select using (
  public.is_admin() or exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (c.client_id = auth.uid() or c.provider_owner_uid = auth.uid())
  )
);
create policy "messages_insert_participant" on public.messages for insert with check (
  auth.uid() = sender_id and exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.is_blocked = false and (c.client_id = auth.uid() or c.provider_owner_uid = auth.uid())
  )
);
create policy "messages_update_read" on public.messages for update using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (c.client_id = auth.uid() or c.provider_owner_uid = auth.uid())
  )
);
create policy "messages_delete_admin" on public.messages for delete using (public.is_admin());

create policy "calls_participant" on public.calls for all using (auth.uid() = caller_id or auth.uid() = callee_id) with check (auth.uid() = caller_id or auth.uid() = callee_id);
create policy "candidates_participant" on public.call_candidates for all using (
  exists (
    select 1 from public.calls cl
    where cl.id = call_id and (cl.caller_id = auth.uid() or cl.callee_id = auth.uid())
  )
);

create policy "payments_participant_or_admin" on public.payment_requests for select using (auth.uid() = client_id or auth.uid() = provider_owner_uid or public.is_admin());
create policy "payments_insert_provider" on public.payment_requests for insert with check (auth.uid() = provider_owner_uid and status = 'requested');
create policy "payments_update_participant_or_admin" on public.payment_requests for update using (auth.uid() = client_id or auth.uid() = provider_owner_uid or public.is_admin());
create policy "payments_delete_admin" on public.payment_requests for delete using (public.is_admin());

create policy "notifications_recipient_or_admin" on public.notifications for select using (auth.uid() = recipient_id or public.is_admin());
create policy "notifications_insert_sender" on public.notifications for insert with check (auth.uid() = sender_id);
create policy "notifications_update_recipient" on public.notifications for update using (auth.uid() = recipient_id or public.is_admin());
create policy "notifications_delete_admin" on public.notifications for delete using (public.is_admin());

create policy "push_tokens_select_own" on public.push_tokens for select to authenticated using (auth.uid() = user_id);
create policy "push_tokens_insert_own" on public.push_tokens for insert to authenticated with check (auth.uid() = user_id);
create policy "push_tokens_update_own" on public.push_tokens for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "push_tokens_delete_own" on public.push_tokens for delete to authenticated using (auth.uid() = user_id);

create policy "swipes_owner" on public.swipes for all using (auth.uid() = client_id or public.is_admin()) with check (auth.uid() = client_id);

create policy "reports_read_own_or_admin" on public.reports for select using (auth.uid() = reporter_id or public.is_admin());
create policy "reports_insert_reporter" on public.reports for insert with check (
  auth.uid() = reporter_id
  and status = 'open'
  and char_length(btrim(reason)) between 1 and 160
  and char_length(coalesce(details, '')) <= 1000
);
create policy "reports_admin_update_delete" on public.reports for all using (public.is_admin()) with check (public.is_admin());

create policy "admin_audit_logs_select_admin" on public.admin_audit_logs
  for select using (public.is_admin());
create policy "admin_audit_logs_insert_admin" on public.admin_audit_logs
  for insert with check (public.is_admin() and auth.uid() = admin_id);

create policy "suspension_appeals_read_own_or_admin" on public.suspension_appeals
  for select using (auth.uid() = user_id or public.is_admin());
create policy "suspension_appeals_insert_own" on public.suspension_appeals
  for insert with check (auth.uid() = user_id and status = 'submitted' and admin_response = '');
create policy "suspension_appeals_admin_update" on public.suspension_appeals
  for update using (public.is_admin()) with check (public.is_admin());

-- Immediate suspension enforcement for all authenticated app activity.
create or replace function public.is_active_account()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.users u
      where u.id = auth.uid()
        and u.account_status = 'active'
        and not exists (
          select 1 from public.providers p
          where p.owner_uid = u.id and p.account_status = 'suspended'
        )
    );
$$;
grant execute on function public.is_active_account() to authenticated;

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
create trigger users_protect_account_status before update of account_status on public.users
for each row execute function public.prevent_self_account_status_change();
drop trigger if exists providers_protect_account_status on public.providers;
create trigger providers_protect_account_status before update of account_status on public.providers
for each row execute function public.prevent_self_account_status_change();

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'admins', 'provider_reviews', 'bookings', 'conversations', 'messages', 'calls',
    'call_candidates', 'payment_requests', 'notifications', 'swipes', 'reports'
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
create policy users_suspended_update_lock on public.users as restrictive for update to authenticated
using (public.is_active_account() or public.is_admin())
with check (public.is_active_account() or public.is_admin());
drop policy if exists providers_suspended_insert_lock on public.providers;
create policy providers_suspended_insert_lock on public.providers as restrictive for insert to authenticated
with check (public.is_active_account() or public.is_admin());
drop policy if exists providers_suspended_update_lock on public.providers;
create policy providers_suspended_update_lock on public.providers as restrictive for update to authenticated
using (public.is_active_account() or public.is_admin())
with check (public.is_active_account() or public.is_admin());
drop policy if exists providers_suspended_delete_lock on public.providers;
create policy providers_suspended_delete_lock on public.providers as restrictive for delete to authenticated
using (public.is_active_account() or public.is_admin());

drop policy if exists suspended_chat_media_activity_lock on storage.objects;
create policy suspended_chat_media_activity_lock on storage.objects as restrictive for all to authenticated
using (bucket_id <> 'chat-media' or public.is_active_account() or public.is_admin())
with check (bucket_id <> 'chat-media' or public.is_active_account() or public.is_admin());
drop policy if exists suspended_provider_photo_write_lock on storage.objects;
create policy suspended_provider_photo_write_lock on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin());
drop policy if exists suspended_provider_photo_update_lock on storage.objects;
create policy suspended_provider_photo_update_lock on storage.objects as restrictive for update to authenticated
using (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin())
with check (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin());
drop policy if exists suspended_provider_photo_delete_lock on storage.objects;
create policy suspended_provider_photo_delete_lock on storage.objects as restrictive for delete to authenticated
using (bucket_id <> 'provider-photos' or public.is_active_account() or public.is_admin());

create or replace function public.increment_provider_views(p_provider_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.is_active_account() and not public.is_admin() then raise exception 'Account suspended'; end if;
  update public.providers
  set profile_views = profile_views + 1,
      updated_at = now()
  where id = p_provider_id
    and account_status = 'active'
    and public.is_provider_profile_complete(providers);
end;
$$;

create or replace function public.get_chat_last_seen(target_user_id uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select u.last_seen_at from public.users u
  where u.id = target_user_id
    and (public.is_active_account() or public.is_admin())
    and coalesce((u.privacy ->> 'hideLastSeen')::boolean, false) = false
    and exists (
      select 1 from public.conversations c
      where ((c.client_id = auth.uid() and c.provider_owner_uid = target_user_id)
         or (c.provider_owner_uid = auth.uid() and c.client_id = target_user_id))
        and c.is_blocked = false
    );
$$;
grant execute on function public.get_chat_last_seen(uuid) to authenticated;

-- Storage buckets for photos & chat media (1 GB free on Supabase)
insert into storage.buckets (id, name, public)
values ('provider-photos', 'provider-photos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('chat-media', 'chat-media', false)
on conflict (id) do nothing;

-- Storage access policies
create policy "provider_photos_public_read" on storage.objects
  for select using (bucket_id = 'provider-photos');
create policy "provider_photos_auth_upload" on storage.objects
  for insert with check (bucket_id = 'provider-photos' and auth.role() = 'authenticated');
create policy "provider_photos_owner_delete" on storage.objects
  for delete using (bucket_id = 'provider-photos' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "chat_media_participant_read" on storage.objects
  for select using (
    bucket_id = 'chat-media' and (
      public.is_admin() or exists (
        select 1 from public.conversations c
        where c.id = (storage.foldername(name))[1]
          and (c.client_id = auth.uid() or c.provider_owner_uid = auth.uid())
      )
    )
  );
create policy "chat_media_participant_upload" on storage.objects
  for insert with check (
    bucket_id = 'chat-media' and auth.role() = 'authenticated' and exists (
      select 1 from public.conversations c
      where c.id = (storage.foldername(name))[1]
        and c.is_blocked = false
        and (c.client_id = auth.uid() or c.provider_owner_uid = auth.uid())
    )
  );

-- Enable Realtime on live tables
alter publication supabase_realtime add table
  public.providers,
  public.bookings,
  public.conversations,
  public.messages,
  public.calls,
  public.call_candidates,
  public.payment_requests,
  public.notifications,
  public.reports,
  public.suspension_appeals;

-- Grant schema and table access to anon, authenticated, and service_role
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all routines in schema public to anon, authenticated, service_role;

alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on routines to anon, authenticated, service_role;

create or replace function public.send_cherry_message_push()
returns trigger
language plpgsql
security definer
set search_path = public, net
as $$
declare
  recipient_uid uuid;
  sender_label text;
  message_preview text;
  device record;
begin
  if new.sender_role = 'system' then
    return new;
  end if;

  select
    case when new.sender_id = c.client_id then c.provider_owner_uid else c.client_id end,
    case when new.sender_id = c.client_id then c.client_name else c.provider_name end
  into recipient_uid, sender_label
  from public.conversations c
  where c.id = new.conversation_id and c.is_blocked = false;

  if recipient_uid is null then
    return new;
  end if;

  message_preview := case
    when new.message_type = 'image' then 'Sent a photo'
    when new.message_type = 'video_note' then 'Sent a video message'
    when new.message_type = 'payment_request' then 'Sent a payment request'
    when new.message_type = 'system' then 'Sent an update'
    else left(coalesce(nullif(trim(new.text), ''), 'New message'), 180)
  end;

  for device in select expo_push_token from public.push_tokens where user_id = recipient_uid loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', device.expo_push_token,
        'title', coalesce(nullif(sender_label, ''), 'Cherry'),
        'body', message_preview,
        'sound', 'default',
        'priority', 'high',
        'channelId', 'messages_v2',
        'data', jsonb_build_object('type', 'message', 'conversationId', new.conversation_id)
      ),
      timeout_milliseconds := 5000
    );
  end loop;

  return new;
end;
$$;

revoke all on function public.send_cherry_message_push() from public, anon, authenticated;

drop trigger if exists cherry_message_push_after_insert on public.messages;
create trigger cherry_message_push_after_insert
  after insert on public.messages
  for each row execute function public.send_cherry_message_push();

create or replace function public.send_cherry_call_push()
returns trigger
language plpgsql
security definer
set search_path = public, net
as $$
declare
  device record;
begin
  if new.status <> 'ringing' then
    return new;
  end if;

  for device in select expo_push_token from public.push_tokens where user_id = new.callee_id loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', device.expo_push_token,
        'title', case when new.mode = 'video' then 'Incoming video call' else 'Incoming voice call' end,
        'body', coalesce(nullif(new.caller_name, ''), 'Cherry contact') || ' is calling you',
        'sound', 'cherry_ringtone.wav',
        'priority', 'high',
        'ttl', 45,
        'channelId', 'calls_v5',
        'data', jsonb_build_object(
          'type', 'call',
          'callId', new.id,
          'conversationId', new.conversation_id
        )
      ),
      timeout_milliseconds := 5000
    );
  end loop;

  return new;
end;
$$;

revoke all on function public.send_cherry_call_push() from public, anon, authenticated;

drop trigger if exists cherry_call_push_after_insert on public.calls;
create trigger cherry_call_push_after_insert
  after insert on public.calls
  for each row execute function public.send_cherry_call_push();

create or replace function public.send_cherry_call_status_push()
returns trigger
language plpgsql
security definer
set search_path = public, net
as $$
declare
  device record;
  recipient_uid uuid;
  push_title text;
  push_body text;
begin
  if old.status <> 'ringing' then
    return new;
  end if;

  if new.status = 'connected' then
    recipient_uid := new.caller_id;
    push_title := 'Call answered';
    push_body := coalesce(nullif(new.callee_name, ''), 'Your contact') || ' answered your call';
  elsif new.status = 'rejected' then
    recipient_uid := new.caller_id;
    push_title := 'Call declined';
    push_body := coalesce(nullif(new.callee_name, ''), 'Your contact') || ' declined your call';
  elsif new.status = 'ended' then
    recipient_uid := new.callee_id;
    push_title := 'Missed call';
    push_body := coalesce(nullif(new.caller_name, ''), 'Your contact') || ' tried to call you';
  else
    return new;
  end if;

  for device in select expo_push_token from public.push_tokens where user_id = recipient_uid loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', device.expo_push_token,
        'title', push_title,
        'body', push_body,
        'sound', 'cherry_ringtone.wav',
        'priority', 'high',
        'channelId', 'calls_v5',
        'data', jsonb_build_object(
          'type', 'call_status',
          'callId', new.id,
          'conversationId', new.conversation_id,
          'status', new.status
        )
      ),
      timeout_milliseconds := 5000
    );
  end loop;

  return new;
end;
$$;

revoke all on function public.send_cherry_call_status_push() from public, anon, authenticated;

drop trigger if exists cherry_call_status_push_after_update on public.calls;
create trigger cherry_call_status_push_after_update
  after update of status on public.calls
  for each row
  when (old.status is distinct from new.status)
  execute function public.send_cherry_call_status_push();

create or replace function public.send_cherry_notification_push()
returns trigger
language plpgsql
security definer
set search_path = public, net
as $$
declare
  device record;
begin
  if new.type in ('message', 'call', 'call_status') then
    return new;
  end if;

  for device in
    select expo_push_token from public.push_tokens where user_id = new.recipient_id
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', device.expo_push_token,
        'title', coalesce(nullif(trim(new.title), ''), 'Cherry'),
        'body', left(coalesce(nullif(trim(new.body), ''), 'You have a new update.'), 220),
        'sound', 'default',
        'priority', 'high',
        'channelId', 'bookings_v2',
        'data', jsonb_build_object(
          'type', new.type,
          'notificationId', new.id,
          'bookingId', new.related_booking_id,
          'conversationId', new.related_conversation_id
        )
      ),
      timeout_milliseconds := 5000
    );
  end loop;

  return new;
end;
$$;

revoke all on function public.send_cherry_notification_push() from public, anon, authenticated;

drop trigger if exists cherry_notification_push_after_insert on public.notifications;
create trigger cherry_notification_push_after_insert
  after insert on public.notifications
  for each row execute function public.send_cherry_notification_push();

