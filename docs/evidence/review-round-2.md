# Review round 2

- **Reviewer:** read-only reviewer subagent (Claude Opus 5.5), instructed by `.claude/agents/reviewer.md`. Scope: the round-1 fixes, `02bc905..56c1f1f`.
- **Triage:** main agent (Claude Opus 5.5). The human decides on merge.
- **Verdict:** request changes. 4 blocking, 10 non-blocking. Of the round-1 findings: 13 closed, 7 partly closed, 1 not closed (B4).
- **Full reviewer report:** `review-round-2-reviewer-report.md`.

## What this round showed

The round-1 fixes closed every spelling they were written for. But a client-side command filter is always one shell feature behind: command substitution, aliases, subshells, output flags, interpreters. That is why this repository treats the local layers (permission rules, the PreToolUse hook, the pre-commit gate) as an **early stop**. The **guarantee** comes from the server side: branch protection on `main`, required CI checks, and merges done only by a human. The local layers must fail closed and must not overclaim.

## Main agent triage

| # | Finding (short) | Decision | Where the fix lands |
|---|---|---|---|
| R2-B1 | Allowed `lint`/`diff`/`log` flags and redirects can overwrite the gate runner, which runs from the working tree | **Accept** | The hook runs the runner from the exported index snapshot. Allow rules become exact strings. The hook rejects output flags and `>`/`>>`. A test runs `pre-commit.mjs` in a throwaway repo with a failing staged file and expects a non-zero exit |
| R2-B2 | `/verify` docker rule still accepts any flags (B4 not closed) | **Accept** | `allowed-tools: Bash(npm run verify)` only. Test asserts there is no `Bash(docker` rule |
| R2-B3 | Commands inside `$(…)`, backticks and `<(…)` are not checked | **Accept** | Extract every substitution body and check it recursively; fail closed when unbalanced. Test rows include the heredoc commit form, which must stay allowed |
| R2-B4 | `--gpg-sign` consumes the next token, so `--gpg-sign -n` passes | **Accept** | Remove it from the value-taking options. Add a test row |
| R2-N1 | The hook fails open on a throw or timeout | Accept | Fail closed (exit 2); malformed-input test |
| R2-N2 | Docs claim "any spelling"; aliases, subshells, `xargs`, `find -exec`, interpreters and `gh -R` still fall through to a prompt | **Accept, scoped.** Fail closed on the structural patterns (`-c alias.*`, a leading `(`, `{`, `command`, `exec` or `xargs`; `-exec`; interpreters run with `-c`/`-e`; global flags before `gh`/`supabase` subcommands). Do not try to parse shell in general | Reword the docs to "the spellings listed in `tests/autonomy-line.test.ts`" and state the early-stop principle |
| R2-N3 | `--f` prefix of `--force` | Accept | Minimum prefix length 3; test row |
| R2-N4 | Tests pass if only one of the two layers is removed; new protections lack guards | Accept | Assert each layer on its own. Add guards for the push-branch regex, the hook's gate-skip check and the snapshot export |
| R2-N5 | `verify-command` regex can't see multi-word rules | Accept | Fix the regex and add an explicit allowlist |
| R2-N6 | Protection files are editable by the agent | Accept | Deny Edit/Write on the wrapper, `scripts/lib/**`, `scripts/hooks/**`, the gate runner, `.claude/**`, `package.json`, `.npmrc` and `.git/**` |
| R2-N7 | N13 leftovers: three places present branch protection as active | Accept | Mark them planned and name the local layers as early stops |
| R2-N8 | The name-scan result doesn't cover the last three commits | Accept | Regenerate at the final HEAD and include the denylist's sha256 |
| R2-N9 | Committed verify output is behind HEAD; stderr is appended after stdout | Accept | Commit a fresh run at the end with its evidence; state the stream ordering in the header |
| R2-N10 | Timing honesty: the main agent's "6–10 s" range is still in two places; truncated times vs rounded deltas; the 43 s for dd4e823 is unexplained; README:44 overclaims | Accept. **The "6–10 s" range was the main agent's error** | Mark the range corrected in `review-round-1.md` and the session log. Print consistent precision. Explain dd4e823 or drop "by the hook's run time". State the `:*` reading. List which fixes had no red |
| R2-names | A Docker Hub namespace derived from a person's handle | **Accept** (the author's rule: no personal names anywhere) | Use the org-owned image `ghcr.io/gitleaks/gitleaks:v8.30.0` pinned by its ghcr digest, everywhere. Same scans, same version |

## Stopping rule

After these fixes, one short round 3 checks **only** the four R2 blocking fixes and the image swap. Anything it finds that a client-side filter cannot express is documented as a residual risk covered by server-side branch protection, not chased further. Reason: the sample's purpose is to show the workflow, and each extra round costs more than the risk it removes.
