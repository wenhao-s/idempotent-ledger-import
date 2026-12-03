# Acceptance criterion

Written before any code, so that "done" is something a test can check.

## The criterion

> The same mock ledger event, delivered twice, sequentially or concurrently, is recorded **exactly once**.
> An event with the same `(source, event_id)` but a different amount is a **conflict**: the API says so and the original row is kept unchanged.

An event is identified by `(source, event_id)`. Amounts are **integer yen** (`amount_yen`), never floats.

## Mock data

Three fictional transactions. All names are made up.

| source | event_id | amount_yen | description |
|---|---|---:|---|
| `mock-bank` | `evt-0001` | 120000 | Fictional customer deposit |
| `mock-bank` | `evt-0002` | -3300 | Fictional transfer fee |
| `mock-card` | `evt-0001` | 45800 | Fictional card settlement |

`mock-bank/evt-0001` and `mock-card/evt-0001` share an `event_id` on purpose: the key is the pair, not the id alone.

## Expected behaviour of `POST /api/import`

| Situation | Status | Body | Rows in `ledger_entries` |
|---|---|---|---|
| First delivery of a valid event | `201 Created` | `{ status: "created", entry }` | +1 |
| Same key, identical payload | `200 OK` | `{ status: "duplicate", entry }` (the stored row) | unchanged |
| 20 identical deliveries in parallel | one `201`, nineteen `200` | as above | exactly 1 |
| Same key, different `amount_yen` (or `description`) | `409 Conflict` | `{ status: "conflict", entry, attempted }`, `entry` is the kept row | unchanged |
| `amount_yen` not an integer (e.g. `100.5`) | `400 Bad Request` | `{ status: "invalid", issues }` | unchanged |
| `amount_yen` outside the safe-integer range (e.g. `2^53 + 1`) | `400 Bad Request` | `{ status: "invalid", issues }` | unchanged |
| `amount_yen` sent as a string (e.g. `"120000"`) | `400 Bad Request` | `{ status: "invalid", issues }` | unchanged |
| An unknown field (e.g. `currency`); the request is a strict object | `400 Bad Request` | `{ status: "invalid", issues }` | unchanged |
| Body is not JSON, or a field is missing | `400 Bad Request` | `{ status: "invalid", issues }` | unchanged |

"Identical payload" means `amount_yen` and `description` both match the stored row. A retry that silently changed the description would otherwise be reported as a harmless duplicate.

## How it is checked

- Each row of the table above is an integration test in `tests/import.test.ts`, run against a real Postgres database.
- `npm run prove-guards` removes each protection in turn and shows which of those tests turn red (`docs/evidence/`).

## Out of scope

Authentication, multiple currencies, editing or deleting entries, reconciliation against a bank statement, and anything involving real money or real customer data.
