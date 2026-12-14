-- Native device registration and WhatsApp-style message push alerts.
-- Apply after the core Cherry schema has been installed.

create extension if not exists pg_net;

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, expo_push_token)
);

alter table public.push_tokens enable row level security;

drop policy if exists "push_tokens_select_own" on public.push_tokens;
create policy "push_tokens_select_own" on public.push_tokens
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "push_tokens_insert_own" on public.push_tokens;
create policy "push_tokens_insert_own" on public.push_tokens
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "push_tokens_update_own" on public.push_tokens;
create policy "push_tokens_update_own" on public.push_tokens
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "push_tokens_delete_own" on public.push_tokens;
create policy "push_tokens_delete_own" on public.push_tokens
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.push_tokens to authenticated;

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

  for device in
    select expo_push_token from public.push_tokens where user_id = recipient_uid
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', device.expo_push_token,
        'title', coalesce(nullif(sender_label, ''), 'Cherry'),
        'body', message_preview,
        'sound', 'default',
        'priority', 'high',
        'channelId', 'messages',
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
