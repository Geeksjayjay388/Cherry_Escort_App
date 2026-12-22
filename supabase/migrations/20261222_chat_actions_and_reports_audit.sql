-- Cherry: Per-user chat clear/delete actions, optional report details validation, and immutable admin audit logs

-- 1. Per-user clear/delete timestamps on conversations so clearing or deleting a chat
-- persists across devices & restarts while preserving Trust & Safety evidence for the other party.
alter table public.conversations
  add column if not exists cleared_by_client_at timestamptz,
  add column if not exists cleared_by_provider_at timestamptz,
  add column if not exists hidden_by_client_at timestamptz,
  add column if not exists hidden_by_provider_at timestamptz;

create or replace function public.clear_conversation_messages(p_conversation_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_conv
  from public.conversations
  where id = p_conversation_id;

  if not found then
    return false;
  end if;

  if v_conv.client_id = v_uid then
    update public.conversations
    set cleared_by_client_at = now(),
        unread_by_client = 0,
        updated_at = updated_at
    where id = p_conversation_id;
    return true;
  elsif v_conv.provider_owner_uid = v_uid then
    update public.conversations
    set cleared_by_provider_at = now(),
        unread_by_provider = 0,
        updated_at = updated_at
    where id = p_conversation_id;
    return true;
  end if;

  raise exception 'Not authorized to clear this conversation';
end;
$$;

create or replace function public.delete_conversation_for_me(p_conversation_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.conversations%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_conv
  from public.conversations
  where id = p_conversation_id;

  if not found then
    return false;
  end if;

  if v_conv.client_id = v_uid then
    update public.conversations
    set cleared_by_client_at = now(),
        hidden_by_client_at = now(),
        unread_by_client = 0,
        updated_at = updated_at
    where id = p_conversation_id;
    return true;
  elsif v_conv.provider_owner_uid = v_uid then
    update public.conversations
    set cleared_by_provider_at = now(),
        hidden_by_provider_at = now(),
        unread_by_provider = 0,
        updated_at = updated_at
    where id = p_conversation_id;
    return true;
  end if;

  raise exception 'Not authorized to delete this conversation';
end;
$$;

revoke all on function public.clear_conversation_messages(text) from public, anon;
grant execute on function public.clear_conversation_messages(text) to authenticated;

revoke all on function public.delete_conversation_for_me(text) from public, anon;
grant execute on function public.delete_conversation_for_me(text) to authenticated;

-- 2. Harden report insert rules while keeping optional description supported cleanly
drop policy if exists "reports_insert_reporter" on public.reports;
create policy "reports_insert_reporter" on public.reports
  for insert
  with check (
    auth.uid() = reporter_id
    and status = 'open'
    and char_length(btrim(reason)) between 1 and 160
    and char_length(coalesce(details, '')) <= 1000
  );

-- 3. Immutable admin audit log for moderation and account actions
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

drop policy if exists "admin_audit_logs_select_admin" on public.admin_audit_logs;
create policy "admin_audit_logs_select_admin" on public.admin_audit_logs
  for select using (public.is_admin());

drop policy if exists "admin_audit_logs_insert_admin" on public.admin_audit_logs;
create policy "admin_audit_logs_insert_admin" on public.admin_audit_logs
  for insert with check (public.is_admin() and auth.uid() = admin_id);
