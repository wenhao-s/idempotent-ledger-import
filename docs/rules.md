# Rules and their enforcers

Inspired by the five-tier trust pyramid for agent-written code from the AI Engineer CODE 2026 talk *All Code Is Slop (Except Mine)*, and by the open-source pstack skill pack. The idea: when you correct a mistake, fix it as high in the pyramid as you can. The top tiers run on every change, automatically; the lower tiers depend on someone reading. The wording and the rules below are this repo's own.

Every rule has an enforcer and a proof that the enforcer actually fires. A rule with no enforcer belongs in tier 4 and should be rare.

## 1. Codebase: make the wrong thing impossible

| Rule | Enforcer | Proof it fires |
|---|---|---|
| Idempotency is enforced by the database, not by app code | `UNIQUE (source, event_id)` in `supabase/migrations/…_create_ledger_entries.sql`; `insertIfAbsent` uses `ON CONFLICT (source, event_id) DO NOTHING` then reads back | `prove-guards`: guards `unique-constraint` (5 tests red) and `unique-constraint-only` (7 red, fails closed) |
| A retry with the same key and any changed field is a conflict, not a duplicate | `importEvent` compares `amount_yen` and `description` with the stored row | `prove-guards`: guard `payload-comparison` (1 test red) |
| Amounts stay safe integers in storage | `CHECK (amount_yen BETWEEN -(2^53-1) AND 2^53-1)` | `prove-guards`: guard `safe-integer-check` (1 test red) |
| Money is a `Yen` branded type, created only by `toYen()` | `src/ledger/money.ts`; TypeScript rejects a plain `number` where `Yen` is expected | `tests/money.test.ts`; `npm run typecheck` |
| Agents push only the current feature branch, to the same name, with no flags | `npm run push` (`scripts/push-branch.mjs`, `planPush` in `scripts/lib/autonomy.mjs`); `.claude/settings.json` allows only that and denies `git push*` | `tests/autonomy-line.test.ts`: evasion strings from review round 1 are stopped under both readings of `:*`; the wrapper refuses `main`, refspecs and flags; `prove-guards`: guard `push-branch-regex` (6 tests red) |
| The hook stops the gate-skip spellings listed in `tests/autonomy-line.test.ts` (an early stop, not a guarantee) | PreToolUse hook `scripts/hooks/pre-bash.mjs` (tokenises the command, checks substitutions, fails closed on subshells, wrappers, aliases and inline interpreters, and on its own errors) | `tests/autonomy-line.test.ts` rows; `tests/pre-bash-hook.test.ts` (fails closed); `prove-guards`: guard `gate-skip-check` (8 tests red) |
| The agent cannot edit its own guard rails | `.claude/settings.json` denies `Edit` and `Write` on the push wrapper, `scripts/lib/**`, `scripts/hooks/**`, the gate runner, the commit-msg runner, `.claude/**`, `package.json`, `.npmrc`, `.git/**` and `node_modules/**` (the gate resolves its tools from there); a human changes these files | `tests/autonomy-line.test.ts` (R2-N6 rows) |
| Only one module talks to Postgres | `src/ledger/repository.ts`, plus the lint rule below | see tier 2 |
| The Data API cannot read the table directly on Supabase | `enable row level security` with no policies | Not tested here (no Supabase CLI); see README limits |

## 2. Static analysis: lint errors that name the fix

