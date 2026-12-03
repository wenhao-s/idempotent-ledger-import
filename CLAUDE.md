# Working in this repo

A small sample: mock ledger events imported exactly once. Mock data only.
Read `docs/acceptance.md` first; it defines "done".

## Where rules live

Most rules here are enforced by code, lint or tests, not by this file.
`docs/rules.md` lists every rule with its enforcer. If a rule can be checked,
add the check and a row there instead of a line here.

## What only prose can say

- Change behaviour by changing `docs/acceptance.md` and its test together.
  (Enforcer: reviewer agent, PR checklist.)
- When a review comment repeats, turn it into a lint rule, type or test, and
  prove it fires on the original mistake (see `tests/lint-rules.test.ts`,
  `scripts/prove-guards.mjs`). Don't add another line here.
- A new protection gets a guard in `scripts/prove-guards.mjs`.
- Comments: keep the "why" a reader cannot recover from the code (a
  constraint, a vendor quirk). Delete "what" comments and justifications.
- Don't write extra markdown files unless asked.

## Loop

- After edits, the PostToolUse hook lints the file and typechecks.
- Work on a feature branch. Commit as you go; the pre-commit hook runs
  `npm run check`. Never skip it.
- Before handing back, run `/verify`. The `reviewer` agent judges the
  change; you don't approve your own work.
- You may push `feat/*`, `fix/*`, `docs/*`. Merging to `main` and deploying
  are done by a human (`.claude/settings.json`; branch protection on `main`).
- Commits: Conventional Commits, with the trailer
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
