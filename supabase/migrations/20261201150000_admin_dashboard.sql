-- Nile Flow House: data for the full studio admin dashboard
-- * quotes: "Ask about a project" requests (written by the create-quote edge function)
-- * blocked_contacts: customers the studio has banned (checked by create-booking and create-quote)

create table public.quotes (
  id          uuid primary key default gen_random_uuid(),
  ref         text not null unique,
  service     text,
  name        text not null,
  email       text not null,
  phone       text,
  amount      text,
  deadline    date,
  files_link  text,
  references_ text,
  budget      text,
  message     text,
  status      text not null default 'new' check (status in ('new', 'replied', 'won', 'archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index quotes_created_idx on public.quotes (created_at desc);
alter table public.quotes enable row level security;
create policy "admins read quotes" on public.quotes
  for select to authenticated using (public.is_admin());
create policy "admins update quotes" on public.quotes
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create trigger quotes_touch before update on public.quotes
  for each row execute function public.touch_updated_at();

create table public.blocked_contacts (
  id         uuid primary key default gen_random_uuid(),
  email      text,
  phone      text,
  reason     text,
  blocked_by text,
  created_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);
create unique index blocked_contacts_email_idx on public.blocked_contacts (lower(email)) where email is not null;
alter table public.blocked_contacts enable row level security;
create policy "admins manage blocked" on public.blocked_contacts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Admins may delete bookings they made by mistake (holds, hand-entered)
create policy "admins delete bookings" on public.bookings
  for delete to authenticated using (public.is_admin());

grant all on table public.quotes, public.blocked_contacts to service_role;
grant select, update on table public.quotes to authenticated;
grant select, insert, update, delete on table public.blocked_contacts to authenticated;
grant delete on table public.bookings to authenticated;
