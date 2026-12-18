-- Keep the client identity snapshot on conversations current so providers can
-- see the client avatar in their inbox without granting access to user profiles.

alter table public.conversations add column if not exists client_photo text;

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

-- Backfill conversations created before client photos were saved consistently.
update public.conversations c
set client_photo = case
      when coalesce(u.privacy ->> 'allowProfilePreviewToProviders', 'true') = 'false' then null
      else u.avatar_url
    end,
    client_name = u.display_name,
    client_initials = u.initials
from public.users u
where c.client_id = u.id
  and (
    c.client_photo is distinct from case
      when coalesce(u.privacy ->> 'allowProfilePreviewToProviders', 'true') = 'false' then null
      else u.avatar_url
    end
    or c.client_name is distinct from u.display_name
    or c.client_initials is distinct from u.initials
  );
