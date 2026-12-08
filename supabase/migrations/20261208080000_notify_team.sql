-- Team emails: each admin can switch off emails about holds and bookings made by other admins.
alter table public.admins add column if not exists notify_team boolean not null default true;
grant update (notify_team) on table public.admins to authenticated;
