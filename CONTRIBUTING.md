# Contributing

## One gate

`npm run check` (typecheck, lint, tests against Postgres) is the only gate. The
pre-commit hook runs it, and CI runs the same command. Start Postgres first with
`npm run db:up`. Do not bypass the hook (`--no-verify`, `SKIP_SIMPLE_GIT_HOOKS`);
if the gate is wrong, fix the gate.

`npm run prove-guards` runs in CI as a separate job. Run it locally when you
touch a protection (the unique constraint, the CHECK, request validation).

## Branches

- `main` is protected on GitHub (since 2026-12-03). The local early stops (the
  push wrapper, the PreToolUse hook and the permission list) come first. Work
  happens on `feat/*`, `fix/*` or `docs/*` branches.
- An agent may push those branches, only through `npm run push`
  (`scripts/push-branch.mjs`: the current branch, to the same name, no flags).
  Merging to `main` and deploying are done by a human.
- Branch protection on `main` (active): the three CI checks are required and
  must be up to date (`npm run check (same gate as pre-commit)`,
  `npm run prove-guards`, `gitleaks (pinned)`); a pull request is required, with
  0 approvals because the sole owner cannot approve their own pull request; stale
  reviews are dismissed; conversations must be resolved; it applies to admins;
  force pushes and deletions are off. The repository allows merge commits only.
  This is the real control. The local `.claude/settings.json` list is an early
  stop.

## Commits

- [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.
  The `commit-msg` hook checks the subject line.
- Small commits, each made when its step is done, so the history is a real trail.
- When an AI agent helped write a commit, end the message with:

  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  ```

  Keep it on every commit that lands on `main`. **Merge with a merge commit; do
  not squash**: squash merges can silently drop the trailer and collapse the
  step-by-step history, and then nobody can tell later how AI-written changes
  fared (fix share, reverts, escaped defects). Enforced on GitHub: squash and rebase merging are disabled.

## Review

The author never approves their own change. Agent-written changes go through
the read-only `reviewer` agent (`.claude/agents/reviewer.md`) and then a human.
Changes to money handling are never auto-merged.

## Adding a rule

Fix a repeated mistake as high up as possible: make it impossible in the code,
then a lint rule or type, then a test, and only then a line of prose. Add a row to
`docs/rules.md`, and prove the check fails on the original mistake (a lint
fixture in `tests/fixtures/lint/`, or a guard in `scripts/prove-guards.mjs`).
