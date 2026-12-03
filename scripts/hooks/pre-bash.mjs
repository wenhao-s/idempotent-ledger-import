// Claude Code PreToolUse hook for Bash: blocks commands that cross the
// autonomy line (skip the gate, push directly, merge, approve, deploy, write
// files through allowed commands). It is an early stop, not the guarantee:
// it blocks the spellings listed in tests/autonomy-line.test.ts. Exit code 2
// blocks the call and sends stderr back to the agent. It fails closed: bad
// input or an internal error also blocks (and settings.json adds `|| exit 2`).
import { readFileSync } from "node:fs";

function block(message) {
  console.error(`Blocked by scripts/hooks/pre-bash.mjs: ${message}`);
  process.exit(2);
}

try {
  const { checkCommand } = await import("../lib/autonomy.mjs");
  const input = JSON.parse(readFileSync(0, "utf8"));
  const command = input?.tool_input?.command;
  if (typeof command !== "string") block("no command string in the hook input; failing closed.");
  const reason = checkCommand(command);
  if (reason) block(reason);
} catch (error) {
  block(`the hook could not check this command (${error.message}); failing closed.`);
}
