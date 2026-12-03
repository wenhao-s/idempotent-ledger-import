// The pre-commit gate runs on the staged snapshot (review round 1, N12).
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { exportStaged } from "../scripts/lib/snapshot.mjs";

let repo: string;
const git = (...args: string[]) => spawnSync("git", args, { cwd: repo, encoding: "utf8" });

afterEach(() => rmSync(repo, { recursive: true, force: true }));

function repoWithStagedFile(content: string) {
  repo = mkdtempSync(path.join(tmpdir(), "snapshot-"));
  git("init", "-q");
  writeFileSync(path.join(repo, "money.ts"), content);
  git("add", "money.ts");
}

describe("exportStaged", () => {
  it("exports the staged version, not a broken unstaged edit or an untracked file", () => {
    repoWithStagedFile("export const fee = 330;\n");
    writeFileSync(path.join(repo, "money.ts"), "export const fee: number = 'broken';\n");
    writeFileSync(path.join(repo, "untracked.ts"), "this is not TypeScript\n");

    const out = path.join(repo, "out");
    exportStaged(repo, out);

    expect(readFileSync(path.join(out, "money.ts"), "utf8")).toBe("export const fee = 330;\n");
    expect(existsSync(path.join(out, "untracked.ts"))).toBe(false);
  });

  it("exports a broken staged file, so the gate still sees it", () => {
    repoWithStagedFile("export const fee: number = 'broken';\n");

    const out = path.join(repo, "out");
    exportStaged(repo, out);

    expect(readFileSync(path.join(out, "money.ts"), "utf8")).toContain("'broken'");
  });
});
