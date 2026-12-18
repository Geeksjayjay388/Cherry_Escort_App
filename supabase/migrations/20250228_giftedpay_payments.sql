-- -----------------------------------------------------------------------------
-- CHERRY ESCORT APP - GIFTEDPAY M-PESA PAYMENTS & ESCROW MIGRATION
-- -----------------------------------------------------------------------------

-- 1. Payment Transactions Table (M-Pesa STK Pushes, Callbacks & Receipts)
create table if not exists public.payment_transactions (
  id text primary key,
  payment_request_id text references public.payment_requests(id) on delete set null,
  booking_id text references public.bookings(id) on delete set null,
  user_id uuid not null references public.users(id) on delete cascade,
  transaction_type text not null check (transaction_type in ('stk_push', 'payout', 'refund')),
  phone_number text not null,
  amount_kes integer not null check (amount_kes >= 1),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed', 'cancelled')),
  external_reference text,
  gifted_transaction_id text,
  mpesa_receipt_number text,
  metadata jsonb default '{}'::jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Provider Payout Accounts Table (M-Pesa Phone & Verification)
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

-- 3. Payment Disputes Table (Client & Provider Refund/Escrow Disputes)
create table if not exists public.payment_disputes (
  id text primary key,
  booking_id text references public.bookings(id) on delete set null,
  payment_request_id text references public.payment_requests(id) on delete set null,
  opened_by_id uuid not null references public.users(id) on delete cascade,
  opened_by_role text not null check (opened_by_role in ('client', 'provider')),
  reason text not null,
  details text not null,
  status text not null default 'open' check (status in ('open', 'under_review', 'refunded_to_client', 'released_to_provider', 'dismissed')),
  admin_notes text,
  resolution_actor_id uuid references public.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Indexes for Performance
create index if not exists idx_payment_tx_user_id on public.payment_transactions(user_id);
create index if not exists idx_payment_tx_booking_id on public.payment_transactions(booking_id);
create index if not exists idx_payment_tx_req_id on public.payment_transactions(payment_request_id);
create index if not exists idx_payment_tx_gifted_id on public.payment_transactions(gifted_transaction_id);
create index if not exists idx_payment_disputes_booking_id on public.payment_disputes(booking_id);
create index if not exists idx_payment_disputes_opened_by on public.payment_disputes(opened_by_id);

-- 5. Enable Row Level Security
alter table public.payment_transactions enable row level security;
alter table public.provider_payout_accounts enable row level security;
alter table public.payment_disputes enable row level security;

-- 6. RLS Policies for Payment Transactions
create policy "payment_tx_user_or_admin" on public.payment_transactions
  for select using (auth.uid() = user_id or public.is_admin());

create policy "payment_tx_insert_user" on public.payment_transactions
  for insert with check (auth.uid() = user_id or public.is_admin());

create policy "payment_tx_update_admin_or_system" on public.payment_transactions
  for update using (auth.uid() = user_id or public.is_admin());

-- 7. RLS Policies for Provider Payout Accounts
create policy "payout_account_owner_or_admin" on public.provider_payout_accounts
  for select using (auth.uid() = user_id or public.is_admin());

create policy "payout_account_insert_owner" on public.provider_payout_accounts
  for insert with check (auth.uid() = user_id or public.is_admin());

create policy "payout_account_update_owner_or_admin" on public.provider_payout_accounts
  for update using (auth.uid() = user_id or public.is_admin());

-- 8. RLS Policies for Payment Disputes
create policy "disputes_participant_or_admin" on public.payment_disputes
  for select using (auth.uid() = opened_by_id or public.is_admin());

create policy "disputes_insert_user" on public.payment_disputes
  for insert with check (auth.uid() = opened_by_id or public.is_admin());

create policy "disputes_update_admin" on public.payment_disputes
  for update using (public.is_admin());

-- 9. Realtime Publication Enablement
alter publication supabase_realtime add table public.payment_transactions;
alter publication supabase_realtime add table public.payment_disputes;
