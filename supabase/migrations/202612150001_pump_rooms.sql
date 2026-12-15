-- Isolate immutable devnet uploads from all legacy rooms.
create table if not exists public.pingy_devnet_rooms (
  id text primary key check (id ~ '^p[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  created_at timestamptz not null default clock_timestamp(),
  details jsonb not null check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 8192),
  uri text not null check (length(uri) <= 200),
  image text not null check (length(image) between 1 and 2100000),
  banner text not null check (length(banner) <= 1400000),
  has_banner boolean not null
);
create index if not exists pingy_devnet_rooms_recent on public.pingy_devnet_rooms (created_at desc);
alter table public.pingy_devnet_rooms enable row level security;
revoke all on public.pingy_devnet_rooms from public, anon, authenticated, service_role;
grant select, insert on public.pingy_devnet_rooms to service_role;
