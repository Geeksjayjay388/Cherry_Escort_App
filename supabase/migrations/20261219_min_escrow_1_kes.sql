-- Allow escrow payment requests starting from KSh 1 (useful for live M-Pesa testing)
alter table public.payment_requests
  drop constraint if exists payment_requests_amount_kes_check;

alter table public.payment_requests
  add constraint payment_requests_amount_kes_check check (amount_kes >= 1);
