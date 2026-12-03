import path from "node:path";
import { applyMigrations, recreateDatabase } from "../scripts/lib/database.mjs";

export default async function setup(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:54329/ledger_test";
  await recreateDatabase(url, { requireSuffix: "_test" });
  await applyMigrations(url, path.resolve(import.meta.dirname, "../supabase/migrations"));
}
