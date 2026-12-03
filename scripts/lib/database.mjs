// Helpers for local/CI databases. Never used by the app at runtime.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * Refuses anything that is not a local, disposable database. These helpers
 * drop databases, so a mistyped DATABASE_URL must not reach a real one.
 */
export function assertDisposable(url, { requireSuffix } = {}) {
  const parsed = new URL(url);
  const name = parsed.pathname.slice(1);
  if (!LOCAL_HOSTS.has(parsed.hostname)) {
    throw new Error(`Refusing to recreate a non-local database (${parsed.hostname}). Point the URL at localhost.`);
  }
  if (!/^[a-z0-9_]+$/.test(name)) {
    throw new Error(`Database name "${name}" must match [a-z0-9_]+.`);
  }
  if (requireSuffix && !name.endsWith(requireSuffix)) {
    throw new Error(`Database name "${name}" must end with "${requireSuffix}" so it is clearly disposable.`);
  }
  return name;
}

function adminUrl(url) {
  const parsed = new URL(url);
  parsed.pathname = "/postgres";
  return parsed.toString();
}

export async function recreateDatabase(url, options) {
  const name = assertDisposable(url, options);
  const admin = new pg.Client({ connectionString: adminUrl(url) });
  await admin.connect();
  try {
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.query(`create database ${name}`);
  } finally {
    await admin.end();
  }
}

/** Applies supabase/migrations/*.sql in filename order, one transaction per file. */
export async function applyMigrations(url, migrationsDir) {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    for (const file of files) {
      const sql = await readFile(path.join(migrationsDir, file), "utf8");
      await client.query("begin");
      await client.query(sql);
      await client.query("commit");
    }
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
  return files;
}

export async function runSqlFile(url, file) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(await readFile(file, "utf8"));
  } finally {
    await client.end();
  }
}
