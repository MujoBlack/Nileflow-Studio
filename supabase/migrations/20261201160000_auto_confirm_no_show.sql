-- Nile Flow House: bookings are confirmed automatically, and the team can mark no-shows.

alter table public.bookings alter column status set default 'confirmed';

alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('requested', 'confirmed', 'cancelled', 'completed', 'no_show'));

update public.bookings set status = 'confirmed' where status = 'requested';
