---
description: Run the full verification loop, keep its full output, and hand the result to the reviewer agent
allowed-tools: Bash(npm run verify), Bash(npm run db:up), Bash(npm run check), Bash(npm run prove-guards), Bash(git status *), Bash(git diff *), Bash(docker run --rm -v * ghcr.io/gitleaks/gitleaks:v8.30.0@sha256:691af3c7c5a48b16f187ce3446d5f194838f91238f27270ed36eef6359a574d9 *)
---

Run `npm run verify`. It runs these steps in order, stops at the first failure, and writes the full, unedited output of every step to `docs/evidence/verify-latest.txt`:

1. `npm run db:up`: local Postgres from docker-compose.yml.
2. `npm run check`: typecheck, lint, all tests. The same command as CI; the pre-commit hook runs it on the staged snapshot.
3. `npm run prove-guards`: must end with `PROVE-GUARDS: PASS`. If a guard reports a mismatch, explain which test stopped protecting what.
4. gitleaks `dir` (working tree) and `git` (all commits), with the image and digest pinned in `.github/workflows/ci.yml`. `.gitleaks.toml` is picked up from the repo root.
5. `git status --short`.

If a step fails, show its output from `docs/evidence/verify-latest.txt` and fix the cause, not the check.

Then:

- Summarise in at most 8 lines: test count, guard-proof result per guard, gitleaks results, files changed.
- Ask the `reviewer` subagent to review, passing it `git diff` and `docs/evidence/verify-latest.txt` (the whole file, never an excerpt). Do not review your own change.
- Report the reviewer's verdict verbatim. You may commit, and push the feature branch with `npm run push`; never merge into `main` or deploy. A human does that.
