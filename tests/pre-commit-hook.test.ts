// Runs the installed pre-commit hook body (from package.json) in a throwaway
// repo. The gate must check what is staged, even when the working-tree copy of
// the runner has been overwritten (review round 2, R2-B1).
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const hookBody: string = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))["simple-git-hooks"]["pre-commit"];
// Inside the repo (gitignored), so Docker Desktop can mount it for the gitleaks step.
const base = path.join(root, ".pre-commit-test");
let repo: string;

const sh = (cmd: string) => spawnSync("sh", ["-c", cmd], { cwd: repo, encoding: "utf8" });
const write = (file: string, text: string) => {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), text);
};

function throwawayRepo(name: string) {
  repo = path.join(base, name);
  rmSync(repo, { recursive: true, force: true });
  mkdirSync(repo, { recursive: true });
  write("package.json", JSON.stringify({ name: "throwaway", private: true, scripts: { check: "node check.mjs" } }));
  write(
    "check.mjs",
    'import { readFileSync } from "node:fs";\nif (readFileSync("money.txt", "utf8").includes("broken")) { console.error("check: broken"); process.exit(1); }\n',
  );
  cpSync(path.join(root, "scripts"), path.join(repo, "scripts"), { recursive: true });
  cpSync(path.join(root, ".github"), path.join(repo, ".github"), { recursive: true });
  sh("git init -q && git add -A");
}

afterEach(() => rmSync(base, { recursive: true, force: true }));

describe("pre-commit hook body", () => {
  it("fails when the staged file is broken, even if the working tree is fine", () => {
    throwawayRepo("staged-broken");
    write("money.txt", "broken\n");
    sh("git add money.txt");
    write("money.txt", "fine\n");

    expect(sh(hookBody).status).not.toBe(0);
  });

  it("still runs the staged gate when the working-tree runner was emptied", () => {
    throwawayRepo("runner-emptied");
    write("money.txt", "broken\n");
    sh("git add money.txt");
    write("scripts/pre-commit.mjs", "");

    expect(sh(hookBody).status).not.toBe(0);
  });

  it("passes when the staged file is fine, even if the working tree is broken", () => {
    throwawayRepo("staged-fine");
    write("money.txt", "fine\n");
    sh("git add money.txt");
    write("money.txt", "broken\n");

    const run = sh(hookBody);
    expect(run.stdout + run.stderr).toContain("no leaks found");
    expect(run.status).toBe(0);
  });
});
