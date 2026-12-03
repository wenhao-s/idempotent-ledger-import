// The only module that talks to Postgres (enforced by ESLint, see docs/rules.md).
import pg from "pg";
import { yenFromBigintColumn } from "./money";
import type { LedgerEntry, NewLedgerEntry } from "./types";

interface LedgerRow {
  id: string;
  source: string;
  event_id: string;
  amount_yen: string;
  description: string;
  recorded_at: Date;
}

const COLUMNS = "id, source, event_id, amount_yen, description, recorded_at";

let pool: pg.Pool | undefined;

function getPool(): pg.Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
    }
    pool = new pg.Pool({ connectionString });
  }
  return pool;
}

function toEntry(row: LedgerRow): LedgerEntry {
  return {
    id: Number(row.id),
    source: row.source,
    eventId: row.event_id,
    amountYen: yenFromBigintColumn(row.amount_yen),
    description: row.description,
    recordedAt: row.recorded_at.toISOString(),
  };
}

/**
 * Inserts the entry unless (source, event_id) already exists.
 * Returns the new row, or undefined when the unique constraint absorbed it.
 */
export async function insertIfAbsent(entry: NewLedgerEntry): Promise<LedgerEntry | undefined> {
  const result = await getPool().query<LedgerRow>(
    `insert into ledger_entries (source, event_id, amount_yen, description)
     values ($1, $2, $3, $4)
     on conflict (source, event_id) do nothing
     returning ${COLUMNS}`,
    [entry.source, entry.eventId, String(entry.amountYen), entry.description],
  );
  const row = result.rows[0];
  return row ? toEntry(row) : undefined;
}

export async function findByKey(source: string, eventId: string): Promise<LedgerEntry | undefined> {
  const result = await getPool().query<LedgerRow>(
    `select ${COLUMNS} from ledger_entries where source = $1 and event_id = $2`,
    [source, eventId],
  );
  const row = result.rows[0];
  return row ? toEntry(row) : undefined;
}

export async function listEntries(limit = 100): Promise<LedgerEntry[]> {
  const result = await getPool().query<LedgerRow>(
    `select ${COLUMNS} from ledger_entries order by recorded_at desc, id desc limit $1`,
    [limit],
  );
  return result.rows.map(toEntry);
}

export async function closePool(): Promise<void> {
  await pool?.end();
  pool = undefined;
}