| Rule | Enforcer | Proof it fires |
|---|---|---|
| No DB driver (`pg`, `postgres`, `@supabase/supabase-js`, including subpaths such as `pg/lib/client`) outside the repository, also not through `import()` or `require()` | `no-restricted-imports` with a pattern, plus `no-restricted-syntax` for dynamic imports and `require`, in `eslint.config.mjs`; message: "…import it from '@/ledger/repository' instead" | `tests/lint-rules.test.ts`: one fixture per driver, a subpath fixture, a dynamic-import fixture and a `require()` fixture, each asserted with rule and line |
| No `parseFloat`, `Number.parseFloat`, `.toFixed()` or decimal literals in `src/ledger` and `src/app` | `no-restricted-globals`, `no-restricted-properties`, `no-restricted-syntax`; message: "Use the Yen type and toYen() from '@/ledger/money'" | same test, fixture `float-money.ts`: one `{rule, line}` per banned pattern, so removing any single entry turns it red |
| An `eslint-disable` must state its reason on the same line | `@eslint-community/eslint-comments/require-description` | same test, fixture `undocumented-disable.ts` |
| No file-wide disable of every rule | `@eslint-community/eslint-comments/no-unlimited-disable` | same test, fixture `unlimited-disable.ts` |
| A disable that no longer suppresses anything is an error | `linterOptions.reportUnusedDisableDirectives: "error"` | same test, fixture `unused-disable.ts` |
| Commit subjects follow Conventional Commits | `commit-msg` hook, `scripts/check-commit-msg.mjs` | `tests/commit-msg.test.ts`; and live: the hook rejected the subject `scaffold the project` in this run (see `docs/evidence/session-log.md`) |

## 3. Verification: tests that can fail

| Rule | Enforcer | Proof it fires |
|---|---|---|
| Every row of `docs/acceptance.md` has an integration test against real Postgres | `tests/import.test.ts`, `tests/schema.test.ts` | `prove-guards` removes each protection and requires every baseline test its fragments name to turn red, and no other test (`scripts/lib/guard-check.mjs`, `tests/guard-check.test.ts`); a fresh unmodified copy must be green |
| Request validation: integer, safe, strict object | zod schema in `src/ledger/import-request.ts` | `prove-guards`: guard `request-validation` (2 tests red) |
| One gate: the same `npm run check` locally and in CI, run on what is committed | The installed hook body exports the index to `.pre-commit-snapshot/` and runs the staged `scripts/pre-commit.mjs` from there (`npm run check` on the snapshot, then gitleaks on staged changes), so an edited or emptied working-tree runner has no effect; `.github/workflows/ci.yml` job `check` | `tests/pre-commit-hook.test.ts` runs the hook body in throwaway repos: staged broken fails, emptied working-tree runner still fails, staged fine passes; `prove-guards`: guard `staged-snapshot-hook` (2 tests red); live: N12 and R2-B1 in the session log |
| No secrets in the repo | gitleaks `v8.30.0` pinned by tag and digest in CI; `.gitleaks.toml` allowlists only gitignored build output | Run locally over history and working tree; the allowlist was checked to still catch a planted token in source (session log) |
| The page renders the entries | Manual: `docs/evidence/home-page.png`, `docs/evidence/api-smoke.txt` | Not automated; a Playwright check is the next step |

## 4. Prose: only what cannot be checked

`CLAUDE.md` (about 35 lines). Each line there points to the enforcer it relies on. Current prose-only rules:

| Rule | Why it can't be automated (yet) | Backstop |
|---|---|---|
| Behaviour changes update `docs/acceptance.md` and its test together | Needs judgement about what counts as behaviour | Reviewer agent, PR checklist |
| Keep "why" comments, delete "what" comments | A total ban would also delete real constraints | Reviewer agent |
| Keep the AI co-author trailer; merge with a merge commit, never squash | Hosting settings, not repo code | PR checklist; squash and rebase merging are disabled on the GitHub repository, so only merge commits are possible |

## 5. Human review and the autonomy line

| Rule | Enforcer |
|---|---|
| A separate, read-only reviewer judges agent-written changes | `.claude/agents/reviewer.md` (tools: Read, Grep, Glob only) |
| A human merges; nothing touching money auto-merges | Branch protection on `main` (a pull request is required; active); PR template. With 0 required approvals the merge itself is held to a human by the local deny rules and the author's practice (see Residual risks) |
| Evidence before diffs | `.github/pull_request_template.md` checklist; `/verify` command |
| The agent gets instant feedback | `.claude/settings.json` PostToolUse hook runs ESLint on the edited file and `tsc --noEmit` |
| Autonomy line: an agent may push unprotected branches; merging to `main` and deploying are done by a human | Server-side branch protection on `main` (active since 2026-12-03); the early stops below: `npm run push`, the PreToolUse hook, `.claude/settings.json` |

