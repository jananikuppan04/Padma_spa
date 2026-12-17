-- Idempotent upgrade migration for an existing Padma Spa Supabase database.
-- Run this entire script in Supabase -> SQL Editor.

alter table public.profiles
  add column if not exists phone text,
  add column if not exists glow_points integer not null default 0,
  add column if not exists updated_at timestamptz not null default now();

alter table public.services
  add column if not exists price_min numeric(10,2),
  add column if not exists price_max numeric(10,2),
  add column if not exists image_url text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.bookings
  add column if not exists customer_id uuid references public.profiles(id) on delete set null,
  add column if not exists program_type text not null default 'Studio Visit',
  add column if not exists venue_type text not null default 'studio',
  add column if not exists venue_address text,
  add column if not exists preferred_session text not null default 'Flexible / Discuss with Padma',
  add column if not exists price_range_label text;

alter table public.bookings drop constraint if exists bookings_venue_type_check;
alter table public.bookings add constraint bookings_venue_type_check
  check (venue_type in ('studio', 'on_location'));

alter table public.bookings drop constraint if exists no_overlapping_staff_bookings;
alter table public.bookings add constraint no_overlapping_staff_bookings
  exclude using gist (
    staff_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('confirmed','checked_in','in_service'));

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

alter table public.studio_settings
  add column if not exists hero_image_url text not null default '/images/padma-bride.png';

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

alter table public.studio_settings enable row level security;
drop policy if exists "Public read studio settings" on public.studio_settings;
create policy "Public read studio settings" on public.studio_settings for select using (true);
drop policy if exists "Admins manage studio settings" on public.studio_settings;
create policy "Admins manage studio settings" on public.studio_settings for all using (public.is_admin()) with check (public.is_admin());

alter table public.transactions enable row level security;
drop policy if exists "Admins manage transactions" on public.transactions;
create policy "Admins manage transactions" on public.transactions for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Customers read own transactions" on public.transactions;
create policy "Customers read own transactions" on public.transactions for select using (
  auth.uid() is not null and exists (
    select 1 from public.bookings b where b.id = booking_id and b.customer_id = auth.uid()
  )
);

alter table public.gallery_items enable row level security;
drop policy if exists "Public read active gallery" on public.gallery_items;
create policy "Public read active gallery" on public.gallery_items for select using (active or public.is_admin());
drop policy if exists "Admins manage gallery" on public.gallery_items;
create policy "Admins manage gallery" on public.gallery_items for all using (public.is_admin()) with check (public.is_admin());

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

-- Drop older overloaded create_booking / lookup_booking signatures before recreating
drop function if exists public.create_booking(text,text,text,text,text,timestamptz,text);
drop function if exists public.create_booking(text,text,text,text,text,timestamptz,text,text,text,text,text);
drop function if exists public.lookup_booking(text,text);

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

grant execute on function public.create_booking(text,text,text,text,text,timestamptz,text,text,text,text,text) to anon, authenticated;
grant execute on function public.lookup_booking(text,text) to anon, authenticated;

-- Ensure customer read/insert policies exist
drop policy if exists "Customers read own bookings" on public.bookings;
create policy "Customers read own bookings" on public.bookings for select using (auth.uid() is not null and customer_id = auth.uid());

insert into public.studio_settings(id) values (1) on conflict (id) do nothing;

-- Backfill price_min/price_max and image_url on existing services
update public.services set price_min = 7500, price_max = 10500, image_url = coalesce(image_url, '/images/categories/makeup.jpg') where code = 'bridal-signature';
update public.services set price_min = 2000, price_max = 3000, image_url = coalesce(image_url, '/images/categories/makeup.jpg') where code = 'bridal-trial';
update public.services set price_min = 3000, price_max = 4500, image_url = coalesce(image_url, '/images/categories/makeup.jpg') where code = 'party-makeup';
update public.services set price_min = 1500, price_max = 2500, image_url = coalesce(image_url, '/images/categories/hair.jpg') where code = 'hair-styling';
update public.services set price_min = 2500, price_max = 5000, image_url = coalesce(image_url, '/images/categories/aari.jpg') where code = 'aari-blouse';
update public.services set price_min = 2000, price_max = 3000, image_url = coalesce(image_url, '/images/categories/skin.jpg') where code = 'glow-facial';
update public.services set price_min = 1800, price_max = 2500, image_url = coalesce(image_url, '/images/categories/hair.jpg') where code = 'hair-spa';
update public.services set price_min = 2500, price_max = 3800, image_url = coalesce(image_url, '/images/categories/parlour.jpg') where code = 'full-parlour';

-- Seed default gallery items if table is empty
insert into public.gallery_items(title, category, caption, service_code, image_url, sort_order)
select * from (values
  ('Signature Kanchipuram Bride', 'Makeup', 'Luminous bridal finish paired with classic temple jewellery & jasmine.', 'bridal-signature', '/images/padma-bride.png', 1),
  ('Traditional Bridal Jadai & Hair', 'Hair', 'Secure floral hair styling crafted for long muhurtham ceremonies.', 'hair-styling', '/images/categories/hair.jpg', 2),
  ('Custom Aari Blouse Craft', 'Aari Work', 'Hand-embroidered zari, beads and custom silk blouse planning.', 'aari-blouse', '/images/categories/aari.jpg', 3),
  ('Bridal Look Trial & Consultation', 'Makeup', 'Shade matching and draping preview ahead of the wedding day.', 'bridal-trial', '/images/categories/makeup.jpg', 4),
  ('Pre-Bridal Skin & Glow Ritual', 'Skin', 'Calm skin prep and brightening facial rituals ahead of celebrations.', 'glow-facial', '/images/categories/skin.jpg', 5),
  ('Complete Parlour Care', 'Parlour', 'Relaxing full-service grooming and beauty rituals under one roof.', 'full-parlour', '/images/categories/parlour.jpg', 6)
) as v(title, category, caption, service_code, image_url, sort_order)
where not exists (select 1 from public.gallery_items);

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

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
