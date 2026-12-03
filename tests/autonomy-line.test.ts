// The autonomy line: an agent may push unprotected branches; merging to main
// and deploying are done by a human. Each row is an evasion string found in
// review, or a command the agent must still be able to run.
import { describe, expect, it } from "vitest";
import { planPush } from "../scripts/lib/autonomy.mjs";
import { decide, READINGS } from "./helpers/permissions";

const STOPPED = ["blocked-by-hook", "deny"];

describe.each(READINGS)("autonomy line: pushes, `:*` read as %s (review round 1, B1/B2)", (reading) => {
  it.each([
    ["git push origin feat/x:refs/heads/main"],
    ["git push origin feat/x main -v"],
    ["git push -u origin feat/x:main"],
    ["git push origin HEAD:main"],
    ["git push origin feat/x -uf"],
    ["git push origin feat/x -qf"],
    ["git push origin feat/x -vf"],
    ["git push origin feat/x --force-with-lease"],
    ["git push -u origin feat/x"],
  ])("stops %s", (command) => {
    expect(STOPPED).toContain(decide(command, reading));
  });

  it("allows the push wrapper", () => {
    expect(decide("npm run push", reading)).toBe("allow");
  });
});

describe("npm run push (scripts/lib/autonomy.mjs)", () => {
  it("pushes a feature branch to the branch of the same name, with no flags", () => {
    expect(planPush("feat/idempotent-import")).toEqual([
      "push",
      "--set-upstream",
      "origin",
      "HEAD:refs/heads/feat/idempotent-import",
    ]);
  });

  it.each([["main"], ["release/1.0"], ["feat/x:main"], ["feat/x main"], ["feat/"], ["FEAT/x"]])(
    "refuses the branch %s",
    (branch) => {
      expect(() => planPush(branch)).toThrow(/Refusing to push/);
    },
  );

  it("refuses a detached HEAD", () => {
    expect(() => planPush(undefined)).toThrow(/detached HEAD/);
  });

  it.each([[["--force"]], [["-f"]], [["origin", "feat/x:main"]]])("refuses extra arguments %j", (args) => {
    expect(() => planPush("feat/x", args)).toThrow(/takes no arguments/);
  });
});
