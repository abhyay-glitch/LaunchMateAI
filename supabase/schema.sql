-- LaunchMate AI initial schema. Run once in Supabase SQL Editor.
-- Creates only app tables in public; does not alter Supabase auth/storage system tables.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, description text, website_url text, industry text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  customer_name text, customer_email text, subject text, message text not null,
  status text not null default 'open' check (status in ('open','waiting','resolved')) ,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  title text not null, content text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  kind text not null check (kind in ('reply','content')),
  title text, input_text text, output_text text not null, model text,
  created_at timestamptz not null default now()
);
create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null, units integer not null default 1 check (units > 0),
  created_at timestamptz not null default now()
);

create index if not exists inquiries_user_created_idx on public.inquiries(user_id, created_at desc);
create index if not exists knowledge_user_created_idx on public.knowledge_items(user_id, created_at desc);
create index if not exists generations_user_created_idx on public.ai_generations(user_id, created_at desc);
create index if not exists businesses_user_idx on public.businesses(user_id);

-- Create a profile automatically when a new auth user signs up.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))) on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Enable RLS and isolate every user's rows.
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.inquiries enable row level security;
alter table public.knowledge_items enable row level security;
alter table public.ai_generations enable row level security;
alter table public.usage_logs enable row level security;

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "businesses own all" on public.businesses;
create policy "businesses own all" on public.businesses for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "inquiries own all" on public.inquiries;
create policy "inquiries own all" on public.inquiries for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "knowledge own all" on public.knowledge_items;
create policy "knowledge own all" on public.knowledge_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "generations own all" on public.ai_generations;
create policy "generations own all" on public.ai_generations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "usage own select" on public.usage_logs;
create policy "usage own select" on public.usage_logs for select to authenticated using (user_id = auth.uid());

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.businesses, public.inquiries, public.knowledge_items, public.ai_generations to authenticated;
grant select on public.usage_logs to authenticated;
