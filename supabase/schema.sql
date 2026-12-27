-- ============================================================================
-- Thai Pin Home - Supabase Database & Storage Schema
-- Run this entire script in the Supabase SQL Editor
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES TABLE (Roles: 'owner' | 'admin')
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text default '',
  phone text default '',
  role text not null default 'owner' check (role in ('owner', 'admin')),
  created_at timestamptz not null default now()
);

-- Automatically create profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'user'), '@', 1)),
    'owner'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Helper function to check admin role without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- 2. SYSTEM SETTINGS TABLE (Single row id = 1)
create table if not exists public.system_settings (
  id int primary key default 1 check (id = 1),
  monthly_price numeric(10, 2) not null default 99.00,
  promptpay_id text not null default '0837392007',
  account_name text not null default 'สุภษิต มีเดชา',
  bank_name text not null default 'ธนาคารกรุงไทย เลขบัญชี 662-4-16912-5',
  custom_qr_url text default null,
  updated_at timestamptz not null default now()
);

insert into public.system_settings (id, monthly_price, promptpay_id, account_name, bank_name)
values (1, 99.00, '0837392007', 'สุภษิต มีเดชา', 'ธนาคารกรุงไทย เลขบัญชี 662-4-16912-5')
on conflict (id) do nothing;

-- 3. PINS TABLE (Property Listings)
create table if not exists public.pins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null check (category in ('dorm', 'apartment', 'house', 'condo', 'daily')),
  price numeric(12, 2) not null check (price >= 0),
  price_unit text not null default 'month' check (price_unit in ('month', 'day')),
  province text not null,
  address text not null default '',
  lat double precision not null,
  lng double precision not null,
  description text not null default '',
  phone text not null,
  line_id text default '',
  amenities text[] not null default '{}',
  images text[] not null default '{}' check (coalesce(array_length(images, 1), 0) <= 10),
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected', 'suspended')),
  is_available boolean not null default true,
  expires_at timestamptz default null,
  reject_reason text default null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pins_public_active on public.pins (status, is_available, expires_at);
create index if not exists idx_pins_province on public.pins (province);
create index if not exists idx_pins_owner on public.pins (owner_id);

-- 4. PAYMENTS TABLE (Initial Pinning & Monthly Renewal Slips)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  pin_id uuid not null references public.pins(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('new', 'renewal')),
  amount numeric(10, 2) not null,
  slip_url text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text default null,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz default null,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_status on public.payments (status, created_at desc);
create index if not exists idx_payments_pin on public.payments (pin_id);

-- ============================================================================
-- TABLE PERMISSIONS (GRANT to anon & authenticated; RLS enforces row access)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.system_settings to anon, authenticated;
grant update on public.system_settings to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.pins to anon, authenticated;
grant insert, update, delete on public.pins to authenticated;
grant select, insert, update on public.payments to authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.system_settings enable row level security;
alter table public.pins enable row level security;
alter table public.payments enable row level security;

-- Profiles policies
drop policy if exists "Users can read own profile or admin reads all" on public.profiles;
create policy "Users can read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own basic profile" on public.profiles;
create policy "Users can update own basic profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- System settings policies
drop policy if exists "Anyone can read system settings" on public.system_settings;
create policy "Anyone can read system settings"
  on public.system_settings for select
  using (true);

drop policy if exists "Admins can update system settings" on public.system_settings;
create policy "Admins can update system settings"
  on public.system_settings for update
  using (public.is_admin());

-- Pins policies
drop policy if exists "Public can read active unexpired available pins" on public.pins;
create policy "Public can read active unexpired available pins"
  on public.pins for select
  using (
    (status = 'active' and is_available = true and expires_at is not null and expires_at > now())
    or auth.uid() = owner_id
    or public.is_admin()
  );

drop policy if exists "Owners can insert own pins" on public.pins;
create policy "Owners can insert own pins"
  on public.pins for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Owners and admins can update pins" on public.pins;
create policy "Owners and admins can update pins"
  on public.pins for update
  using (auth.uid() = owner_id or public.is_admin());

drop policy if exists "Owners and admins can delete pins" on public.pins;
create policy "Owners and admins can delete pins"
  on public.pins for delete
  using (auth.uid() = owner_id or public.is_admin());

-- Payments policies
drop policy if exists "Owners read own payments and admins read all" on public.payments;
create policy "Owners read own payments and admins read all"
  on public.payments for select
  using (auth.uid() = owner_id or public.is_admin());

drop policy if exists "Owners can submit payments" on public.payments;
create policy "Owners can submit payments"
  on public.payments for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Admins can update payments" on public.payments;
create policy "Admins can update payments"
  on public.payments for update
  using (public.is_admin());

-- ============================================================================
-- STORAGE BUCKETS (pin-images, payment-slips, system-assets)
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('pin-images', 'pin-images', true),
  ('payment-slips', 'payment-slips', true),
  ('system-assets', 'system-assets', true)
on conflict (id) do nothing;

drop policy if exists "Public read storage objects" on storage.objects;
create policy "Public read storage objects"
  on storage.objects for select
  using (bucket_id in ('pin-images', 'payment-slips', 'system-assets'));

drop policy if exists "Authenticated upload pin images and slips" on storage.objects;
create policy "Authenticated upload pin images and slips"
  on storage.objects for insert
  with check (
    auth.role() = 'authenticated'
    and bucket_id in ('pin-images', 'payment-slips')
  );

drop policy if exists "Admins upload system assets" on storage.objects;
create policy "Admins upload system assets"
  on storage.objects for insert
  with check (
    public.is_admin()
    and bucket_id = 'system-assets'
  );

-- ============================================================================
-- HOW TO PROMOTE AN ACCOUNT TO ADMIN:
-- update public.profiles set role = 'admin' where email = 'your-admin@email.com';
-- ============================================================================