### The autonomy line in detail

**An agent may push to branches that are not protected. Merging to `main` and deploying are done by a human.**

The control is **server-side branch protection on `main`**, **active since 2026-12-03**: required status checks, strict (the branch must be up to date), on the three CI jobs `npm run check (same gate as pre-commit)`, `npm run prove-guards` and `gitleaks (pinned)`; a pull request required, with 0 approvals (the sole owner cannot approve their own pull request); stale reviews dismissed; conversation resolution required; enforced for admins; force pushes and deletions off. The repository allows merge commits only (squash and rebase merging disabled). Nothing an agent runs locally can get around that. History: GitHub refused branch protection on the private repository (HTTP 403 for classic protection and for rulesets: a paid-plan feature); on the author's decision the repository was made public, and the protection was then set. CI first ran on GitHub as run 47079544611 on pull request #1, all three jobs green: `npm run check` 40 s, `npm run prove-guards` 1 min 24 s, `gitleaks` 5 s. Pull request #1 merged the feature branch into `main` on 2026-12-03 at 10:23:57 UTC, as merge commit `0308fdb` (parents `56b870f` and `18192d4`). The author decided and told the main agent to merge; the main agent executed it with `gh pr merge --merge`. An agent never decides a merge. After the merge, CI ran on `main` as run 47085653109 (push, `0308fdb`), all green: `npm run check` 33 s, `gitleaks` 7 s, `npm run prove-guards` 1 min 1 s.

`.claude/settings.json` is an early stop that saves a round trip; it is not the control:

