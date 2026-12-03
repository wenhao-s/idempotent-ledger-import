// Test-only direct access, for arranging state and asserting row counts.
import pg from "pg";

let pool: pg.Pool | undefined;

export function testPool(): pg.Pool {
  pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL });
  return pool;
}

export async function truncateLedger(): Promise<void> {
  await testPool().query("truncate ledger_entries restart identity");
}

export async function closeTestPool(): Promise<void> {
  await pool?.end();
  pool = undefined;
}
