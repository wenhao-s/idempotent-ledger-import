// commit-msg hook: enforce Conventional Commits on the subject line.
import { readFileSync } from "node:fs";

const file = process.argv[2];
const subject = readFileSync(file, "utf8").split("\n")[0] ?? "";
const pattern = /^(feat|fix|docs|test|refactor|perf|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: \S.{0,71}$/;

if (!pattern.test(subject) && !subject.startsWith("Merge ")) {
  console.error(
    `Commit subject is not a Conventional Commit:\n  ${subject}\n` +
      "Use: type(scope): summary  (types: feat fix docs test refactor perf build ci chore revert; max 72 chars).\n" +
      "Keep the AI co-author trailer when an agent helped: see CONTRIBUTING.md.",
  );
  process.exit(1);
}
