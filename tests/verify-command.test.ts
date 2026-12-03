// /verify runs with pre-approved tools, so its rules must be as narrow as the
// autonomy line (review round 1, B4).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const ciImage = read(".github/workflows/ci.yml").match(/\S+\/gitleaks:v[\d.]+@sha256:[0-9a-f]{64}/)?.[0];
const allowedTools = (read(".claude/commands/verify.md").match(/^allowed-tools: (.*)$/m)?.[1] ?? "")
  .split(/,\s*(?=Bash\()/)
  .map((s) => s.trim());

describe("/verify allowed tools", () => {
  it("CI pins the org-owned gitleaks image by tag and digest (review round 2, R2-names)", () => {
    expect(ciImage).toMatch(/^ghcr\.io\/gitleaks\/gitleaks:v8\.30\.0@sha256:[0-9a-f]{64}$/);
  });

  it.each([["scripts/verify.mjs"], ["scripts/pre-commit.mjs"]])("%s reads the same pin from ci.yml", (file) => {
    const pattern = read(file).match(/match\(\s*(\/.+?\/),?\s*\)/s)?.[1];
    expect(pattern).toBeDefined();
    const regex = new RegExp(pattern!.slice(1, -1));
    expect(read(".github/workflows/ci.yml").match(regex)?.[0]).toBe(ciImage);
  });

  it("has no docker rule at all; npm run verify builds the docker argv itself (review round 2, R2-B2)", () => {
    expect(allowedTools.filter((t) => t.startsWith("Bash(docker"))).toEqual([]);
  });

  it("allows exactly the commands on this list (review round 2, R2-N5)", () => {
    expect(allowedTools).toEqual(["Bash(npm run verify)"]);
  });

  it("has no trailing-wildcard rule, multi-word ones included", () => {
    expect(allowedTools.filter((t) => /^Bash\([^*]+ \*\)$/.test(t))).toEqual([]);
  });
});