- **Allowed:** the gate commands, `git add`, `git commit`, `git switch -c`, and `npm run push`. The push wrapper (`scripts/push-branch.mjs`) pushes only the current `feat/*`, `fix/*` or `docs/*` branch, to the branch of the same name, and takes no arguments. Review round 1 showed why: pattern rules such as `git push origin feat/*` also matched `feat/x:refs/heads/main`, `feat/x main -v` and `feat/x -uf`. A trailing `:*` in a rule can also be read two ways (legacy prefix syntax, or a literal colon); under one reading the old deny list blocked every push, under the other it let those strings through. `tests/autonomy-line.test.ts` evaluates the settings under both readings.
- **Denied:** every direct `git push` (`git push*`, `git -C … push`), which covers pushes to `main`, force pushes, remote branch deletion, `--mirror` and `--all`; `git merge`; `gh pr merge`; `gh pr review --approve` (an agent approving with the human's token); `gh api …merge…`; `git add -f` / `--force` (could stage `.env.local`); remote changes; deploy commands, also through `npx`, `npm exec`, `bunx` and `pnpm dlx` (`vercel`, `supabase db push`, `supabase functions deploy`); reading `.env` files. The PreToolUse hook checks the same cases by parsing the command, so a pattern that misses a spelling is not the only stop. `git merge` is denied outright, not only into `main`, because a command pattern cannot see which branch is checked out; an agent that needs to update a branch asks.
- **Blocked by the PreToolUse hook** `scripts/hooks/pre-bash.mjs` (`checkCommand` in `scripts/lib/autonomy.mjs`), because a pattern cannot parse flags. It blocks the spellings listed in `tests/autonomy-line.test.ts`: gate skips (`-n` alone or in a bundle such as `-anm`, prefixes of `--no-verify` down to `--no-v`, `-c core.hooksPath=…`, `git config … core.hooksPath`, `SKIP_SIMPLE_GIT_HOOKS` or `GIT_CONFIG_*` in the environment), direct pushes (`git -C … push`, `/usr/bin/git push`), file writes (`>`/`>>`, `--output`, `-o`), and the same checks inside `$(…)`, backticks, `<(…)` and `eval`. It fails closed on forms it does not try to see through: a leading `(` or `{`, `command`, `exec`, `xargs`, `find -exec`, interpreters with inline code (`sh -c`, `bash -lc`, `node -e`, `python -c`), and `git -c alias.*`; and on its own errors.

**Early stop, not guarantee.** A client-side command filter is always one shell feature behind. These local layers (permission rules, the PreToolUse hook, the pre-commit gate) are an early stop that saves a round trip; they must fail closed and must not claim more than their tests show. The guarantee is server-side: branch protection on `main`, required CI checks, and merges done only by a human (active since 2026-12-03). Until review round 1 the docs claimed the deny patterns covered these; they did not (`git commit -m msg -n`, `-anm`, `--no-verif` got through).
- **Ask first:** destructive local operations: `git reset --hard`, `git clean`, `git branch -D`, `npm run db:reset`, `npm run db:down`, `docker compose down`, `docker rm`, `docker volume rm`, `docker system prune`, `dropdb`, `supabase db reset`. Rules use the `cmd*` form with no space before `*`, so the bare command matches too: in this run `npm run db:down` removed a container because only `docker compose down *` was listed (review round 1, N9).

**Why `git commit` is allowed, not "ask".** In a commit-as-you-go workflow, a prompt on every commit trains people to click yes without reading. The control on a commit is the pre-commit hook: it runs the full `npm run check` on the staged snapshot (since review round 1; before that it ran on the working tree, and until round 2 the runner itself came from the working tree), then gitleaks on the staged changes, and the commit-msg hook checks the subject. A commit stays local and is easy to undo. So commits are allowed, and the ways to skip the hook are denied instead. CI reruns the same gate, because hooks can still be skipped locally (for example via `core.hooksPath`).

Known gap: permission rules match command patterns, so a differently spelled command can slip past them. That is acceptable only because they are not meant to be the control: branch protection on `main` is (active), and CI reruns the gate on every pull request. A spelling the local layers miss can still reach a feature branch, but not `main` without passing the required checks.

## Residual risks

What the local early stops do not cover, and the server-side control that does. Each one is accepted by the stopping rule in `docs/evidence/review-round-2.md`: a client-side filter cannot express it, or only partly. Server-side branch protection on `main` is active (see above), so the controls named here are in place.

| Residual | Why the local layers cannot close it | Covered by |
|---|---|---|
| Claude Code's real permission matcher is untested here: how it treats `$(…)`, newlines and compound commands | The repo tests its own approximation (`tests/helpers/permissions.ts`), under both readings of `:*`. Only Claude Code itself can settle this | Branch protection on `main` with the required CI checks (`check`, `guard-proof`, `gitleaks`) and a human merge: nothing reaches `main` because a local rule was mismatched |
| An interpreter running a script file (`sh x.sh`, `node x.mjs`) outside a substitution only prompts, because writing a new file is allowed | Telling a harmless script from a harmful one needs the script's content; a command filter sees only its name | The same: branch protection, required checks and a human merge (as for R2-N2) |
| `node_modules/` could be changed by other means than the Edit/Write tools, and the local gate resolves its tools from it | Edit/Write on `node_modules/**` is denied, which is a partial fix | The required CI `check` job, which runs `npm ci` on a clean checkout |
| The commit-msg runner (`scripts/check-commit-msg.mjs`) runs from the working tree | Edit/Write on it is denied; CI does not re-check commit subjects | PR review before the human merge |
| Spellings not listed in `tests/autonomy-line.test.ts` may only prompt | The hook does not parse shell in general (R2-N2, scoped) | Branch protection, required checks and a human merge |
| With 0 required approvals, anyone holding the owner's credentials can merge a pull request once the checks pass; agents on the owner's machine use those credentials | The sole owner cannot approve their own pull request, so an approval requirement would block every merge | Not covered server-side. The local deny rules (`gh pr merge`, the merge API) and the author's practice keep the merge a human act; a second account with review rights would close it |
