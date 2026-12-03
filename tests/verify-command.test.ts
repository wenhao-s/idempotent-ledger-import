// /verify runs with pre-approved tools, so its rules must be as narrow as the
// autonomy line (review round 1, B4).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const pinnedImage = read(".github/workflows/ci.yml").match(/ghcr\.io\/gitleaks\/gitleaks:v[\d.]+@sha256:[0-9a-f]{64}/)?.[0];
const allowedTools = (read(".claude/commands/verify.md").match(/^allowed-tools: (.*)$/m)?.[1] ?? "")
  .split(/,\s*(?=Bash\()/)
  .map((s) => s.trim());

describe("/verify allowed tools", () => {
  it("CI pins gitleaks by tag and digest", () => {
    expect(pinnedImage).toBeDefined();
  });

  it("allows docker only for the exact gitleaks image CI pins", () => {
    const dockerRules = allowedTools.filter((t) => t.startsWith("Bash(docker"));
    for (const rule of dockerRules) {
      expect(rule).toContain(pinnedImage);
    }
  });

  it("does not allow a bare wildcard for any command", () => {
    expect(allowedTools.filter((t) => /^Bash\([a-z-]+ \*\)$/.test(t) && !/^Bash\(git (status|diff) \*\)$/.test(t))).toEqual([]);
  });
});
