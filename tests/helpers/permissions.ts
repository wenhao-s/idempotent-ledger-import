// Evaluates a Bash command against .claude/settings.json the way the autonomy
// line needs: deny beats ask beats allow, unmatched commands prompt. This is an
// approximation of Claude Code's matcher (`*` matches any characters, compound
// commands are checked part by part), good enough to pin the intent in tests.
// A trailing `:*` is ambiguous (legacy prefix syntax, or a literal colon), so
// callers evaluate under both readings and the settings must hold under each.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

export type Decision = "blocked-by-hook" | "deny" | "ask" | "allow" | "prompt";
export type ColonStar = "legacy-prefix" | "literal";
export const READINGS: ColonStar[] = ["legacy-prefix", "literal"];

const root = path.resolve(import.meta.dirname, "../..");

interface Settings {
  permissions: { allow: string[]; ask: string[]; deny: string[] };
  hooks?: { PreToolUse?: { matcher: string; hooks: { command: string }[] }[] };
}

export function loadSettings(): Settings {
  return JSON.parse(readFileSync(path.join(root, ".claude/settings.json"), "utf8"));
}

const escape = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");

function bashPatterns(rules: string[], reading: ColonStar): RegExp[] {
  return rules
    .filter((r) => r.startsWith("Bash(") && r.endsWith(")"))
    .map((r) => r.slice(5, -1))
    .map((p) => {
      const legacy = reading === "legacy-prefix" && p.endsWith(":*");
      const prefix = legacy ? p.slice(0, -2) : p;
      const body = prefix.split("*").map(escape).join(".*");
      if (!legacy) return new RegExp(`^${body}$`, "s");
      return new RegExp(prefix.endsWith(" ") ? `^${body}.*$` : `^${body}( .*)?$`, "s");
    });
}

function splitCompound(command: string): string[] {
  return command.split(/\s*(?:&&|\|\||;|\|)\s*/).filter(Boolean);
}

const hookCache = new Map<string, boolean>();

function runPreToolUseHooks(settings: Settings, command: string): boolean {
  const key = JSON.stringify([settings.hooks?.PreToolUse ?? [], command]);
  const cached = hookCache.get(key);
  if (cached !== undefined) return cached;
  const blocked = runHooksUncached(settings, command);
  hookCache.set(key, blocked);
  return blocked;
}

function runHooksUncached(settings: Settings, command: string): boolean {
  for (const entry of settings.hooks?.PreToolUse ?? []) {
    if (!new RegExp(`^(${entry.matcher})$`).test("Bash")) continue;
    for (const hook of entry.hooks) {
      const result = spawnSync("sh", ["-c", hook.command], {
        input: JSON.stringify({ tool_name: "Bash", tool_input: { command } }),
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
        encoding: "utf8",
      });
      if (result.status === 2) return true;
    }
  }
  return false;
}

export function decide(command: string, reading: ColonStar, settings = loadSettings()): Decision {
  if (runPreToolUseHooks(settings, command)) return "blocked-by-hook";
  const parts = splitCompound(command);
  const { allow, ask, deny } = settings.permissions;
  const any = (rules: string[]) => parts.some((p) => bashPatterns(rules, reading).some((re) => re.test(p)));
  const all = (rules: string[]) => parts.every((p) => bashPatterns(rules, reading).some((re) => re.test(p)));
  if (any(deny)) return "deny";
  if (any(ask)) return "ask";
  if (all(allow)) return "allow";
  return "prompt";
}
