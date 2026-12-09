-- Idempotent upgrade migration for an existing Padma Spa Supabase database.
-- Safe to run if you already applied the initial schema.sql.

alter table public.profiles
  add column if not exists phone text,
  add column if not exists glow_points integer not null default 0,
  add column if not exists updated_at timestamptz not null default now();

alter table public.services
  add column if not exists updated_at timestamptz not null default now();

alter table public.bookings
  add column if not exists customer_id uuid references public.profiles(id) on delete set null;

create table if not exists public.studio_settings (
  id integer primary key default 1 check (id = 1),
  studio_name text not null default 'Padma Spa',
  subtitle text not null default 'Bridal Studio',
  tagline text not null default 'Look & feel beautiful. The best service. The best styles.',
  phone text not null default '+91 95431 02039',
  whatsapp_number text not null default '919543102039',
  address text not null default '47, Puthupalayam, Playerpalayam, Kanchipuram, Tamil Nadu 631501',
  booking_notice text not null default 'Bridal bookings are open — reserve your date early',
  default_deposit_percent integer not null default 30 check (default_deposit_percent between 0 and 100),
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

insert into public.studio_settings(id) values (1) on conflict (id) do nothing;

-- Re-run RLS, triggers, functions and Realtime from schema.sql after this migration if needed.
