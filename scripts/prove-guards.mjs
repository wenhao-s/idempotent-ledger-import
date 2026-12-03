// Guard proof: remove one protection at a time and show that the test which is
// supposed to protect users turns red, then restore it and show green again.
//
// Mutations are applied to a scratch copy under .guard-proof/, never to the
// sources, and each run gets its own throwaway database. Evidence is written
// to docs/evidence/; nothing else in the working tree may change.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { assertDisposable } from "./lib/database.mjs";
import { evaluateGuard } from "./lib/guard-check.mjs";

const root = path.resolve(import.meta.dirname, "..");
const scratch = path.join(root, ".guard-proof");
const evidenceDir = path.join(root, "docs/evidence");
const baseUrl = new URL(
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:54329/ledger_test",
);
const COPIED = ["src", "tests", "supabase", "scripts", ".claude", ".github", "vitest.config.ts", "tsconfig.json", "eslint.config.mjs", "package.json"];
const MIGRATION = "supabase/migrations/20261203000000_create_ledger_entries.sql";

const GUARDS = [
  {
    id: "unique-constraint",
    title: "Database no longer enforces idempotency",
    change:
      "Drop UNIQUE (source, event_id) from the migration and the ON CONFLICT clause that depends on it, " +
      "so the insert becomes a plain INSERT (what an app-level 'check, then insert' amounts to under concurrency).",
    mutations: [
      { file: MIGRATION, from: "  constraint ledger_entries_source_event_id_key unique (source, event_id),\n", to: "" },
      { file: "src/ledger/repository.ts", from: "\n     on conflict (source, event_id) do nothing", to: "" },
    ],
    expectRed: [
      "treats a sequential duplicate as a no-op",
      "records 20 concurrent identical deliveries exactly once",
      "returns 409 for the same key with a different amount",
      "returns 409 when only the description differs",
      "rejects a second row with the same (source, event_id)",
    ],
  },
  {
    id: "unique-constraint-only",
    title: "Unique constraint dropped, insert code unchanged",
    change:
      "Drop only UNIQUE (source, event_id) from the migration. The insert names its conflict target, " +
      "so it should fail closed: every import errors instead of silently writing duplicates.",
    mutations: [
      { file: MIGRATION, from: "  constraint ledger_entries_source_event_id_key unique (source, event_id),\n", to: "" },
    ],
    expectRed: [
      "records a first delivery and returns 201",
      "records all three mock transactions",
      "treats a sequential duplicate as a no-op",
      "records 20 concurrent identical deliveries exactly once",
      "returns 409 for the same key with a different amount",
      "returns 409 when only the description differs",
      "rejects a second row with the same (source, event_id)",
    ],
  },
  {
    id: "request-validation",
    title: "Integer validation removed from the API",
    change:
      "Replace z.number().int().safe().transform(toYen) with an unchecked cast, " +
      "the 'simplification' that lets floats and imprecise numbers through.",
    mutations: [
      {
        file: "src/ledger/import-request.ts",
        from: "amount_yen: z.number().int().safe().transform(toYen),",
        to: "amount_yen: z.number().transform((value) => value as Yen),",
      },
    ],
    expectRed: ["rejects a non-integer amount with 400", "rejects an amount above 2^53 - 1 with 400"],
  },
  {
    id: "payload-comparison",
    title: "Duplicate check compares the amount only",
    change:
      "Drop the description from the payload comparison in import-event.ts, so a retry with the same key " +
      "and a changed description is reported as a harmless duplicate instead of a conflict.",
    mutations: [
      {
        file: "src/ledger/import-event.ts",
        from: " && existing.description === request.description",
        to: "",
      },
    ],
    expectRed: ["returns 409 when only the description differs"],
  },
  {
    id: "push-branch-regex",
    title: "Push wrapper accepts any branch name",
    change:
      "Replace the feat/, fix/, docs/ pattern in planPush with one that matches anything, " +
      "so npm run push would push main or a refspec-like name.",
    mutations: [
      {
        file: "scripts/lib/autonomy.mjs",
        from: "const PUSHABLE = /^(feat|fix|docs)\\/[a-z0-9][a-z0-9._-]*(\\/[a-z0-9][a-z0-9._-]*)*$/;",
        to: "const PUSHABLE = /^.+$/;",
      },
    ],
    expectRed: ["refuses the branch"],
  },
  {
    id: "gate-skip-check",
    title: "Hook no longer rejects -n in git commit flags",
    change:
      "Drop the check for -n inside a short-flag bundle of git commit. Rows that a deny pattern, the interpreter rule " +
      "or the substitution rule also stops stay green; only the rows that depend on this check turn red.",
    mutations: [
      {
        file: "scripts/lib/autonomy.mjs",
        from: '          if (a[k] === "n") return "-n (--no-verify) skips the pre-commit gate. Fix the gate instead of bypassing it.";\n',
        to: "",
      },
    ],
    expectRed: [
      "stops git commit -m msg -n",
      "stops git commit -anm msg",
      "stops git commit --gpg-sign -n -m x",
    ],
  },
  {
    id: "staged-snapshot-hook",
    title: "Hook body runs the working-tree runner",
    change:
      "Replace the hook body that exports the index and runs the staged runner with `node scripts/pre-commit.mjs`, " +
      "the round-1 body, which runs whatever the working tree holds.",
    mutations: [
      {
        file: "package.json",
        from: '"pre-commit": "rm -rf .pre-commit-snapshot && git checkout-index --all --prefix=.pre-commit-snapshot/ && node .pre-commit-snapshot/scripts/pre-commit.mjs"',
        to: '"pre-commit": "node scripts/pre-commit.mjs"',
      },
    ],
    expectRed: ["still runs the staged gate when the working-tree runner was emptied", "passes when the staged file is fine"],
  },
  {
    id: "safe-integer-check",
    title: "Safe-integer CHECK removed from the table",
    change:
      "Drop the amount_yen safe-integer CHECK from the migration. The API still validates, " +
      "so only the test that writes to the table directly can notice.",
    mutations: [
      {
        file: MIGRATION,
        from:
          ",\n  -- The app reads amounts as JS numbers; anything beyond 2^53 - 1 would lose precision.\n" +
          "  constraint ledger_entries_amount_yen_safe_integer\n" +
          "    check (amount_yen between -9007199254740991 and 9007199254740991)",
        to: "",
      },
    ],
    expectRed: ["rejects an amount outside the JS safe-integer range"],
  },
];

