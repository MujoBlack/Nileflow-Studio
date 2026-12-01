-- Studio holds belong to the admin who made them: only that admin may change or remove a hold.
-- A hold's email is the email of the admin who created it (see ReservePanel).
create or replace function public.can_edit_booking(row_payment text, row_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
    and (row_payment <> 'admin_hold'
         or lower(coalesce(row_email, '')) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

drop policy if exists "admins update bookings" on public.bookings;
create policy "admins update bookings" on public.bookings
  for update to authenticated
  using (public.can_edit_booking(payment, email))
  with check (public.can_edit_booking(payment, email));

drop policy if exists "admins delete bookings" on public.bookings;
create policy "admins delete bookings" on public.bookings
  for delete to authenticated
  using (public.can_edit_booking(payment, email));
