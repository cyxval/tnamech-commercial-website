-- TNAMECH / AVERO PROJECT: shared catalogue, orders, roles and media bucket.
-- Run once in Supabase SQL Editor with the project owner account.

create extension if not exists pgcrypto;

create or replace function public.tnamech_is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create table if not exists public.products (
  id text primary key,
  category text not null check (category in ('macarons','babka','cookies','cakes','gifts','granola')),
  title_hy text not null default '',
  title_en text not null default '',
  description_hy text not null default '',
  description_en text not null default '',
  image_url text,
  image_path text,
  price numeric(12,2),
  currency text not null default 'AMD',
  is_available boolean not null default true,
  is_active boolean not null default true,
  tag text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_public_sort_idx on public.products (is_active, sort_order, created_at);
create index if not exists products_category_idx on public.products (category, is_active);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('TN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  order_type text not null check (order_type in ('individual','corporate')),
  status text not null default 'new' check (status in ('new','in_progress','confirmed','completed','cancelled')),
  customer_name text not null,
  phone text not null,
  email text,
  company text,
  preferred_date date,
  occasion text,
  message text,
  consent boolean not null default false,
  items jsonb not null default '[]'::jsonb,
  notification_status text not null default 'stored' check (notification_status in ('stored','sent','failed','not_configured')),
  notification_error text,
  ip_hash text,
  source text not null default 'github-pages',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_ip_created_idx on public.orders (ip_hash, created_at desc);

create or replace function public.tnamech_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
for each row execute function public.tnamech_set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders
for each row execute function public.tnamech_set_updated_at();

alter table public.products enable row level security;
alter table public.orders enable row level security;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, update, delete on public.orders to authenticated;

-- Public visitors see active products only. Administrators can manage the full catalogue.
drop policy if exists "Public read active TNAMECH products" on public.products;
create policy "Public read active TNAMECH products" on public.products
for select to anon, authenticated using (is_active = true);

drop policy if exists "Admins manage TNAMECH products" on public.products;
create policy "Admins manage TNAMECH products" on public.products
for all to authenticated
using (public.tnamech_is_admin())
with check (public.tnamech_is_admin());

-- There is deliberately no public insert policy on orders. The submit-order Edge Function
-- validates the request and inserts with its server-only service key. Only admins read/manage orders.
drop policy if exists "Admins read TNAMECH orders" on public.orders;
create policy "Admins read TNAMECH orders" on public.orders
for select to authenticated using (public.tnamech_is_admin());

drop policy if exists "Admins update TNAMECH orders" on public.orders;
create policy "Admins update TNAMECH orders" on public.orders
for update to authenticated
using (public.tnamech_is_admin())
with check (public.tnamech_is_admin());

drop policy if exists "Admins delete TNAMECH orders" on public.orders;
create policy "Admins delete TNAMECH orders" on public.orders
for delete to authenticated using (public.tnamech_is_admin());

-- Public image reads, authenticated admin-only uploads and deletes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-media', 'product-media', true, 12582912, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read TNAMECH product media" on storage.objects;
create policy "Public read TNAMECH product media" on storage.objects
for select to anon, authenticated using (bucket_id = 'product-media');

drop policy if exists "Admins upload TNAMECH product media" on storage.objects;
create policy "Admins upload TNAMECH product media" on storage.objects
for insert to authenticated with check (bucket_id = 'product-media' and public.tnamech_is_admin());

drop policy if exists "Admins update TNAMECH product media" on storage.objects;
create policy "Admins update TNAMECH product media" on storage.objects
for update to authenticated using (bucket_id = 'product-media' and public.tnamech_is_admin())
with check (bucket_id = 'product-media' and public.tnamech_is_admin());

drop policy if exists "Admins delete TNAMECH product media" on storage.objects;
create policy "Admins delete TNAMECH product media" on storage.objects
for delete to authenticated using (bucket_id = 'product-media' and public.tnamech_is_admin());

-- SECURITY NOTE:
-- Create the admin user in Supabase Auth first. Then replace the email and run:
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'ADMIN_EMAIL_HERE';
-- Sign out/in after role assignment so a fresh JWT contains app_metadata.role = admin.

-- Enable live changes for the authenticated AVERO control room.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products') then
    alter publication supabase_realtime add table public.products;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
    alter publication supabase_realtime add table public.orders;
  end if;
exception when undefined_object then
  raise notice 'supabase_realtime publication is not available; enable Realtime for products and orders in the Supabase dashboard.';
end $$;
