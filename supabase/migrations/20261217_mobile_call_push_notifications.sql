-- Deliver incoming call alerts while the recipient app is backgrounded or closed.
-- Requires 20261214_mobile_push_notifications.sql for pg_net and push_tokens.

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
        'channelId', 'calls_v4',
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
        'channelId', 'calls_v4',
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
