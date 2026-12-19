-- Deliver mobile push notifications for messages, calls, bookings, payments,
-- and all other alerts while the app is backgrounded or completely closed.
-- Uses FCM-backed Expo Push API via pg_net (independent of JS background tasks).

create extension if not exists pg_net;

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

  for device in
    select expo_push_token
    from public.push_tokens
    where user_id = new.callee_id
  loop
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

  for device in
    select expo_push_token from public.push_tokens where user_id = recipient_uid
  loop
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

-- Push booking, payment/escrow, dispute, verification, and system notifications
-- even when the recipient app is completely closed. Skip types already sent by
-- the messages and calls triggers to avoid duplicate alerts.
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

notify pgrst, 'reload schema';
