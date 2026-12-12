-- Allow chat participants to see each other's last-seen time without granting
-- broad access to the users table or exposing it when privacy settings hide it.
alter table public.users
  add column if not exists last_seen_at timestamptz;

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
