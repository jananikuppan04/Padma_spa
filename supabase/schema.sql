-- PADMA SPA — production database schema (Customer & Owner Dual-App)
-- Run this entire file in the Supabase SQL Editor for a fresh setup.
-- For upgrading an existing database, run supabase/migrations/20261209_dual_app_upgrade.sql.

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

do $$ begin
  create type public.user_role as enum ('customer', 'staff', 'manager', 'owner');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.booking_status as enum (
    'pending', 'confirmed', 'checked_in', 'in_service', 'completed', 'cancelled', 'no_show'
  );
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  role public.user_role not null default 'customer',
  glow_points integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_settings (
  id integer primary key default 1 check (id = 1),
  studio_name text not null default 'Padma Spa',
  subtitle text not null default 'Bridal Studio',
  tagline text not null default 'Look & feel beautiful. The best service. The best styles.',
  phone text not null default '+91 95431 02039',
  whatsapp_number text not null default '919543102039',
  address text not null default '47, Puthupalayam, Playerpalayam, Kanchipuram, Tamil Nadu 631501',
  booking_notice text not null default 'Bridal & celebration inquiries open — share your program details',
  hero_image_url text not null default '/images/padma-bride.png',
  default_deposit_percent integer not null default 30 check (default_deposit_percent between 0 and 100),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  caption text not null default '',
  service_code text not null default 'bridal-signature',
  image_url text not null,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category text not null,
  description text not null default '',
  duration_minutes integer not null check (duration_minutes between 15 and 600),
  price numeric(10,2) not null check (price >= 0),
  price_min numeric(10,2),
  price_max numeric(10,2),
  image_url text,
  deposit_percent integer not null default 30 check (deposit_percent between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  role_title text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.staff_services (
  staff_id uuid not null references public.staff(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  primary key (staff_id, service_id)
);

-- ISO day of week: Monday=1 ... Sunday=7.
-- staff_id NULL means the studio-wide default schedule.
create table if not exists public.working_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references public.staff(id) on delete cascade,
  iso_day smallint not null check (iso_day between 1 and 7),
  opens_at time not null,
  closes_at time not null,
  is_closed boolean not null default false,
  unique nulls not distinct (staff_id, iso_day)
);

create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  reason text not null,
  staff_id uuid references public.staff(id) on delete cascade,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create unique index if not exists blocked_dates_unique_studio
  on public.blocked_dates(date) where staff_id is null;
create unique index if not exists blocked_dates_unique_staff
  on public.blocked_dates(date, staff_id) where staff_id is not null;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  phone text not null,
  email text,
  service_id uuid not null references public.services(id),
  staff_id uuid not null references public.staff(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  program_type text not null default 'Studio Visit',
  venue_type text not null default 'studio' check (venue_type in ('studio', 'on_location')),
  venue_address text,
  preferred_session text not null default 'Flexible / Discuss with Padma',
  price_range_label text,
  total_amount numeric(10,2) not null,
  deposit_amount numeric(10,2) not null default 0,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','paid','refunded','failed')),
  status public.booking_status not null default 'pending',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  constraint no_overlapping_staff_bookings
    exclude using gist (
      staff_id with =,
      tstzrange(starts_at, ends_at, '[)') with &&
    ) where (status in ('confirmed','checked_in','in_service'))
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash', 'upi', 'card', 'bank_transfer', 'razorpay')),
  payment_type text not null default 'settlement' check (payment_type in ('deposit', 'settlement', 'refund')),
  reference_note text,
  recorded_by uuid references public.profiles(id),
  recorded_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles(id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(coalesce(new.raw_user_meta_data->>'phone', ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Automatically assign newly created services to Padma (the single artist).
create or replace function public.link_service_to_padma()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.staff_services(staff_id, service_id)
  select st.id, new.id
  from public.staff st
  where st.code = 'padma-owner'
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_service_created_link_padma on public.services;
create trigger on_service_created_link_padma
  after insert on public.services
  for each row execute function public.link_service_to_padma();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('owner','manager')
  );
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists bookings_updated_at on public.bookings;
create trigger bookings_updated_at before update on public.bookings
for each row execute function public.set_updated_at();

drop trigger if exists services_updated_at on public.services;
create trigger services_updated_at before update on public.services
for each row execute function public.set_updated_at();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists studio_settings_updated_at on public.studio_settings;
create trigger studio_settings_updated_at before update on public.studio_settings
for each row execute function public.set_updated_at();

-- Recalculate payment_status from recorded transactions whenever a transaction changes.
create or replace function public.sync_booking_payment_status()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_booking_id uuid;
  v_total numeric(10,2);
  v_net_paid numeric(10,2);
  v_has_refund boolean;
begin
  v_booking_id := coalesce(new.booking_id, old.booking_id);
  select total_amount into v_total from public.bookings where id = v_booking_id;
  if not found then return null; end if;

  select
    coalesce(sum(case when payment_type = 'refund' then -amount else amount end), 0),
    exists(select 1 from public.transactions t2 where t2.booking_id = v_booking_id and t2.payment_type = 'refund')
  into v_net_paid, v_has_refund
  from public.transactions
  where booking_id = v_booking_id;

  update public.bookings
  set payment_status = case
    when v_net_paid >= v_total and v_total > 0 then 'paid'
    when v_net_paid > 0 then 'pending'
    when v_has_refund and v_net_paid <= 0 then 'refunded'
    else 'unpaid'
  end
  where id = v_booking_id;

  return null;
end;
$$;

drop trigger if exists transactions_sync_booking_payment on public.transactions;
create trigger transactions_sync_booking_payment
  after insert or update or delete on public.transactions
  for each row execute function public.sync_booking_payment_status();

-- Public booking inquiry entry point. Pending requests notify the Owner Console;
-- overlap exclusion constraint protects confirmed & active scheduled appointments.
create or replace function public.create_booking(
  p_customer_name text,
  p_phone text,
  p_email text,
  p_service_code text,
  p_staff_code text,
  p_starts_at timestamptz,
  p_notes text default '',
  p_program_type text default 'Studio Visit',
  p_venue_type text default 'studio',
  p_venue_address text default '',
  p_preferred_session text default 'Flexible / Discuss with Padma'
)
returns table (
  id uuid,
  reference text,
  customer_id uuid,
  customer_name text,
  phone text,
  email text,
  service_code text,
  service_name text,
  staff_code text,
  staff_name text,
  starts_at timestamptz,
  duration_minutes integer,
  program_type text,
  venue_type text,
  venue_address text,
  preferred_session text,
  price_range_label text,
  total_amount numeric,
  deposit_amount numeric,
  payment_status text,
  status public.booking_status,
  notes text,
  created_at timestamptz
)
language plpgsql
security definer set search_path = public
as $$
declare
  v_service public.services%rowtype;
  v_staff public.staff%rowtype;
  v_booking public.bookings%rowtype;
  v_local_date date;
  v_range_label text;
begin
  if length(trim(p_customer_name)) < 2 or length(regexp_replace(trim(p_phone), '\D', '', 'g')) < 10 then
    raise exception 'Please enter a valid name and 10-digit phone number.';
  end if;

  v_local_date := (p_starts_at at time zone 'Asia/Kolkata')::date;
  if v_local_date < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Please choose today or a future date.';
  end if;

  select * into v_service from public.services where code = p_service_code and active;
  if not found then raise exception 'This service is unavailable.'; end if;

  select * into v_staff from public.staff where code = p_staff_code and active;
  if not found then raise exception 'This artist is unavailable.'; end if;

  if not exists (
    select 1 from public.staff_services
    where staff_id = v_staff.id and service_id = v_service.id
  ) then
    raise exception 'The selected artist does not provide this service.';
  end if;

  if exists (
    select 1 from public.blocked_dates
    where date = v_local_date and (staff_id is null or staff_id = v_staff.id)
  ) then
    raise exception 'Padma Spa is unavailable on this date.';
  end if;

  v_range_label := '₹' || to_char(coalesce(v_service.price_min, v_service.price), 'FM99,99,999') ||
                   ' – ₹' || to_char(coalesce(v_service.price_max, v_service.price), 'FM99,99,999');

  insert into public.bookings (
    reference, customer_id, customer_name, phone, email, service_id, staff_id,
    starts_at, ends_at, program_type, venue_type, venue_address, preferred_session,
    price_range_label, total_amount, deposit_amount, payment_status, status, notes
  ) values (
    'PAD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    auth.uid(),
    trim(p_customer_name), trim(p_phone), nullif(trim(p_email), ''),
    v_service.id, v_staff.id, p_starts_at,
    p_starts_at + make_interval(mins => v_service.duration_minutes),
    coalesce(nullif(trim(p_program_type), ''), 'Studio Visit'),
    case when p_venue_type = 'on_location' then 'on_location' else 'studio' end,
    nullif(trim(p_venue_address), ''),
    coalesce(nullif(trim(p_preferred_session), ''), 'Flexible / Discuss with Padma'),
    v_range_label,
    v_service.price, round(v_service.price * v_service.deposit_percent / 100, 2),
    'unpaid', 'pending', nullif(trim(p_notes), '')
  ) returning * into v_booking;

  return query select
    v_booking.id, v_booking.reference, v_booking.customer_id, v_booking.customer_name, v_booking.phone,
    v_booking.email, v_service.code, v_service.name, v_staff.code, v_staff.name,
    v_booking.starts_at, v_service.duration_minutes, v_booking.program_type,
    v_booking.venue_type, v_booking.venue_address, v_booking.preferred_session,
    v_booking.price_range_label, v_booking.total_amount, v_booking.deposit_amount,
    v_booking.payment_status, v_booking.status, v_booking.notes, v_booking.created_at;
end;
$$;

-- Safe public availability endpoint: exposes only confirmed/active busy artist/time pairs.
create or replace function public.get_busy_slots(p_from date, p_to date)
returns table (staff_code text, starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer set search_path = public
as $$
  select st.code, b.starts_at, b.ends_at
  from public.bookings b
  join public.staff st on st.id = b.staff_id
  where (b.starts_at at time zone 'Asia/Kolkata')::date between p_from and p_to
    and b.status in ('confirmed','checked_in','in_service')
  order by b.starts_at;
$$;

-- Safe reference + phone lookup for guest customers to check a single booking status.
create or replace function public.lookup_booking(p_reference text, p_phone text)
returns table (
  id uuid,
  reference text,
  customer_name text,
  phone text,
  email text,
  service_code text,
  service_name text,
  staff_code text,
  staff_name text,
  starts_at timestamptz,
  duration_minutes integer,
  program_type text,
  venue_type text,
  venue_address text,
  preferred_session text,
  price_range_label text,
  total_amount numeric,
  deposit_amount numeric,
  payment_status text,
  status public.booking_status,
  notes text,
  created_at timestamptz
)
language sql
stable
security definer set search_path = public
as $$
  select
    b.id, b.reference, b.customer_name, b.phone, b.email,
    se.code, se.name, st.code, st.name,
    b.starts_at, se.duration_minutes, b.program_type,
    b.venue_type, b.venue_address, b.preferred_session, b.price_range_label,
    b.total_amount, b.deposit_amount,
    b.payment_status, b.status, b.notes, b.created_at
  from public.bookings b
  join public.services se on se.id = b.service_id
  join public.staff st on st.id = b.staff_id
  where upper(trim(b.reference)) = upper(trim(p_reference))
    and right(regexp_replace(b.phone, '\D', '', 'g'), 10) = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
    and length(regexp_replace(p_phone, '\D', '', 'g')) >= 10
  limit 1;
$$;

alter table public.gallery_items enable row level security;
alter table public.profiles enable row level security;
alter table public.studio_settings enable row level security;
alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.staff_services enable row level security;
alter table public.working_hours enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.bookings enable row level security;
alter table public.transactions enable row level security;
alter table public.audit_logs enable row level security;

-- Studio settings
drop policy if exists "Public read studio settings" on public.studio_settings;
create policy "Public read studio settings" on public.studio_settings for select using (true);
drop policy if exists "Admins manage studio settings" on public.studio_settings;
create policy "Admins manage studio settings" on public.studio_settings for all using (public.is_admin()) with check (public.is_admin());

-- Gallery items
drop policy if exists "Public read active gallery" on public.gallery_items;
create policy "Public read active gallery" on public.gallery_items for select using (active or public.is_admin());
drop policy if exists "Admins manage gallery" on public.gallery_items;
create policy "Admins manage gallery" on public.gallery_items for all using (public.is_admin()) with check (public.is_admin());

-- Services
drop policy if exists "Public read active services" on public.services;
create policy "Public read active services" on public.services for select using (active or public.is_admin());
drop policy if exists "Admins manage services" on public.services;
create policy "Admins manage services" on public.services for all using (public.is_admin()) with check (public.is_admin());

-- Staff & staff_services
drop policy if exists "Public read active staff" on public.staff;
create policy "Public read active staff" on public.staff for select using (active or public.is_admin());
drop policy if exists "Admins manage staff" on public.staff;
create policy "Admins manage staff" on public.staff for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Public read staff services" on public.staff_services;
create policy "Public read staff services" on public.staff_services for select using (true);
drop policy if exists "Admins manage staff services" on public.staff_services;
create policy "Admins manage staff services" on public.staff_services for all using (public.is_admin()) with check (public.is_admin());

-- Working hours & blocked dates
drop policy if exists "Public read hours" on public.working_hours;
create policy "Public read hours" on public.working_hours for select using (true);
drop policy if exists "Admins manage hours" on public.working_hours;
create policy "Admins manage hours" on public.working_hours for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Public read blocked dates" on public.blocked_dates;
create policy "Public read blocked dates" on public.blocked_dates for select using (true);
drop policy if exists "Admins manage blocked dates" on public.blocked_dates;
create policy "Admins manage blocked dates" on public.blocked_dates for all using (public.is_admin()) with check (public.is_admin());

-- Bookings (strict RLS: customers see only their own rows; owners/managers see and manage all)
drop policy if exists "Admins read bookings" on public.bookings;
create policy "Admins read bookings" on public.bookings for select using (public.is_admin());
drop policy if exists "Customers read own bookings" on public.bookings;
create policy "Customers read own bookings" on public.bookings for select using (auth.uid() is not null and customer_id = auth.uid());
drop policy if exists "Admins update bookings" on public.bookings;
create policy "Admins update bookings" on public.bookings for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins delete bookings" on public.bookings;
create policy "Admins delete bookings" on public.bookings for delete using (public.is_admin());

-- Transactions (recorded revenue only — owner/manager write, customer can read own booking receipts)
drop policy if exists "Admins manage transactions" on public.transactions;
create policy "Admins manage transactions" on public.transactions for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Customers read own transactions" on public.transactions;
create policy "Customers read own transactions" on public.transactions for select using (
  auth.uid() is not null and exists (
    select 1 from public.bookings b where b.id = booking_id and b.customer_id = auth.uid()
  )
);

-- Profiles (customers cannot self-escalate role)
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select using (auth.uid() = id or public.is_admin());
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- Audit logs
drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs" on public.audit_logs for select using (public.is_admin());
drop policy if exists "Admins create audit logs" on public.audit_logs;
create policy "Admins create audit logs" on public.audit_logs for insert with check (public.is_admin());

grant execute on function public.create_booking(text,text,text,text,text,timestamptz,text,text,text,text,text) to anon, authenticated;
grant execute on function public.get_busy_slots(date,date) to anon, authenticated;
grant execute on function public.lookup_booking(text,text) to anon, authenticated;

-- Enable Supabase Realtime on live tables
do $$ begin
  alter publication supabase_realtime add table public.bookings;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.blocked_dates;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.services;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.working_hours;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.studio_settings;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.transactions;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.gallery_items;
exception when duplicate_object then null;
end $$;

notify pgrst, 'reload schema';

-- Seed studio settings
insert into public.studio_settings(id) values (1) on conflict (id) do nothing;

-- Seed the published Padma Spa services with approximate price ranges.
insert into public.services(code,name,category,description,duration_minutes,price,price_min,price_max) values
('bridal-signature','Signature Bridal Makeup','Makeup','HD bridal makeup, saree draping, hair styling and finishing touches.',150,8500,7500,10500),
('bridal-trial','Bridal Makeup Trial','Makeup','Consultation and trial to finalise the wedding-day look.',90,2500,2000,3000),
('party-makeup','Party Makeup','Makeup','Camera-ready event makeup tailored to the client.',75,3500,3000,4500),
('hair-styling','Hair Styling','Hair','Traditional and contemporary occasion hair styling.',60,1800,1500,2500),
('aari-blouse','Custom Aari Blouse Work','Aari Work','Handmade Aari embroidery consultation and design planning.',60,3000,2500,5000),
('glow-facial','Signature Glow Facial','Skin','Brightening and hydrating facial care.',60,2499,2000,3000),
('hair-spa','Nourishing Hair Spa','Hair','Scalp care and deep conditioning.',75,1999,1800,2500),
('full-parlour','Complete Parlour Care','Parlour','Essential grooming and parlour services A to Z.',120,2999,2500,3800)
on conflict (code) do update set
  name=excluded.name, category=excluded.category, description=excluded.description,
  duration_minutes=excluded.duration_minutes, price=excluded.price,
  price_min=excluded.price_min, price_max=excluded.price_max;

insert into public.staff(code,name,role_title) values
('padma-owner','Padma','Owner & Lead Artist')
on conflict (code) do update set name=excluded.name, role_title=excluded.role_title;

-- Padma is the only bookable artist in this version.
update public.staff set active=false where code <> 'padma-owner';

insert into public.staff_services(staff_id,service_id)
select st.id, se.id from public.staff st cross join public.services se
where st.code='padma-owner' on conflict do nothing;

insert into public.working_hours(staff_id,iso_day,opens_at,closes_at,is_closed) values
(null,1,'09:00','18:00',false),
(null,2,'09:00','18:00',false),
(null,3,'09:00','18:00',false),
(null,4,'09:00','20:00',false),
(null,5,'09:00','20:00',false),
(null,6,'09:00','18:00',false),
(null,7,'09:00','18:00',false)
on conflict (staff_id,iso_day) do update set opens_at=excluded.opens_at, closes_at=excluded.closes_at, is_closed=excluded.is_closed;

-- AFTER creating the owner's user in Authentication > Users, promote it:
-- update public.profiles set role='owner' where email='owner@example.com';
