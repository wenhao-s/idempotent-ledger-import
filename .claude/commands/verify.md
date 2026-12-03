---
description: Run the full verification loop and hand the result to the reviewer agent
allowed-tools: Bash(npm run db:up), Bash(npm run check), Bash(npm run prove-guards), Bash(git status *), Bash(git diff *), Bash(docker run --rm -v * ghcr.io/gitleaks/gitleaks:v8.30.0@sha256:691af3c7c5a48b16f187ce3446d5f194838f91238f27270ed36eef6359a574d9 *)
---

Run these steps in order. Stop at the first failure, show its output, and fix the cause (not the check).

1. `npm run db:up`: local Postgres from docker-compose.yml.
2. `npm run check`: typecheck, lint, all tests. This is the same command as the pre-commit hook and CI.
3. `npm run prove-guards`: must end with `PROVE-GUARDS: PASS`. If a guard reports a mismatch, explain which test stopped protecting what.
4. Secret scan with the image pinned in `.github/workflows/ci.yml` (`ghcr.io/gitleaks/gitleaks:v8.30.0@sha256:…`): `docker run --rm -v "$PWD:/repo" -w /repo <image> dir --redact --no-banner /repo` (working tree) and `... git --redact --no-banner /repo` (history). `.gitleaks.toml` is picked up from the repo root.
5. `git status --short` and `git diff --stat`.

Then:

- Summarise in at most 8 lines: test count, guard-proof result per guard, gitleaks result, files changed.
- Ask the `reviewer` subagent to review, passing it `git diff` and this summary. Do not review your own change.
- Report the reviewer's verdict verbatim. You may commit, and push the feature branch with `npm run push`; never merge into `main` or deploy. A human does that.
