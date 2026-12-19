create table if not exists public.dumb_clap_rooms (
  id text primary key,
  revision text not null,
  expires_at bigint not null,
  state jsonb not null
);

create index if not exists dumb_clap_rooms_expires_at_idx
  on public.dumb_clap_rooms (expires_at);

alter table public.dumb_clap_rooms enable row level security;

revoke all on public.dumb_clap_rooms from anon, authenticated;
