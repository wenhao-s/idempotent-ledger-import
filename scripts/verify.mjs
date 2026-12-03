// `npm run verify`: the /verify sequence, with its full output written to
// docs/evidence/verify-latest.txt so evidence is never an excerpt.
// Stops at the first failing step, but still writes what ran.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "docs/evidence/verify-latest.txt");
const image = readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8").match(
  /ghcr\.io\/gitleaks\/gitleaks:v[\d.]+@sha256:[0-9a-f]{64}/,
)?.[0];
if (!image) throw new Error("No pinned gitleaks image found in .github/workflows/ci.yml.");

const gitleaks = (mode) => ["docker", "run", "--rm", "-v", `${root}:/repo`, "-w", "/repo", image, mode, "--redact", "--no-banner", "--no-color", "/repo"];
const steps = [
  ["npm", "run", "db:up"],
  ["npm", "run", "check"],
  ["npm", "run", "prove-guards"],
  gitleaks("dir"),
  gitleaks("git"),
  ["git", "status", "--short"],
];

const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();
const lines = [
  "# Output of `npm run verify` (scripts/verify.mjs), unedited except: the repo path is shown as <repo>, colour codes removed,",
  "# and for each step its stdout is printed first and its stderr after it (not interleaved as on a terminal).",
  `# Started ${new Date().toISOString()} on ${git("rev-parse", "--abbrev-ref", "HEAD")} at ${git("rev-parse", "--short", "HEAD")} (${git("rev-list", "--count", "--all")} commits in the repo). Node ${process.version}.`,
  "",
];
let failed = false;
for (const argv of steps) {
  const started = new Date().toISOString();
  const run = spawnSync(argv[0], argv.slice(1), { cwd: root, encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" } });
  const text = `${run.stdout}${run.stderr}`.replaceAll(root, "<repo>").replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g"), "").trimEnd();
  lines.push(`$ ${argv.join(" ").replaceAll(root, "<repo>")}`, `# started ${started}, exit ${run.status}`, text || "(no output)", "");
  process.stdout.write(`${argv.slice(0, 3).join(" ")}: exit ${run.status}\n`);
  if (run.status !== 0) {
    failed = true;
    lines.push(`# Stopped: step failed with exit ${run.status}.`);
    break;
  }
}
lines.push(failed ? "VERIFY: FAIL" : "VERIFY: PASS", "");
writeFileSync(out, lines.join("\n"));
console.log(`${failed ? "VERIFY: FAIL" : "VERIFY: PASS"} (full output: docs/evidence/verify-latest.txt)`);
process.exit(failed ? 1 : 0);
