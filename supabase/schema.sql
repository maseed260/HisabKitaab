-- HisabKitaab PostgreSQL Schema for Supabase
-- Run this in your Supabase SQL Editor when connecting cloud sync.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  currency text not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'investment')),
  name text not null,
  subcategories text[] not null default '{}',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, type, name)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'investment')),
  category text not null,
  subcategory text not null,
  amount numeric(14, 2) not null check (amount > 0),
  date date not null,
  month_key text generated always as (to_char(date, 'YYYY-MM')) stored,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_user_month
  on public.transactions (user_id, month_key, date desc);

create table if not exists public.monthly_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'investment')),
  category text not null,
  target_amount numeric(14, 2) not null check (target_amount >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, category)
);

-- Row Level Security (strictly scoped to the authenticated user)
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.monthly_targets enable row level security;

create policy "Users manage own profile"
  on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage own categories"
  on public.categories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own transactions"
  on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own targets"
  on public.monthly_targets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
