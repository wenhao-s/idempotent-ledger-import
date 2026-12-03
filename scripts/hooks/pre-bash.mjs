// Claude Code PreToolUse hook for Bash: blocks commands that cross the
// autonomy line (skip the gate, push directly, merge, approve, deploy).
// Permission patterns cannot parse flags; this can. Exit code 2 blocks the
// call and sends stderr back to the agent.
import { readFileSync } from "node:fs";
import { checkCommand } from "../lib/autonomy.mjs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const command = input.tool_input?.command;
if (typeof command === "string") {
  const reason = checkCommand(command);
  if (reason) {
    console.error(`Blocked by scripts/hooks/pre-bash.mjs: ${reason}`);
    process.exit(2);
  }
}
