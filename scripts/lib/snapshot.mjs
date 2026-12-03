import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";

/**
 * Writes the staged snapshot (the index) of `repoDir` to `dest`, replacing
 * whatever was there. Unstaged edits and untracked files are not included,
 * so a gate run in `dest` checks exactly what is about to be committed.
 */
export function exportStaged(repoDir, dest) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const prefix = `${path.resolve(dest)}${path.sep}`;
  const run = spawnSync("git", ["checkout-index", "--all", `--prefix=${prefix}`], { cwd: repoDir, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`git checkout-index failed: ${run.stderr}`);
}