function hashTree(relPaths) {
  const hash = createHash("sha256");
  const walk = (abs) => {
    if (statSync(abs).isDirectory()) {
      for (const name of readdirSync(abs).sort()) walk(path.join(abs, name));
    } else {
      hash.update(path.relative(root, abs));
      hash.update(readFileSync(abs));
    }
  };
  for (const rel of relPaths) walk(path.join(root, rel));
  return hash.digest("hex");
}

function freshCopy(name) {
  const dir = path.join(scratch, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const rel of COPIED) cpSync(path.join(root, rel), path.join(dir, rel), { recursive: true });
  return dir;
}

function applyMutation(dir, { file, from, to }) {
  const target = path.join(dir, file);
  const source = readFileSync(target, "utf8");
  const occurrences = source.split(from).length - 1;
  if (occurrences !== 1) {
    throw new Error(`Mutation target in ${file} found ${occurrences} times (expected 1). Update scripts/prove-guards.mjs.`);
  }
  writeFileSync(target, source.replace(from, to));
}

async function dropDatabase(name) {
  const admin = new URL(baseUrl);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    await client.query(`drop database if exists ${name} with (force)`);
  } finally {
    await client.end();
  }
}

async function runSuite(dir, label) {
  const dbUrl = new URL(baseUrl);
  dbUrl.pathname = `/ledger_guard_${label.replace(/[^a-z0-9]/g, "_")}_test`;
  const dbName = assertDisposable(dbUrl.toString(), { requireSuffix: "_test" });
  const jsonFile = path.join(dir, "vitest-result.json");
  const run = await new Promise((resolve) => {
    const child = spawn(
      path.join(root, "node_modules/.bin/vitest"),
      ["run", "--reporter=default", "--reporter=json", `--outputFile.json=${jsonFile}`],
      { cwd: dir, env: { ...process.env, TEST_DATABASE_URL: dbUrl.toString(), NO_COLOR: "1", FORCE_COLOR: "0", CI: "1" } },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
  await dropDatabase(dbName);
  const output = `${run.stdout}${run.stderr}`.replaceAll(dir, "<scratch-copy>");
  let tests = [];
  try {
    const report = JSON.parse(readFileSync(jsonFile, "utf8"));
    tests = report.testResults.flatMap((file) =>
      file.assertionResults.map((t) => ({
        name: t.fullName,
        status: t.status,
        reason: (t.failureMessages?.[0] ?? "").split("\n")[0].replaceAll(dir, "<scratch-copy>"),
      })),
    );
  } catch {
    // No JSON means vitest itself crashed; the empty list fails the assertions below.
  }
  return { exitCode: run.status, output, tests };
}


// The script writes docs/evidence/ on purpose. Everything else must be left
// as it was: the copied sources (hashed, including package.json) and the rest
// of `git status`.
const statusOutsideEvidence = () =>
  spawnSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: root, encoding: "utf8" })
    .stdout.split("\n")
    .filter((line) => line && !line.slice(3).startsWith("docs/evidence/"))
    .join("\n");
const sourceHashBefore = hashTree(COPIED);
const statusBefore = statusOutsideEvidence();
rmSync(scratch, { recursive: true, force: true });
mkdirSync(path.join(evidenceDir, "guard-proof"), { recursive: true });
for (const name of readdirSync(path.join(evidenceDir, "guard-proof"))) {
  if (name.endsWith(".txt")) rmSync(path.join(evidenceDir, "guard-proof", name));
}

const results = [];
let allOk = true;

// Each run has its own scratch copy and database, so they can run side by
// side; results are printed in a fixed order afterwards.
const CONCURRENCY = Number(process.env.PROVE_GUARDS_CONCURRENCY ?? 4);
async function pool(tasks) {
  const results = new Array(tasks.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, tasks.length) }, async () => {
      while (next < tasks.length) {
        const i = next++;
        results[i] = await tasks[i]();
      }
    }),
  );
  return results;
}
const [baseline, restored, ...reds] = await pool([
  () => runSuite(freshCopy("baseline"), "baseline"),
  () => runSuite(freshCopy("restored"), "restored"),
  ...GUARDS.map((guard) => () => {
    const dir = freshCopy(guard.id);
    for (const mutation of guard.mutations) applyMutation(dir, mutation);
    return runSuite(dir, guard.id);
  }),
]);

