# Review round 3 (final)

- **Reviewer:** read-only reviewer subagent (Claude Opus 5.5). Narrow scope, set by the stopping rule in `review-round-2.md`: the four R2 blocking fixes, the image switch, the history-rewrite record, how honest the docs' claims are, and names.
- **Triage:** main agent (Claude Opus 5.5).
- **Verdict:** request changes. 2 blocking and 5 non-blocking, plus 4 residual items outside the scope.
- **Round-2 blocking fixes:** R2-B1, R2-B2 and R2-B4 are closed; R2-B3 is partly closed. The image switch is consistent across the tree. The rewrite record is honest, with two gaps.
- **Full reviewer report:** `review-round-3-reviewer-report.md`.

## Main agent triage

| # | Finding (short) | Decision | Fix |
|---|---|---|---|
| R3-B1 | A substitution body can still escape the check: unquoted heredoc bodies are stripped, and a quoted or escaped `)` ends the body early | **Accept.** It can be expressed client-side, so the residual clause does not apply | Strongest simple form: inside a substitution, allow only `cat <file>` or `cat` of a heredoc with a quoted delimiter, and fail closed on anything else. Add test rows (a), (b) and (c) plus the push variant, and show them red first. The heredoc commit form must stay allowed |
| R3-B2 | The README says every commit passed the gate. For the 48 rewritten commits, the objects were not re-gated | **Accept** | One sentence in walkthrough item 3 and in the History bullet, linking to `history-rewrite.md` |
| R3-N1 | prove-guards checks fragments, not the full set of expected tests; three docs describe the mechanism wrongly | **Accept, code tier** | Take the expected set from the baseline (tests whose names match a fragment), require all of them red, and print "expected 6 (1 fragment)". Then correct the wording |
| R3-N2 | The diagram's "main is protected" contradicts "planned" elsewhere | **Accept** (the main agent's call while the author's reply is pending) | "main is protected (planned: set on first push)". The author may revert it |
| R3-N3 | `history-rewrite.md` leaves out that the round-1 reviewer report was rewritten too | Accept | Add the file to the table, and state that its B4 recommendation now names the ghcr image, which the reviewer did not write |
| R3-N4 | Deleting the backup ref alone doesn't purge the old objects | Accept | Document `git reflog expire --expire=now --all` and `git gc --prune=now` |
| R3-N5 | `--outputFile.json=<path>` gets past the output-flag check | Accept | `(=|\.|$)` plus a test row |
| Residual 1 | `node_modules/` is editable, and the gate's tools come from it | **Accept, cheap part** | Deny Edit and Write on `./node_modules/**`. The guarantee remains the required CI `check` job (`npm ci`) |
| Residual 2 | The commit-msg runner is editable | Accept | Add it to the Edit and Write deny list |
| Residual 3 | Claude Code's real matcher is untested; the repo tests its own approximation | **Document as residual** | Server-side branch protection and required checks cover it |
| Residual 4 | Interpreters running a script file only prompt | **Document as residual** | Covered by branch protection, as in R2-N2 |

## End of the review loop

There is no round 4, as the stopping rule says. The builder fixes the accepted items, with tests that are shown red and then green. The main agent then verifies the result itself: a full `npm run verify`, a test row for each R3-B1 form, and the name scan. The two documented residuals and their server-side controls go into `docs/rules.md` under "Residual risks".
