-- Allow verified reviews from clients who either completed a booking
-- OR released escrow funds for a chat payment request with that companion.
-- Run this migration in the Supabase SQL Editor.

drop policy if exists "reviews_insert" on public.provider_reviews;
create policy "reviews_insert"
on public.provider_reviews
for insert
with check (
  auth.uid() = client_id
  and char_length(btrim(comment)) between 1 and 800
  and rating between 1 and 5
  and (
    exists (
      select 1
      from public.bookings b
      where b.client_id = auth.uid()
        and b.provider_id = provider_reviews.provider_id
        and (b.status = 'completed' or b.escrow_status = 'released')
    )
    or exists (
      select 1
      from public.payment_requests pr
      where pr.client_id = auth.uid()
        and pr.provider_id = provider_reviews.provider_id
        and pr.status = 'released'
    )
  )
);
