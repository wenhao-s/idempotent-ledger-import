// Local equivalent of `supabase db reset`: recreate the database, apply every
// migration, then load supabase/seed.sql.
import path from "node:path";
import { applyMigrations, recreateDatabase, runSqlFile } from "./lib/database.mjs";

const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:54329/ledger";
const root = path.resolve(import.meta.dirname, "..");

await recreateDatabase(url);
const applied = await applyMigrations(url, path.join(root, "supabase/migrations"));
await runSqlFile(url, path.join(root, "supabase/seed.sql"));
console.log(`Reset ${new URL(url).pathname.slice(1)}: applied ${applied.join(", ")}; loaded seed.sql`);
