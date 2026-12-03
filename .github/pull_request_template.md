## What changed and why

<!-- One or two sentences. Link the acceptance row this serves. -->

## Evidence (paste real output, not a summary)

- [ ] `npm run check`: test count and result
- [ ] `npm run prove-guards`: ends with `PROVE-GUARDS: PASS`; new protections have a guard
- [ ] gitleaks: no findings
- [ ] Behaviour change? `docs/acceptance.md` and its test changed together
- [ ] New rule? Row added to `docs/rules.md` with its enforcer
- [ ] Screenshot of `/` if the page changed

## Review

- [ ] Reviewed by someone other than the author (the `reviewer` agent for agent-written changes, plus a human approver)
- [ ] Commits keep the `Co-Authored-By` trailer where an agent helped
- [ ] Merge with a merge commit, not squash

## Risk

<!-- What could this break for a user? How would we notice? -->
