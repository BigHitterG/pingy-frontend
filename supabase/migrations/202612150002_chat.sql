create table if not exists public.pingy_devnet_chat (
  signature text primary key check (length(signature) = 88),
  room text not null references public.pingy_devnet_rooms(id),
  wallet text not null check (length(wallet) between 32 and 44),
  text text not null check (length(text) between 1 and 300),
  signed_at bigint not null,
  created_at timestamptz not null default clock_timestamp(),
  time_bucket bigint not null default floor(extract(epoch from clock_timestamp()) / 3),
  unique (room, wallet, time_bucket),
  unique (room, wallet, signed_at)
);
create index if not exists pingy_devnet_chat_recent on public.pingy_devnet_chat (room, created_at desc);
alter table public.pingy_devnet_chat enable row level security;
revoke all on public.pingy_devnet_chat from public, anon, authenticated, service_role;
grant select, insert on public.pingy_devnet_chat to service_role;
