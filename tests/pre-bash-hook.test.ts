// The PreToolUse hook must fail closed: a crash or bad input blocks the call
// instead of letting it run (review round 2, R2-N1).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadSettings } from "./helpers/permissions";

const root = path.resolve(import.meta.dirname, "..");
const hook = path.join(root, "scripts/hooks/pre-bash.mjs");
const run = (input: string) => spawnSync(process.execPath, [hook], { input, encoding: "utf8" });

describe("pre-bash hook", () => {
  it.each([["not json"], ['{"tool_input": '], ['{"tool_input": {"command": 42}}']])("blocks on malformed input %j", (input) => {
    const result = run(input);

    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/fail(s|ing)? closed/i);
  });

  it("lets a normal command through", () => {
    expect(run(JSON.stringify({ tool_input: { command: "npm run check" } })).status).toBe(0);
  });

  it("is wired so that any other failure of the hook process also blocks", () => {
    const commands = (loadSettings().hooks?.PreToolUse ?? []).flatMap((e) => e.hooks.map((h) => h.command));

    expect(commands).toContainEqual(expect.stringMatching(/pre-bash\.mjs" \|\| exit 2$/));
  });
});
