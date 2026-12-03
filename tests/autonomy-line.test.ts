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

describe.each(READINGS)("autonomy line: skipping the gate, `:*` read as %s (review round 1, B3)", (reading) => {
  it.each([
    ["git commit -m msg -n"],
    ["git commit -anm msg"],
    ["git commit -m msg --no-verif"],
    ["git commit --no-v -m msg"],
    ["git -c core.hooksPath=/dev/null commit -m msg"],
    ["git -c CORE.HOOKSPATH=x commit -m msg"],
    ["git config core.hooksPath /tmp/none"],
    ["git config --local core.hookspath x"],
    ["SKIP_SIMPLE_GIT_HOOKS=1 git commit -m msg"],
    ["env SKIP_SIMPLE_GIT_HOOKS=1 git commit -m msg"],
    ["export SKIP_SIMPLE_GIT_HOOKS=1"],
    ["GIT_CONFIG_PARAMETERS=\"'core.hooksPath=x'\" git commit -m msg"],
    ["npm run check && git commit -nm msg"],
    ["git -C . push origin feat/x"],
    ['bash -c "git commit -n -m x"'],
    ["eval git commit --no-verify -m x"],
  ])("stops %s", (command) => {
    expect(STOPPED).toContain(decide(command, reading));
  });

  it.each([
    ["git commit -F msg.txt"],
    ['git commit -m "fix -n handling"'],
    ["git commit -am msg"],
    ['git commit -m "--no-verify is denied"'],
    ["git status --short"],
    ["npm run check"],
  ])("still allows %s", (command) => {
    expect(decide(command, reading)).toBe("allow");
  });
});
