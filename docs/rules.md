# Rules and their enforcers

Inspired by the five-tier trust pyramid for agent-written code from the AI Engineer CODE 2026 talk *All Code Is Slop (Except Mine)*, and by the open-source pstack skill pack. The idea: when you correct a mistake, fix it as high in the pyramid as you can. The top tiers run on every change, automatically; the lower tiers depend on someone reading. The wording and the rules below are this repo's own.

Every rule has an enforcer and a proof that the enforcer actually fires. A rule with no enforcer belongs in tier 4 and should be rare.

## 1. Codebase: make the wrong thing impossible

| Rule | Enforcer | Proof it fires |
|---|---|---|
| Idempotency is enforced by the database, not by app code | `UNIQUE (source, event_id)` in `supabase/migrations/…_create_ledger_entries.sql`; `insertIfAbsent` uses `ON CONFLICT (source, event_id) DO NOTHING` then reads back | `prove-guards`: guards `unique-constraint` (5 tests red) and `unique-constraint-only` (7 red, fails closed) |
| Amounts stay safe integers in storage | `CHECK (amount_yen BETWEEN -(2^53-1) AND 2^53-1)` | `prove-guards`: guard `safe-integer-check` (1 test red) |
| Money is a `Yen` branded type, created only by `toYen()` | `src/ledger/money.ts`; TypeScript rejects a plain `number` where `Yen` is expected | `tests/money.test.ts`; `npm run typecheck` |
| Only one module talks to Postgres | `src/ledger/repository.ts`, plus the lint rule below | see tier 2 |
| The Data API cannot read the table directly on Supabase | `enable row level security` with no policies | Not tested here (no Supabase CLI); see README limits |

## 2. Static analysis: lint errors that name the fix

| Rule | Enforcer | Proof it fires |
|---|---|---|
| No DB driver (`pg`, `postgres`, `@supabase/supabase-js`) outside the repository | `no-restricted-imports` in `eslint.config.mjs`; message: "…import it from '@/ledger/repository' instead" | `tests/lint-rules.test.ts` with fixture `tests/fixtures/lint/imports-db-driver.ts` |
| No `parseFloat`, `Number.parseFloat`, `.toFixed()` or decimal literals in `src/ledger` and `src/app` | `no-restricted-globals`, `no-restricted-properties`, `no-restricted-syntax`; message: "Use the Yen type and toYen() from '@/ledger/money'" | same test, fixture `float-money.ts` |
| An `eslint-disable` must state its reason on the same line | `@eslint-community/eslint-comments/require-description`; unused disables are errors | same test, fixture `undocumented-disable.ts` |
| Commit subjects follow Conventional Commits | `commit-msg` hook, `scripts/check-commit-msg.mjs` | `tests/commit-msg.test.ts`; and live: the hook rejected the subject `scaffold the project` in this run (see `docs/evidence/session-log.md`) |

## 3. Verification: tests that can fail

| Rule | Enforcer | Proof it fires |
|---|---|---|
| Every row of `docs/acceptance.md` has an integration test against real Postgres | `tests/import.test.ts`, `tests/schema.test.ts` | `prove-guards` removes each protection and checks that exactly the expected tests go red, then green again |
| Request validation: integer, safe, strict object | zod schema in `src/ledger/import-request.ts` | `prove-guards`: guard `request-validation` (2 tests red) |
| One gate: the same `npm run check` locally and in CI | `simple-git-hooks` pre-commit; `.github/workflows/ci.yml` job `check` | Both call the identical npm script; every commit on the feature branch went through the hook (session log) |
| No secrets in the repo | gitleaks `v8.30.0` pinned by tag and digest in CI; `.gitleaks.toml` allowlists only gitignored build output | Run locally over history and working tree; the allowlist was checked to still catch a planted token in source (session log) |
| The page renders the entries | Manual: `docs/evidence/home-page.png`, `docs/evidence/api-smoke.txt` | Not automated; a Playwright check is the next step |

## 4. Prose: only what cannot be checked

`CLAUDE.md` (about 35 lines). Each line there points to the enforcer it relies on. Current prose-only rules:

| Rule | Why it can't be automated (yet) | Backstop |
|---|---|---|
| Behaviour changes update `docs/acceptance.md` and its test together | Needs judgement about what counts as behaviour | Reviewer agent, PR checklist |
| Keep "why" comments, delete "what" comments | A total ban would also delete real constraints | Reviewer agent |
| Keep the AI co-author trailer; merge with a merge commit, never squash | Hosting settings, not repo code | PR checklist; squash and rebase merging turned off on the hosted repo |

## 5. Human review and the autonomy line

| Rule | Enforcer |
|---|---|
| A separate, read-only reviewer judges agent-written changes | `.claude/agents/reviewer.md` (tools: Read, Grep, Glob only) |
| A human merges; nothing touching money auto-merges | Branch protection on the hosted `main` (required PR review); PR template |
| Evidence before diffs | `.github/pull_request_template.md` checklist; `/verify` command |
| The agent gets instant feedback | `.claude/settings.json` PostToolUse hook runs ESLint on the edited file and `tsc --noEmit` |
| Autonomy line: an agent may push unprotected branches; merging to `main` and deploying are done by a human | Server-side branch protection on `main`; `.claude/settings.json` as an early stop (below) |

### The autonomy line in detail

**An agent may push to branches that are not protected. Merging to `main` and deploying are done by a human.**

The control is **server-side branch protection on `main`**, set by the owner on the hosted repo: required status checks (`check`, `guard-proof`, `gitleaks`), a pull request with an approving review, no force pushes, no deletion, and merge commits only. Nothing an agent runs locally can get around that.

`.claude/settings.json` is an early stop that saves a round trip; it is not the control:

- **Allowed:** the gate commands, `git add`, `git commit`, `git switch -c`, and `git push [-u] origin feat/*`, `fix/*`, `docs/*`.
- **Denied:** bare `git push`; any push to `main` (including `<ref>:main`); force pushes (`--force`, `-f`, `--force-with-lease`, `+ref`); remote branch deletion; `--mirror` and `--all`; `git -C … push`; skipping the hook (`--no-verify`, `-n`, `SKIP_SIMPLE_GIT_HOOKS=`); `git merge`; `gh pr merge`; remote changes; deploy commands (`vercel`, `supabase db push`, `supabase functions deploy`); reading `.env` files. `git merge` is denied outright, not only into `main`, because a command pattern cannot see which branch is checked out; an agent that needs to update a branch asks.
- **Ask first:** destructive local operations: `git reset --hard`, `git clean`, `git branch -D`, `npm run db:reset`, `docker compose down`, `dropdb`, `supabase db reset`.

**Why `git commit` is allowed, not "ask".** In a commit-as-you-go workflow, a prompt on every commit trains people to click yes without reading. The control on a commit is the pre-commit hook: it runs the full `npm run check` on the snapshot, and the commit-msg hook checks the subject. A commit stays local and is easy to undo. So commits are allowed, and the ways to skip the hook are denied instead. CI reruns the same gate, because hooks can still be skipped locally (for example via `core.hooksPath`).

Known gap: permission rules match command patterns, so a differently spelled command can slip past them. That is acceptable only because they are not the control: branch protection on `main` is, and CI reruns the gate on every pull request.
