-- Nile Flow House: bookings
-- Customers never read this table directly. Bookings are created by the
-- create-booking edge function (service role); the site only sees which
-- hours are taken, through public.taken_slots().

create extension if not exists btree_gist with schema extensions;

create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  ref           text not null unique,
  manage_key    text not null default encode(extensions.gen_random_bytes(12), 'hex'),
  session_id    text not null,
  session_name  text not null,
  day           date not null,
  start_hour    int  not null check (start_hour between 0 and 23),
  hours         int  not null check (hours between 1 and 12),
  extras        text[] not null default '{}',
  total_chf     int  not null check (total_chf >= 0),
  status        text not null default 'requested'
                check (status in ('requested', 'confirmed', 'cancelled', 'completed')),
  payment       text not null default 'on_site'
                check (payment in ('on_site', 'paid_cash', 'paid_twint', 'admin_hold')),
  name          text not null,
  email         text not null,
  phone         text not null,
  project       text,
  first_time    text,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- two live bookings can never overlap, even if sent at the same second
  constraint bookings_no_overlap exclude using gist (
    day with =,
    int4range(start_hour, start_hour + hours) with &&
  ) where (status in ('requested', 'confirmed'))
);

create index bookings_day_idx on public.bookings (day);

alter table public.bookings enable row level security;

-- Admins: studio team members who can sign in to /admin
create table public.admins (
  email      text primary key,
  name       text,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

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

create policy "admins read bookings" on public.bookings
  for select to authenticated using (public.is_admin());
create policy "admins update bookings" on public.bookings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins insert bookings" on public.bookings
  for insert to authenticated with check (public.is_admin());
create policy "admins read admins" on public.admins
  for select to authenticated using (public.is_admin());

-- Public availability: only day + hours, no customer data
create or replace function public.taken_slots(from_day date, to_day date)
returns table (day date, start_hour int, hours int)
language sql
stable
security definer
set search_path = public
as $$
  select b.day, b.start_hour, b.hours
  from public.bookings b
  where b.day between from_day and least(to_day, from_day + 120)
    and b.status in ('requested', 'confirmed');
$$;

revoke all on function public.taken_slots(date, date) from public;
grant execute on function public.taken_slots(date, date) to anon, authenticated;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

-- New projects don't grant table access to API roles by default
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.bookings, public.admins to service_role;
grant select, insert, update on table public.bookings to authenticated;
grant select on table public.admins to authenticated;
