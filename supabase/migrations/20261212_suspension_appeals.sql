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

alter table public.suspension_appeals
  add column if not exists contact_info text not null default '';

alter table public.suspension_appeals enable row level security;

drop policy if exists "suspension_appeals_read_own_or_admin" on public.suspension_appeals;
create policy "suspension_appeals_read_own_or_admin" on public.suspension_appeals
  for select to authenticated using (auth.uid() = user_id or public.is_admin());

drop policy if exists "suspension_appeals_insert_own" on public.suspension_appeals;
create policy "suspension_appeals_insert_own" on public.suspension_appeals
  for insert to authenticated
  with check (auth.uid() = user_id and status = 'submitted' and admin_response = '');

drop policy if exists "suspension_appeals_admin_update" on public.suspension_appeals;
create policy "suspension_appeals_admin_update" on public.suspension_appeals
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update on public.suspension_appeals to authenticated;
grant usage on schema public to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'suspension_appeals'
  ) then
    alter publication supabase_realtime add table public.suspension_appeals;
  end if;
end;
$$;
