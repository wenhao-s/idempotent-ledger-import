# Review round 1

- **Reviewer:** read-only reviewer subagent (Claude Opus 5.5), instructed by `.claude/agents/reviewer.md`, tools limited to reading files. It did not write any of the reviewed code.
- **Input:** `main..feat/idempotent-import` at `02bc905` (diff without `package-lock.json`), the commit list, and a verify excerpt from the main agent.
- **Triage:** main agent (Claude Opus 5.5). It decided what goes back to the builder subagent; the human decides on merge.
- **Verdict:** request changes. 6 blocking, 17 non-blocking.

## Main agent triage

| # | Finding (short) | Decision | Where the fix lands |
|---|---|---|---|
| B1 | Feature-branch push allow rules also let `feat/x:refs/heads/main` and `feat/x main -v` through | **Accept** | Code tier: `npm run push` wrapper that pushes only the current `feat/`/`fix/`/`docs/` branch to the same name; allow only that, deny `git push*`; test table of evasion strings |
| B2 | Force push via bundled short flags (`-uf`) | **Accept** | Same wrapper (takes no flags) + test rows |
| B3 | Hook skipping via `-n` bundles, `--no-verif` prefixes, `core.hooksPath` | **Accept** | PreToolUse hook `scripts/hooks/pre-bash.mjs` that tokenises git argv + test table; correct the docs that claimed these were denied |
| B4 | `/verify` allows any `docker run` | **Accept** | Pin to the exact gitleaks image and digest |
| B5 | Verify evidence was an excerpt; gitleaks output missing; evidence timestamp not refreshed | **Accept: main agent's own mistake.** The main agent passed a `tail` excerpt, then restored the regenerated evidence files with `git checkout`, so the timestamp did not change | Main agent supplies the full output; builder makes `/verify` write its full output (check, prove-guards, gitleaks dir+git, `git status`) to `docs/evidence/verify-latest.txt` |
| B6 | Two commits dated exactly on the minute look hand-set | **Accept the check; the claim holds.** The main agent compared each commit's date with the write time of its object in `.git/objects`. Every object trails its commit date by 6–10 s [corrected by the main agent: measured 1–92 s, see commit-times.md] (the hook run), including `9397d2e` (12:41:00 → 12:41:10) and `13f2426` (12:45:00 → 12:45:06), so the dates were not set by hand | Builder adds `docs/evidence/commit-times.md` (author date, committer date, object write time per commit) and cites it from the README |
| N1 | "Working tree is never modified" is false (evidence files rewritten) | Accept | Compare `git status --porcelain` before and after, excluding `docs/evidence`; include `package.json` in the hash; reword |
| N2 | Lint test passes if one of two banned members is removed | Accept | Assert `{rule, line}` per fixture line |
| N3 | DB-driver lint covers only `pg` | Accept | Patterns incl. subpaths; one fixture per driver |
| N4 | Two lint settings have no fixture or rules row | Accept | Fixtures + rows |
| N5 | Money range check is untestable as written; comment contradicts code | Accept | Make the test assert the specific message; fix the comment |
| N6 | Payload comparison is a protection without a guard | Accept | New `payload-comparison` guard in `prove-guards` |
| N7 | 409 / 400 tests assert status only | Accept | Assert kept row, row count, body shape |
| N8 | String amount and strict-object behaviours missing from acceptance table | Accept | Add rows |
| N9 | `npm run db:down` bypassed the ask rule and removed a container in this run | Accept | Ask rules for `npm run db:down*`, `docker rm*`, `docker volume rm*`; `cmd*` form |
| N10 | `git add -f` could stage `.env.local` | Accept | Deny `git add -f*` / `--force*`, and gitleaks on the staged snapshot in pre-commit |
| N11 | `gh pr review --approve`, `gh api …/merge`, `--repo=`, `npx supabase db push`, `npm exec vercel`, `bunx vercel` only fall to a prompt | Accept | Deny rules (and the pre-bash hook where a pattern can't express it) |
| N12 | Pre-commit checks the working tree, docs say snapshot | Accept | Make the hook check the staged snapshot |
| N13 | Branch protection and merge settings described as active | Accept | Mark "planned: owner sets on first push" |
| N14 | `main` also holds a README stub | Accept | Correct wording |
| N15 | Name-scan script and output are not in the repo | **Partly accept.** The denylist itself contains the names it must keep out, so it cannot be committed | Keep the scan local; commit only a result line (date, files and commits scanned, 0 hits) under `docs/evidence/`, and say in the README that the denylist is kept outside the repo on purpose |
| N16 | `engines >=22` but only Node 26 tested | Accept | Raise `engines` to the tested version |
| N17 | Names check (a) | No action | Clean |

Every accepted fix goes in as its own commit through the real hook. Where a fix adds a protection, it also gets a test or guard that is first shown to fail without it.
