// The guard proof's own check (review round 3, R3-N1): every test a fragment
// names in the baseline must turn red, and nothing else may.
import { describe, expect, it } from "vitest";
import { evaluateGuard } from "../scripts/lib/guard-check.mjs";

const baselineNames = ["refuses the branch main", "refuses the branch release/1.0", "allows the push wrapper"];

describe("evaluateGuard", () => {
  it("passes when every named test turned red and nothing else did", () => {
    const result = evaluateGuard({
      fragments: ["refuses the branch"],
      baselineNames,
      failedNames: ["refuses the branch main", "refuses the branch release/1.0"],
      exitCode: 1,
    });

    expect(result.ok).toBe(true);
    expect(result.expected).toEqual(["refuses the branch main", "refuses the branch release/1.0"]);
  });

  it("fails when a fragment names two tests but only one turned red", () => {
    const result = evaluateGuard({
      fragments: ["refuses the branch"],
      baselineNames,
      failedNames: ["refuses the branch main"],
      exitCode: 1,
    });

    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(["refuses the branch release/1.0"]);
  });

  it("fails when a test outside the expected set turned red", () => {
    const result = evaluateGuard({
      fragments: ["refuses the branch main"],
      baselineNames,
      failedNames: ["refuses the branch main", "allows the push wrapper"],
      exitCode: 1,
    });

    expect(result.ok).toBe(false);
    expect(result.unexpected).toEqual(["allows the push wrapper"]);
  });

  it("fails when a fragment names no baseline test", () => {
    expect(evaluateGuard({ fragments: ["no such test"], baselineNames, failedNames: [], exitCode: 1 }).ok).toBe(false);
  });
});
