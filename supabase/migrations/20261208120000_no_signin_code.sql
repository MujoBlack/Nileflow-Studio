-- Calvin 2026-12-08: drop the 6-digit email code for owners (admins found the extra step annoying).
-- Any admin signs in with email + password again; owners keep invites (is_owner()).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