console.log(`Baseline: unmodified copy must be green (runs ${CONCURRENCY} at a time)`);
const baselineGreen = baseline.exitCode === 0 && baseline.tests.length > 0 && baseline.tests.every((t) => t.status === "passed");
writeFileSync(path.join(evidenceDir, "guard-proof/baseline-green.txt"), baseline.output);
console.log(`  ${baselineGreen ? "GREEN" : "NOT GREEN"} (${baseline.tests.length} tests)`);
allOk &&= baselineGreen;

for (const [index, guard] of GUARDS.entries()) {
  console.log(`\nGuard: ${guard.id} (${guard.title})`);
  const red = reds[index];
  writeFileSync(path.join(evidenceDir, `guard-proof/${guard.id}-red.txt`), red.output);

  const failed = red.tests.filter((t) => t.status === "failed");
  const check = evaluateGuard({
    fragments: guard.expectRed,
    baselineNames: baseline.tests.map((t) => t.name),
    failedNames: failed.map((t) => t.name),
    exitCode: red.exitCode,
  });
  const { expected, missing } = check;
  const unexpected = failed.filter((t) => check.unexpected.includes(t.name));
  const redOk = check.ok && red.tests.length > 0;
  const fragmentsNote = `${guard.expectRed.length} fragment${guard.expectRed.length === 1 ? "" : "s"}`;
  console.log(`  removed  -> ${failed.length} red; expected ${expected.length} (${fragmentsNote}): ${redOk ? "OK" : "MISMATCH"}`);
  for (const t of failed) console.log(`     red: ${t.name}\n          ${t.reason}`);
  for (const m of missing) console.log(`     expected red but passed: ${m}`);
  for (const t of unexpected) console.log(`     unexpected red: ${t.name}`);

  results.push({ guard, red, failed, expected, missing, unexpected, redOk });
  allOk &&= redOk;
}

