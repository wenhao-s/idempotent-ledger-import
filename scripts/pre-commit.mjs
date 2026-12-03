// pre-commit gate runner. The installed hook (package.json "simple-git-hooks")
// exports the index to .pre-commit-snapshot/ and runs this file from there, so
// the runner, its config and the code it checks are all the staged versions:
// an edit in the working tree can neither break nor rescue a commit.
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";

const snapshot = path.resolve(import.meta.dirname, "..");
if (path.basename(snapshot) !== ".pre-commit-snapshot") {
  console.error("Run the gate through the installed git hook (npm ci installs it), not from the working tree.");
  process.exit(1);
}
const repo = process.cwd();

function check() {
  try {
    console.log("pre-commit: npm run check on the staged snapshot (.pre-commit-snapshot/)");
    return spawnSync("npm", ["run", "check"], { cwd: snapshot, stdio: "inherit" }).status ?? 1;
  } finally {
    rmSync(snapshot, { recursive: true, force: true });
  }
}

const image = readFileSync(path.join(snapshot, ".github/workflows/ci.yml"), "utf8").match(
  /ghcr\.io\/gitleaks\/gitleaks:v[\d.]+@sha256:[0-9a-f]{64}/,
)?.[0];
const status = check();
if (status !== 0) process.exit(status);
if (!image) {
  console.error("pre-commit: no pinned gitleaks image in .github/workflows/ci.yml");
  process.exit(1);
}
console.log("pre-commit: gitleaks on the staged changes");
const leaks = spawnSync(
  "docker",
  ["run", "--rm", "-v", `${repo}:/repo`, "-w", "/repo", image, "git", "--pre-commit", "--staged", "--redact", "--no-banner", "/repo"],
  { stdio: "inherit" },
);
process.exit(leaks.status ?? 1);
