-- The three fictional transactions from docs/acceptance.md. Mock data only.
insert into public.ledger_entries (source, event_id, amount_yen, description) values
  ('mock-bank', 'evt-0001', 120000, 'Fictional customer deposit'),
  ('mock-bank', 'evt-0002',  -3300, 'Fictional transfer fee'),
  ('mock-card', 'evt-0001',  45800, 'Fictional card settlement')
on conflict (source, event_id) do nothing;
