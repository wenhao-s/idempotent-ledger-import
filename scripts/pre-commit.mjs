// pre-commit hook: run the gate on the staged snapshot, not on the working
// tree, so an unstaged edit can neither break nor rescue a commit. Then scan
// the staged changes for secrets with the gitleaks image pinned in CI.
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { exportStaged } from "./lib/snapshot.mjs";

const root = path.resolve(import.meta.dirname, "..");
// Inside the repo so the snapshot resolves node_modules from the root.
const snapshot = path.join(root, ".pre-commit-snapshot");

function checkSnapshot() {
  try {
    exportStaged(root, snapshot);
    console.log("pre-commit: npm run check on the staged snapshot (.pre-commit-snapshot/)");
    return spawnSync("npm", ["run", "check"], { cwd: snapshot, stdio: "inherit" }).status ?? 1;
  } finally {
    rmSync(snapshot, { recursive: true, force: true });
  }
}
const status = checkSnapshot();
if (status !== 0) process.exit(status);

const image = readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8").match(
  /ghcr\.io\/gitleaks\/gitleaks:v[\d.]+@sha256:[0-9a-f]{64}/,
)?.[0];
console.log("pre-commit: gitleaks on the staged changes");
const leaks = spawnSync(
  "docker",
  ["run", "--rm", "-v", `${root}:/repo`, "-w", "/repo", image, "git", "--pre-commit", "--staged", "--redact", "--no-banner", "/repo"],
  { stdio: "inherit" },
);
process.exit(leaks.status ?? 1);
