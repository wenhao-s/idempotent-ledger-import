// The commit-msg hook is part of the audit trail, so it gets a test like any other guard.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const script = path.resolve(import.meta.dirname, "../scripts/check-commit-msg.mjs");

function check(message: string) {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "commit-msg-")), "COMMIT_EDITMSG");
  writeFileSync(file, message);
  return spawnSync(process.execPath, [script, file], { encoding: "utf8" });
}

describe("commit-msg hook", () => {
  it("accepts a Conventional Commit subject", () => {
    expect(check("feat(api): import endpoint\n\nBody.\n").status).toBe(0);
  });

  it("rejects a free-form subject and says how to fix it", () => {
    const result = check("bad subject\n");

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Use: type(scope): summary");
  });

  it("rejects a subject longer than 72 characters", () => {
    expect(check(`docs: ${"x".repeat(80)}\n`).status).toBe(1);
  });
});