// Restoring means a fresh, unmodified copy, which is byte-identical for every
// guard, so one restored run serves all of them.
console.log("\nRestored: one fresh unmodified copy must be green");
const greenOk = restored.exitCode === 0 && restored.tests.length > 0 && restored.tests.every((t) => t.status === "passed");
writeFileSync(path.join(evidenceDir, "guard-proof/restored-green.txt"), restored.output);
console.log(`  ${greenOk ? "GREEN" : "NOT GREEN"} (${restored.tests.length} tests)`);
allOk &&= greenOk;

const sourcesUnchanged = sourceHashBefore === hashTree(COPIED);
const statusUnchanged = statusBefore === statusOutsideEvidence();
allOk &&= sourcesUnchanged && statusUnchanged;
rmSync(scratch, { recursive: true, force: true });

const lines = [
  "# Guard proof evidence",
  "",
  `Generated by \`npm run prove-guards\` on ${new Date().toISOString()} (Node ${process.version}).`,
  "Each guard is removed in a scratch copy with its own throwaway database. The script writes only `docs/evidence/`.",
  "",
  `- Baseline (no changes): ${baselineGreen ? "green" : "NOT green"}, ${baseline.tests.length} tests.`,
  `- Sources unchanged after the run (sha256 of the copied sources, including package.json): ${sourcesUnchanged ? "yes" : "NO"}.`,
  `- \`git status\` outside docs/evidence/ unchanged after the run: ${statusUnchanged ? "yes" : "NO"}.`,
  `- Restored (one fresh unmodified copy, byte-identical for every guard): ${greenOk ? "green" : "NOT green"}, ${restored.tests.length} tests. [Output](guard-proof/restored-green.txt)`,
  `- Overall: **${allOk ? "PASS" : "FAIL"}**`,
  "",
  "Expected red is every baseline test whose name contains one of the guard's fragments. All of them must turn red, and no other test may.",
  "",
  "| Guard removed | Expected red (tests, from fragments) | Actually red | Result |",
  "|---|---:|---:|---|",
  ...results.map(
    (r) =>
      `| \`${r.guard.id}\`: ${r.guard.title} | ${r.expected.length} (${r.guard.expectRed.length} fragment${r.guard.expectRed.length === 1 ? "" : "s"}) | ${r.failed.length} | ${r.redOk ? "all expected red, nothing else" : "MISMATCH"} |`,
  ),
  "",
];
for (const r of results) {
  lines.push(`## \`${r.guard.id}\``, "", r.guard.change, "", "Tests that turned red, with the first line of each failure:", "");
  for (const t of r.failed) lines.push(`- ${t.name}  \n  \`${t.reason.replaceAll("`", "'")}\``);
  if (r.missing.length) lines.push("", `Expected red but passed: ${r.missing.join("; ")}`);
  if (r.unexpected.length) lines.push("", `Unexpected red: ${r.unexpected.map((t) => t.name).join("; ")}`);
  lines.push(
    "",
    `Full output: [red](guard-proof/${r.guard.id}-red.txt), [restored green](guard-proof/restored-green.txt)`,
    "",
  );
}
writeFileSync(path.join(evidenceDir, "guard-proof.md"), lines.join("\n"));

console.log(`\nSources unchanged: ${sourcesUnchanged ? "yes" : "NO"}; git status outside docs/evidence/ unchanged: ${statusUnchanged ? "yes" : "NO"}`);
console.log(`Evidence: docs/evidence/guard-proof.md`);
console.log(allOk ? "PROVE-GUARDS: PASS" : "PROVE-GUARDS: FAIL");
process.exit(allOk ? 0 : 1);
