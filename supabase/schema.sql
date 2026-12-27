-- HisabKitaab PostgreSQL Schema for Supabase
-- Run this in your Supabase SQL Editor (Project -> SQL Editor -> New query).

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
  month_key text generated always as (
    lpad(extract(year from date)::int::text, 4, '0')
    || '-'
    || lpad(extract(month from date)::int::text, 2, '0')
  ) stored,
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

-- Explicit Data API grants (RLS still restricts every row to auth.uid())
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.monthly_targets to authenticated;

-- Enable Row Level Security on every exposed table
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.monthly_targets enable row level security;

-- profiles policies
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "profiles_delete_own"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = id);

-- categories policies
create policy "categories_select_own"
  on public.categories for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "categories_insert_own"
  on public.categories for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "categories_update_own"
  on public.categories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "categories_delete_own"
  on public.categories for delete to authenticated
  using ((select auth.uid()) = user_id);

-- transactions policies
create policy "transactions_select_own"
  on public.transactions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "transactions_insert_own"
  on public.transactions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "transactions_update_own"
  on public.transactions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "transactions_delete_own"
  on public.transactions for delete to authenticated
  using ((select auth.uid()) = user_id);

-- monthly_targets policies
create policy "targets_select_own"
  on public.monthly_targets for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "targets_insert_own"
  on public.monthly_targets for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "targets_update_own"
  on public.monthly_targets for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "targets_delete_own"
  on public.monthly_targets for delete to authenticated
  using ((select auth.uid()) = user_id);
