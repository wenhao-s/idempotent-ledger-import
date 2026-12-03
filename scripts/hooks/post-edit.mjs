// Claude Code PostToolUse hook: lint the edited file and typecheck the project,
// so the agent sees a broken rule seconds after the edit, not at commit time.
// Exit code 2 sends stderr back to the agent as feedback.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const filePath = input.tool_input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

if (!filePath || !/\.(ts|tsx|mjs|js)$/.test(filePath) || path.relative(root, filePath).startsWith("..")) {
  process.exit(0);
}

const bin = (name) => path.join(root, "node_modules/.bin", name);
const failures = [];

const lint = spawnSync(bin("eslint"), ["--max-warnings", "0", "--no-warn-ignored", filePath], { cwd: root, encoding: "utf8" });
if (lint.status !== 0) failures.push(`ESLint (${path.relative(root, filePath)}):\n${lint.stdout}${lint.stderr}`);

const types = spawnSync(bin("tsc"), ["--noEmit", "--pretty", "false"], { cwd: root, encoding: "utf8" });
if (types.status !== 0) failures.push(`TypeScript:\n${types.stdout}${types.stderr}`);

if (failures.length > 0) {
  console.error(failures.join("\n").trim());
  process.exit(2);
}
