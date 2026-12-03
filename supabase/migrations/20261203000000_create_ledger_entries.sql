-- Ledger entries imported from mock upstream sources.
-- Idempotency lives here, in the database, so it holds under concurrency
-- no matter how many app instances insert at once.

create table public.ledger_entries (
  id          bigint generated always as identity primary key,
  source      text   not null check (char_length(source) between 1 and 64),
  event_id    text   not null check (char_length(event_id) between 1 and 128),
  amount_yen  bigint not null,
  description text   not null default '' check (char_length(description) <= 200),
  recorded_at timestamptz not null default now(),

  constraint ledger_entries_source_event_id_key unique (source, event_id),
  -- The app reads amounts as JS numbers; anything beyond 2^53 - 1 would lose precision.
  constraint ledger_entries_amount_yen_safe_integer
    check (amount_yen between -9007199254740991 and 9007199254740991)
);

-- Supabase exposes the public schema through its Data API. With RLS on and no
-- policies, only the server-side connection (table owner) can read or write.
alter table public.ledger_entries enable row level security;
