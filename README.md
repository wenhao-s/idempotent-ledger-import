# idempotent-ledger-import

A small sample of **how I program with agentic AI** (Claude Code). The product is deliberately tiny: mock ledger events are imported once and only once. It gives the workflow something real to do. The workflow is what this repo is meant to show.

Personal project, mock data only.

**Final report:** [`docs/report.html`](docs/report.html), a single self-contained file (open it in a browser; it works offline). It covers the walkthrough below, the full guard proof, the three review rounds and the audit trail.

## Five-minute walkthrough

### 1. The loop

```
 1 human          2 agents          3 instant feedback   4 verification          5 separate reviewer    6 human
 defines done ──▶ implement    ──▶  PostToolUse hook ──▶ npm run check      ──▶  read-only agent   ──▶  merges to main
 docs/            builder sub-      lint + typecheck     (pre-commit and CI)     judges the diff        and deploys
 acceptance.md    agent, run by     on every edit        npm run prove-guards    and the evidence       agent may push feature
                  a main agent                           gitleaks                                       branches; main is protected
                                                                                                        (protected since 2026-12-03)
                       ▲                                                                │
                       └─────── a repeated correction becomes a lint rule, type or test ◀┘
```

Every step is a file in this repo, so it can be inspected and rerun. The table under [Where each step lives](#where-each-step-lives) maps them.

### 2. One proof: the checks bite

Green tests mean nothing if they would pass anyway. `npm run prove-guards` removes one protection at a time in a scratch copy with its own throwaway database, requires every test the guard names to turn red and no other test, then checks that an unmodified copy is green again. (Until review round 3 it checked only that each name fragment matched some red test.) Latest real run ([`docs/evidence/guard-proof.md`](docs/evidence/guard-proof.md)):

| Protection removed | Tests that turned red |
|---|---:|
| Unique constraint and its `ON CONFLICT` clause | 5 |
| Unique constraint only (insert code unchanged) | 7 |
| Integer validation in the API | 2 |
| Payload comparison (description dropped) | 1 |
| Push wrapper's branch pattern (accepts anything) | 6 |
| Hook's `-n` check for `git commit` | 6 |
| Hook body runs the working-tree runner (round-1 body) | 2 |
| Safe-integer `CHECK` on the table | 1 |

In each case every test the guard names turned red and no other test did (checked by the script since review round 3), and a fresh unmodified copy was green with all 315 tests.

With the constraint gone, 20 concurrent identical deliveries produce 20 rows instead of 1 (`expected [ 201, 201, … ] to have a length of 1 but got 20`). With only the constraint gone, every import errors instead of silently duplicating: the insert fails closed. An unexpected red also fails the run. The script writes only `docs/evidence/`; it hashes the sources (including `package.json`) and compares `git status` outside `docs/evidence/` before and after.

### 3. One audit-trail fact: the history is real

Every commit on `feat/idempotent-import` was made at the moment its step was done, and the real pre-commit hook ran `npm run check` before each one (on the working tree until review round 1, on the staged snapshot since; see [Limits](#limits-and-what-has-not-been-exercised-yet)). `main` started with only the acceptance criterion and a README stub, committed before any code; pull request #1 merged the branch into it with a merge commit. On 2026-12-03 at 17:08 a `git filter-repo` rewrite replaced a person-derived image namespace in 48 commits: their content passed the gate before the rewrite, and the rewritten objects were not re-gated ([`docs/evidence/history-rewrite.md`](docs/evidence/history-rewrite.md)). [`docs/evidence/commit-times.md`](docs/evidence/commit-times.md) lists, per commit, the author date, committer date and the time git wrote the commit object: each object trails its commit date, for most commits by roughly the hook's run time (outliers are explained in the session log). [`docs/evidence/session-log.md`](docs/evidence/session-log.md) records each gate result as it happened, including the red runs:

- 12:28:18, red: a commit with the subject `scaffold the project` passed the gate but was rejected by the commit-msg hook (`Commit subject is not a Conventional Commit`). Retried with a Conventional Commit subject.
- 12:28:49, red: the schema tests were written before the migration and failed with `relation "ledger_entries" does not exist`. 12:29:00, green once the migration existed. Committed at 12:29:09, through the hook (5 tests).
- 12:34:36, red: the working-tree secret scan found 8 hits, all random preview keys in Next.js's gitignored `.next/` output. Fixed with a narrow allowlist that was checked to still catch a planted token in source.
- 15:20:42, red, after review round 1: the reviewer's evasion strings became a test table, and against the old permission list, read with a literal `:*`, 6 pushes (including `feat/x:refs/heads/main` and a bundled `-uf` force push) were auto-allowed. (Read as the legacy prefix syntax, the old list blocked every push instead.) 15:21:12, green once pushes go only through `npm run push`. Most accepted findings went the same way: a test or guard first, red against the old behaviour, then the fix. The exceptions are in the session log: N1 had no red, two B3 rows were added after the fix, and the N10/N11 rows were green on first run against the current settings and shown red against the pre-review settings ([review round 1](docs/evidence/review-round-1.md), [round 2](docs/evidence/review-round-2.md)).

### 4. The autonomy line

**An agent may push to branches that are not protected. Merging to `main` and deploying are done by a human.**

`.claude/settings.json` allows commits, and pushes only through `npm run push`, which pushes the current `feat/*`, `fix/*` or `docs/*` branch to the same name and takes no flags. It denies every direct `git push`, `git merge`, `gh pr merge` and deploy commands, and a PreToolUse hook (`scripts/hooks/pre-bash.mjs`) blocks the spellings listed in `tests/autonomy-line.test.ts` (gate skips such as `-n` in a bundle or `--no-verif`, file writes, command substitution, aliases, subshells, inline interpreters) and fails closed on the structural forms listed there (subshells, wrappers such as `xargs`, inline interpreters, git aliases) and on its own errors. It does not parse shell in general, so other spellings may only prompt. Destructive local operations ask first. These are early stops, not the control: the real enforcement is **server-side branch protection on `main`**, active since 2026-12-03 (required checks, a pull request, no force push; the repository allows merge commits only). The settings are in [`docs/rules.md`](docs/rules.md).

---

## Reference

### Where each step lives

| Step | Where |
|---|---|
| Define done before code | [`docs/acceptance.md`](docs/acceptance.md), the first commit on `main`, before any code |
| Instant feedback after each agent edit | `.claude/settings.json` PostToolUse hook → `scripts/hooks/post-edit.mjs` |
| One gate, same locally and in CI | `npm run check` in the pre-commit hook and `.github/workflows/ci.yml` |
| Prove the tests actually protect something | `npm run prove-guards` → [`docs/evidence/guard-proof.md`](docs/evidence/guard-proof.md) |
| The author never judges its own work | `.claude/agents/reviewer.md` (Read, Grep, Glob only) |
| Repeated steps as one command | `.claude/commands/verify.md` (`/verify`) |
| Autonomy line | `npm run push`, `scripts/hooks/pre-bash.mjs`, `.claude/settings.json`; branch protection on `main` (active) |
| Every rule and what enforces it | [`docs/rules.md`](docs/rules.md) |
| What happened, in order | [`docs/evidence/session-log.md`](docs/evidence/session-log.md) |

### Define done first

The target was written before any code: *the same mock ledger event, delivered twice, sequentially or concurrently, is recorded exactly once; the same `(source, event_id)` with a different amount is a conflict and the original row is kept.* The criterion and the mock data come from my prep plan; the agent wrote them down as a table. Each row of `docs/acceptance.md` is an integration test against real Postgres, so "done" is something a machine can check.

### An environment that makes agent output trustworthy

The rules follow the five-tier trust pyramid for agent-written code from the AI Engineer CODE 2026 talk *All Code Is Slop (Except Mine)*: fix a mistake as high up as you can, because the top tiers run on every change and the bottom tiers depend on someone reading.

| Tier | Here |
|---|---|
| 1. Codebase | Idempotency is a database constraint, not app logic; money is a `Yen` integer type; one module talks to Postgres |
| 2. Static analysis | ESLint errors that name the fix ("import it from '@/ledger/repository' instead", "use toYen()"); each rule proven on a bad fixture |
| 3. Verification | 315 tests: 14 against real Postgres, the rest on money, lint rules, hooks, the gate runner and the autonomy line; the guard proof (8 guards) |
| 4. Prose | `CLAUDE.md`, short, only what can't be checked, each line pointing to its enforcer |
| 5. Human review | Read-only reviewer agent, PR evidence checklist, a human merges |

When a review comment repeats, it becomes a lint rule, type or test, it is proven to fire on the original mistake, it gets a row in `docs/rules.md`, and any prose saying the same thing is deleted. The lint rules here were seeded from common agent mistakes with money and data access, not from incidents in this repo.

### Multi-agent workflow

How I usually work: implementation is usually done by a main agent (Claude Opus 5.5) that orchestrates several subagents and background agents, which often run on different, cheaper models to control cost. The main agent governs what the subagents do: it hands out scoped tasks, checks their results against the gates, and decides what goes back to them.

What happened in this repo ([session log](docs/evidence/session-log.md)):

1. **Human (me):** wrote the plan, including the acceptance criterion and the mock data, and the rules for this rebuild.
2. **Main agent:** turned the plan into a scoped brief for the builder.
3. **Builder subagent:** built this branch step by step: a step, the gate, a commit, then the next step. It stopped at "ready for review" and did not review its own work.
4. **Reviewer subagent:** a separate, read-only agent that the main agent ran on the branch diff, using `.claude/agents/reviewer.md`. Round 1: request changes, 6 blocking and 17 non-blocking ([report](docs/evidence/review-round-1-reviewer-report.md)). Round 2, on the round-1 fixes: request changes, 4 blocking and 10 non-blocking ([report](docs/evidence/review-round-2-reviewer-report.md)). Round 3, final and narrow: request changes, 2 blocking and 5 non-blocking, plus 4 residual items ([report](docs/evidence/review-round-3-reviewer-report.md)).
5. **Main agent:** triaged every finding ([round 1](docs/evidence/review-round-1.md), [round 2](docs/evidence/review-round-2.md)). It partly accepted one (the name-scan denylist stays outside the repo, because it contains the names it keeps out), scoped one (no general shell parser), and recorded two findings as its own mistakes (an excerpt of the verify output; the "6–10 s" timing range). After round 2 it set a stopping rule: round 3 checks only the four round-2 blocking fixes and the image swap. After round 3 ([decisions](docs/evidence/review-round-3.md)) the loop ended by that rule, and the main agent verified the round-3 fixes itself.
6. **Builder subagent:** fixed each accepted finding in its own commit, with the finding ID in the subject, showing a test or guard red against the old behaviour first where a protection was added or tightened.
7. **Human:** made the hosting decisions (the repository was made public so that branch protection could be set) and decided to merge pull request #1, which the main agent then executed with `gh pr merge --merge` (merge commit `0308fdb`).

Model choice: in this run every agent used Claude Opus 5.5 because the budget allowed it. A team with a tighter budget would route by task. The main agent stays on the strongest model. Subagents doing narrow, well-checked work (scaffolding, docs, evidence formatting, repetitive fixes) can run on cheaper models, because the gates, not the model, decide whether their output lands. The reviewer can also come from a different model family for a second opinion.

### Design decisions

**Why a database constraint.** The point of this sample is to show how an agent workflow keeps code correct, so the key guarantee sits where it can be checked mechanically: a database constraint is deterministic, cannot be skipped by a code path the agent forgot, and can be removed on purpose to prove the tests depend on it. (An idempotency-key table, locks or a queue are also valid designs.)

**Why a changed description is a conflict.** An event key `(source, event_id)` names one immutable upstream fact. If a retry carries the same key with any different field, upstream has sent contradictory data. Calling it a duplicate would silently hide the discrepancy, so the API returns `409` with the stored row, for reconciliation.

**Why the insert fails closed.** The insert names its conflict target (`ON CONFLICT (source, event_id) DO NOTHING`). If the constraint were ever missing, for example through migration drift, imports error out instead of silently writing duplicates. For money, an outage is recoverable; double counting may not be noticed. The `unique-constraint-only` guard proves this behaviour.

### What a human reviews

A human does not review every generated line. A detailed human review is triggered when a guardrail or the governance misses a case that causes a functional or security problem in the local mock or dev environment. Then the human reviews in depth and chooses the fix using the same method: fix the cause at the highest tier of the pyramid that works, usually a new rule or test that is first proven to fail on the original mistake.

### Git as an audit trail for AI work

- **Branch model.** `main` started with only `docs: define the acceptance criterion before any code` (the acceptance criterion and a README stub). All agent work was on `feat/idempotent-import`. Pull request #1 merged the feature branch into `main` on 2026-12-03 at 10:23:57 UTC, as merge commit `0308fdb` (parents `56b870f` and `18192d4`). The author decided and told the main agent to merge; the main agent executed it with `gh pr merge --merge`. An agent never decides a merge. Follow-up work goes on its own branch and pull request.
- **History.** The history is real: each commit was made when its step was done, after the pre-commit gate ran on that snapshot. A throwaway prototype preceded this repo. It was used as reference for code and configs, and its history was not reused. On 2026-12-03 at 17:08 a `git filter-repo` rewrite replaced a person-derived image namespace in 48 commits: their content passed the gate before the rewrite, and the rewritten objects were not re-gated ([`docs/evidence/history-rewrite.md`](docs/evidence/history-rewrite.md)).
- Conventional Commits, enforced by a `commit-msg` hook that has its own test and rejected a real commit in this run.
- Every agent-assisted commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No squash merges, because they can drop the trailer, and then nobody can measure how AI-written changes fared (see `CONTRIBUTING.md`).
- One gate: the pre-commit hook runs the same `npm run check` as CI, on the staged snapshot, then gitleaks on the staged changes. gitleaks (pinned by tag and digest) scans the history in CI.
- Evidence is kept whole: `npm run verify` writes its full output to [`docs/evidence/verify-latest.txt`](docs/evidence/verify-latest.txt).

### Lesson learned the hard way

Never program by prayer: prompting and hoping. It ends in disaster or in redoing the work, because the project turns into a black box, and then you can't even explain your own product, let alone sell it.

### Reproduce locally

Requires Node 26+ (the version tested here and in CI) and Docker.

```sh
npm ci                   # also installs the git hooks
npm run db:up            # postgres:17-alpine on localhost:54329
npm run check            # typecheck + lint + 315 tests (14 against real Postgres)
npm run prove-guards     # remove each protection, expect red, restore, expect green (about 1.5 minutes)
npm run verify           # all of the above plus both gitleaks scans; full output in docs/evidence/verify-latest.txt

cp .env.example .env.local
npm run db:reset         # recreate the dev database, apply migrations, load 3 mock events
npm run build && npm run start   # http://localhost:3000 lists the entries
```

### Limits, and what has not been exercised yet

- CI has run on GitHub: run 47079544611 on pull request #1, all three jobs green: `npm run check` 40 s, `npm run prove-guards` 1 min 24 s, `gitleaks` 5 s. Before that, its steps had only been run locally with the same commands and the same pinned gitleaks image. After the merge, CI ran on `main` as run 47085653109 (push, `0308fdb`), all green: `npm run check` 33 s, `gitleaks` 7 s, `npm run prove-guards` 1 min 1 s.
- Branch protection on `main` is active: required status checks, strict (the branch must be up to date), on the three CI jobs `npm run check (same gate as pre-commit)`, `npm run prove-guards` and `gitleaks (pinned)`; a pull request required, with 0 approvals (the sole owner cannot approve their own pull request); stale reviews dismissed; conversation resolution required; enforced for admins; force pushes and deletions off. It was set after the first push. On the private repository GitHub refused it (HTTP 403 for both classic protection and rulesets, a paid-plan feature); on the author's decision the repository was made public, and protection was then set. Squash and rebase merging are disabled; only merge commits are allowed.
- Still a residual risk: with 0 required approvals, anyone holding the owner's credentials (including an agent on the owner's machine) could merge a pull request once the checks pass. Only the local deny rules (`gh pr merge`, the merge API) and the author's own practice keep merging a human act.
- The `.claude/` hooks, permissions and `/verify` command have not been exercised in a Claude Code session opened in this repo. The post-edit and pre-bash hook scripts were tested by feeding them input by hand; the permission list is tested through an approximation of Claude Code's matcher (`tests/helpers/permissions.ts`), under both readings of a trailing `:*`. `npm run push` has run against the live remote once: the main agent used it to push `feat/idempotent-import`, and it succeeded. Beyond that it is covered by unit tests. The reviewer agent ran once, from the main agent's session, on this branch.
- The name scan for third-party and employer names runs locally with a denylist that is kept outside the repo on purpose (it contains the names it keeps out); only its result line is committed (`docs/evidence/name-scan.txt`).
- Claude Code permission rules match command patterns; they are guard rails, not a security boundary. Git hooks can also be skipped locally, which is why CI reruns the same gate.
- Until review round 1 the pre-commit hook ran `npm run check` on the working tree, not the staged snapshot; in that period they differed once, by Markdown files only (session log, 12:45). Since commit `6c16f05` it runs on the staged snapshot.
- Supabase: migrations use the Supabase CLI layout (`supabase/migrations`, `seed.sql`, minimal `config.toml`), but `supabase db reset` is untested because the CLI was not available. Local dev and CI apply the same files to a plain Postgres container.
- The page check is a manual screenshot (`docs/evidence/home-page.png`), not a Playwright test.
- Tested with Node 26.7 and Postgres 17. Mock data only.

### Appendix: the vehicle

- `POST /api/import` with `{ source, event_id, amount_yen, description? }`, validated by zod (`amount_yen` must be a safe integer).
- `ledger_entries` has `UNIQUE (source, event_id)` and a safe-integer `CHECK` on `amount_yen bigint`.
- The repository inserts with `ON CONFLICT (source, event_id) DO NOTHING`, then reads back and compares: `201` created, `200` duplicate, `409` conflict (returns the kept row), `400` invalid. No "check, then insert".
- Stack: TypeScript, Next.js 16 (App Router), PostgreSQL 17 via `pg` and `DATABASE_URL`, Vitest. `/` lists the entries.

### Credits

The tier structure is inspired by the talk *All Code Is Slop (Except Mine)*, AI Engineer CODE 2026 ([talk page](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine)), and the pstack skill pack ([cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack), MIT). No pstack text is copied.
