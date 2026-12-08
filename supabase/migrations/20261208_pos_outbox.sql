-- Changes waiting to be copied to Google Sheets (filled in the same transaction as each save; see functions/pos/index.ts)
create table if not exists public.pos_outbox (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  ops jsonb not null,
  sent_at timestamptz,
  tries int not null default 0,
  last_error text
);
create index if not exists pos_outbox_waiting on public.pos_outbox (id) where sent_at is null;
alter table public.pos_outbox enable row level security;
revoke all on public.pos_outbox from anon, authenticated;
