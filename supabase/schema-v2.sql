create table if not exists public.dumb_clap_rooms_v2 (
  id text primary key,
  revision text not null,
  expires_at bigint not null,
  state jsonb not null
);

create index if not exists dumb_clap_rooms_v2_expires_at_idx
  on public.dumb_clap_rooms_v2 (expires_at);

alter table public.dumb_clap_rooms_v2 enable row level security;

revoke all on public.dumb_clap_rooms_v2 from anon, authenticated;
