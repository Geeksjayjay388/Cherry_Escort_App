-- Harden escrow & M-Pesa transaction integrity so cancelled/unverified payments
-- can never be marked as funded by a client, while both participants can see
-- accurate cancelled/failed attempt statuses in chat.

-- 1. Let both client and companion read payment_transactions linked to their payment_request
drop policy if exists "payment_tx_user_or_admin" on public.payment_transactions;
create policy "payment_tx_user_or_admin" on public.payment_transactions
  for select using (
    auth.uid() = user_id
    or public.is_admin()
    or exists (
      select 1 from public.payment_requests pr
      where pr.id = payment_request_id
        and (pr.client_id = auth.uid() or pr.provider_owner_uid = auth.uid())
    )
  );

-- 2. Block clients from updating payment_transactions directly (only service_role or admin)
drop policy if exists "payment_tx_update_admin_or_system" on public.payment_transactions;
create policy "payment_tx_update_admin_or_system" on public.payment_transactions
  for update using (public.is_admin())
  with check (public.is_admin());

-- 3. Restrict direct client inserts on payment_transactions to non-completed attempts
drop policy if exists "payment_tx_insert_user" on public.payment_transactions;
create policy "payment_tx_insert_user" on public.payment_transactions
  for insert with check (
    public.is_admin()
    or (auth.uid() = user_id and status in ('pending', 'failed', 'cancelled'))
  );

-- 4. Guard payment_requests state transitions via trigger
create or replace function public.enforce_payment_request_transitions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Edge Functions (service_role) and admins are trusted
  if auth.role() = 'service_role' or public.is_admin() then
    return new;
  end if;

  if new.status is distinct from old.status then
    -- Only verified server-side payment verification (service_role) may fund escrow
    if new.status = 'held_in_escrow' then
      raise exception 'Escrow can only be funded after verified M-Pesa confirmation.';
    end if;

    -- Client may decline an unpaid request
    if old.status = 'requested' and new.status = 'declined' and auth.uid() = old.client_id then
      return new;
    end if;

    -- Only the client may release genuinely held escrow funds
    if old.status = 'held_in_escrow' and new.status = 'released' and auth.uid() = old.client_id then
      return new;
    end if;

    raise exception 'Invalid escrow status transition from % to %.', old.status, new.status;
  end if;

  return new;
end;
$$;

drop trigger if exists payment_requests_enforce_transitions on public.payment_requests;
create trigger payment_requests_enforce_transitions
  before update on public.payment_requests
  for each row execute function public.enforce_payment_request_transitions();

notify pgrst, 'reload schema';
