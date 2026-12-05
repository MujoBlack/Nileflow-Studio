-- Nile Flow House: Team and password, round two
-- * admins get a role (owner/admin), a hold colour, a phone and their own email settings
-- * owners must confirm a sign-in with a 6-digit email code (checked here, not only in the app)
-- * activity_log: who added, moved, cancelled, paid or removed what
-- Safe to run more than once.

-- 1. Profile, role and email settings ----------------------------------------
alter table public.admins add column if not exists role text not null default 'admin';
alter table public.admins drop constraint if exists admins_role_check;
alter table public.admins add constraint admins_role_check check (role in ('owner', 'admin'));
alter table public.admins add column if not exists color text;
alter table public.admins add column if not exists phone text;
alter table public.admins add column if not exists notify_bookings boolean not null default false;
alter table public.admins add column if not exists notify_quotes boolean not null default false;

-- Each admin may edit their own profile and email settings, never their role.
drop policy if exists "admins update own profile" on public.admins;
create policy "admins update own profile" on public.admins
  for update to authenticated
  using (public.is_admin() and lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
revoke update on table public.admins from authenticated;
grant update (name, color, phone, notify_bookings, notify_quotes) on table public.admins to authenticated;

-- 2. Email code for owners ----------------------------------------------------
-- A signed-in session counts for an owner only when it was confirmed by email
-- (6-digit code, email link, password reset link or invite link).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and (
        a.role <> 'owner'
        or exists (
          select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) m
          where m ->> 'method' in ('otp', 'magiclink', 'recovery', 'invite', 'email/signup')
        )
      )
  );
$$;

-- Asked right after the password step: does this account need the email code?
create or replace function public.admin_needs_code()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and role = 'owner'
  ) and not public.is_admin();
$$;
revoke all on function public.admin_needs_code() from public;
grant execute on function public.admin_needs_code() to authenticated;

-- Used by the admin-invite edge function.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() and exists (
    select 1 from public.admins
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and role = 'owner'
  );
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

-- 3. Activity log -------------------------------------------------------------
create table if not exists public.activity_log (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  actor   text not null,          -- admin's name, or "Website"
  email   text,                   -- admin's email (null for the website)
  action  text not null,          -- added, moved, cancelled, paid, removed, banned, ...
  summary text not null,
  ref     text
);
create index if not exists activity_log_at_idx on public.activity_log (at desc);
alter table public.activity_log enable row level security;
drop policy if exists "admins read activity" on public.activity_log;
create policy "admins read activity" on public.activity_log
  for select to authenticated using (public.is_admin());
grant select on table public.activity_log to authenticated;
grant all on table public.activity_log to service_role;

create or replace function public.log_actor(out actor text, out actor_email text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  actor_email := nullif(auth.jwt() ->> 'email', '');
  if actor_email is null then
    actor := 'Website';
  else
    select coalesce(nullif(trim(name), ''), split_part(email, '@', 1)) into actor
    from public.admins where lower(email) = lower(actor_email);
    actor := coalesce(actor, split_part(actor_email, '@', 1));
  end if;
end;
$$;

create or replace function public.log_booking_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who record;
  r public.bookings;
  hold boolean;
  what text;
  slot text;
  act text;
  msg text;
begin
  select * into who from public.log_actor();
  r := case when tg_op = 'DELETE' then old else new end;
  hold := r.payment = 'admin_hold';
  what := case when hold then coalesce(nullif(r.project, ''), 'Studio hold') else r.name || ' (' || r.session_name || ')' end;
  slot := to_char(r.day, 'Dy FMDD Mon') || ', ' || lpad(r.start_hour::text, 2, '0') || ':00–' || lpad((r.start_hour + r.hours)::text, 2, '0') || ':00';

  if tg_op = 'INSERT' then
    act := 'added';
    msg := case when who.actor = 'Website' then 'Booked online: ' || what || ', ' || slot
                when hold then 'Held ' || slot || ': ' || what
                else 'Added ' || what || ', ' || slot end;
  elsif tg_op = 'DELETE' then
    act := 'removed';
    msg := 'Removed ' || case when hold then 'hold ' else 'booking ' end || what || ', ' || slot;
  else
    if new.status is distinct from old.status then
      act := new.status;
      msg := case new.status
        when 'cancelled' then 'Cancelled '
        when 'no_show' then 'Marked no-show: '
        when 'completed' then 'Marked done: '
        else 'Set ' || new.status || ': ' end || what || ', ' || slot;
    elsif new.payment is distinct from old.payment then
      act := 'paid';
      msg := case new.payment
        when 'paid_cash' then 'Marked paid in cash: '
        when 'paid_twint' then 'Marked paid by TWINT: '
        else 'Marked not paid: ' end || what || ' (CHF ' || new.total_chf || ')';
    elsif (new.day, new.start_hour, new.hours) is distinct from (old.day, old.start_hour, old.hours) then
      act := 'moved';
      msg := 'Moved ' || what || ' from ' || to_char(old.day, 'Dy FMDD Mon') || ' ' || lpad(old.start_hour::text, 2, '0') || ':00 to ' || slot;
    elsif new.notes is distinct from old.notes then
      act := 'note';
      msg := 'Edited the note on ' || what;
    else
      return null;
    end if;
  end if;

  insert into public.activity_log (actor, email, action, summary, ref)
  values (who.actor, who.actor_email, act, msg, r.ref);
  return null;
end;
$$;

drop trigger if exists bookings_activity on public.bookings;
create trigger bookings_activity after insert or update or delete on public.bookings
  for each row execute function public.log_booking_change();

create or replace function public.log_other_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who record;
  act text;
  msg text;
  ref text;
begin
  select * into who from public.log_actor();
  if tg_table_name = 'blocked_contacts' then
    if tg_op = 'INSERT' then
      act := 'banned'; msg := 'Banned ' || coalesce(new.email, new.phone) || coalesce(' (' || nullif(new.reason, '') || ')', '');
    elsif tg_op = 'DELETE' then
      act := 'unbanned'; msg := 'Unbanned ' || coalesce(old.email, old.phone);
    else
      return null;
    end if;
  elsif tg_table_name = 'quotes' then
    if tg_op = 'INSERT' then
      act := 'quote'; msg := 'New quote request from ' || new.name || coalesce(' (' || new.service || ')', ''); ref := new.ref;
    elsif new.status is distinct from old.status then
      act := 'quote'; msg := 'Marked quote from ' || new.name || ' as ' || new.status; ref := new.ref;
    else
      return null;
    end if;
  end if;
  insert into public.activity_log (actor, email, action, summary, ref) values (who.actor, who.actor_email, act, msg, ref);
  return null;
end;
$$;

drop trigger if exists blocked_activity on public.blocked_contacts;
create trigger blocked_activity after insert or delete on public.blocked_contacts
  for each row execute function public.log_other_change();
drop trigger if exists quotes_activity on public.quotes;
create trigger quotes_activity after insert or update on public.quotes
  for each row execute function public.log_other_change();
-- (invites are logged by the admin-invite edge function, which knows who sent them)

revoke all on function public.log_actor() from public;
revoke all on function public.log_booking_change() from public;
revoke all on function public.log_other_change() from public;
