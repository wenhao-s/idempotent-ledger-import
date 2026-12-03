# History rewrite

## When and why

On 2026-12-03 at 17:08:57 JST the builder subagent rewrote the history of `main` and `feat/idempotent-import`, on the author's decision relayed by the main agent. The author's rule is that no personal name appears anywhere in the repository, including its history. The Docker Hub namespace of the gitleaks image used until review round 2 is derived from a person's handle. Round 2 switched every reference in the tree to the org-owned image `ghcr.io/gitleaks/gitleaks:v8.30.0` (commit `0954b5f`); this rewrite removes the old namespace from the earlier commits too.

## What was replaced

Tool: `git filter-repo` 2.47.0, installed in a throwaway virtualenv outside the repository. Command:

```
git filter-repo --refs main feat/idempotent-import --replace-text <rules> --replace-message <rules> --force
```

Rules, applied to every file in every commit and to every commit message (the namespace is shown here as `<namespace>`):

| Before | After | Where it occurred |
|---|---|---|
| `<namespace>\/gitleaks` | `ghcr\.io\/gitleaks\/gitleaks` | the regex-escaped form in `scripts/verify.mjs`, `scripts/pre-commit.mjs` and `tests/verify-command.test.ts`, so older commits still find the pin in their own `ci.yml` |
| `<namespace>/gitleaks` | `ghcr.io/gitleaks/gitleaks` | the image reference with tag and digest in `ci.yml`, `/verify`, the session log, the verify output, and `docs/evidence/review-round-1-reviewer-report.md` |
| `<namespace>` (any case) | `<Docker Hub namespace>` | anything else (nothing else matched) |

**The "verbatim" round-1 reviewer report was rewritten too.** In the rewritten history (from `dd4e823`, where it was added) its B4 recommendation names `ghcr.io/gitleaks/gitleaks:v8.30.0@sha256:…`, an image reference the reviewer did not write; the reviewer named the Docker Hub image. The HEAD version of that report shows `<Docker Hub namespace>/gitleaks` instead (changed in round 2, and disclosed in its header).

Before the rewrite the namespace occurred 33 times in the patches of the two branches and never in a commit message. After it: 0 in both.

The digest did not change: `sha256:691af3c7c5a48b16f187ce3446d5f194838f91238f27270ed36eef6359a574d9` is the same multi-arch index on both registries (see the R2-names entry in the session log). So the rewritten commits name an image identical to the one they actually used. **Commits before the switch originally ran the scans with the Docker Hub image of the same gitleaks version and digest**; their contents now name the ghcr image.

## What was preserved, and what was not

- Author and committer names, emails and dates are unchanged for every commit. Before and after, `git log --format='%an|%ae|%aI|%cn|%ce|%cI|%s'` was identical on both branches (1 commit on `main`, 56 on the feature branch, which includes it).
- `main` (`56b870f`) did not change: its commit never contained the namespace.
- **The rewritten commits did not pass through the hooks again.** Their content passed the real pre-commit gate when first committed; the rewrite changed only the replaced strings.
- Commit hashes changed for 48 of 56 commits (map below); the first 8 commits are unchanged. Older commits keep the old hashes in their contents (session log, triage files), and this map explains them. The HEAD versions of the session log, the triage files and the README were updated to the new hashes in the commit that adds this file. The two reviewer reports are kept verbatim, with old hashes, and so is `commit-times-pre-rewrite.md`.
- Object write times: the rewritten commits' objects were written at 17:08:57, so `.git/objects` no longer shows when they were first made. The pre-rewrite record, with old hashes, is `docs/evidence/commit-times-pre-rewrite.md`, generated at 17:01 just before the rewrite. It is the evidence for review-round-1 B6. 16 commits have no recorded write time at all, because `git gc --auto` packed them before any run recorded them (session log, R2-N10).
- The local backup ref `backup/pre-rewrite-20261203-170116` points at the old head (`98fbfb6`) and still contains the old history, including the namespace. It is local, never pushed, and its deletion is the author's decision. Deleting the ref alone does not remove the old objects: `--refs` implies a partial rewrite, which skips reflog expiry and gc, so the feature branch's reflog also still reaches the pre-rewrite commits. A full purge needs, after deleting the ref, `git reflog expire --expire=now --all` and then `git gc --prune=now`. Neither was run here.
- No remote existed, so there was nothing for filter-repo to drop. Hooks and `.git/info/exclude` were not touched.

## Commit map (old → new)

| Old | New | Time (JST) | Subject | |
|---|---|---|---|---|
| `56b870f` | `56b870f` | 12:25:24 | docs: define the acceptance criterion before any code | unchanged |
| `d852b59` | `d852b59` | 12:28:28 | chore: scaffold Next.js, TypeScript, local Postgres and git hooks | unchanged |
| `7f3886a` | `7f3886a` | 12:29:09 | feat(db): add ledger_entries with unique (source, event_id) | unchanged |
| `27e5af4` | `27e5af4` | 12:29:35 | feat(ledger): Yen money type, created only by toYen() | unchanged |
| `f2a5fa3` | `f2a5fa3` | 12:30:15 | feat(api): import endpoint that relies on the unique constraint | unchanged |
| `da7712c` | `da7712c` | 12:32:24 | feat(app): list entries on the home page, add local db reset | unchanged |
| `a1b2bf6` | `a1b2bf6` | 12:33:28 | test: prove each guard by removing it and expecting red | unchanged |
| `624b04c` | `624b04c` | 12:34:10 | chore(lint): lint rules that name the fix, each proven on a fixture | unchanged |
| `26ae1f2` | `53d65fb` | 12:39:35 | ci: one gate for pre-commit and CI, plus pinned gitleaks | rewritten |
| `543a5db` | `9397d2e` | 12:41:00 | chore(agent): reviewer agent, post-edit hook, /verify, autonomy line | rewritten |
| `b0d2783` | `13f2426` | 12:45:00 | test(evidence): rerun the guard proof on the 23-test suite | rewritten |
| `5d9f874` | `fbcc054` | 12:47:11 | docs: five-minute walkthrough, rules, autonomy line, contributing | rewritten |
| `bd2336f` | `a8b2b97` | 12:48:29 | docs(evidence): final guard-proof run and a checkpoint entry | rewritten |
| `adab155` | `a0df7aa` | 14:55:46 | docs(evidence): correct commit times in the session log | rewritten |
| `2ed86fd` | `afdab6d` | 15:00:48 | docs: tighten the walkthrough audit-trail wording | rewritten |
| `bc2f95a` | `02bc905` | 15:07:03 | docs(evidence): ready for review | rewritten |
| `888f086` | `dd4e823` | 15:18:03 | docs(review): round 1 findings and main-agent triage | rewritten |
| `2387bd3` | `16d9d0c` | 15:22:17 | fix(agent): push wrapper closes B1/B2 | rewritten |
| `427a7a6` | `4263845` | 15:24:37 | fix(agent): PreToolUse hook blocks skipping the gate, closes B3 | rewritten |
| `a8a8f13` | `ef23cbe` | 15:26:39 | fix(agent): close ask and deny gaps, N9/N10/N11 | rewritten |
| `150f574` | `7f94e47` | 15:28:36 | fix(agent): pin the /verify docker rule to the gitleaks digest, B4 | rewritten |
| `58573d8` | `268aba3` | 15:38:21 | fix(agent): /verify writes its full output to evidence, B5 | rewritten |
| `58fcfdc` | `7f0a3f3` | 15:39:28 | docs(evidence): commit, committer and object write times, B6 | rewritten |
| `23a2128` | `3abec6e` | 15:40:34 | fix(test): guard proof says what it writes and checks the rest, N1 | rewritten |
| `0da3268` | `4d09a42` | 15:42:36 | test(lint): lint tests assert each banned pattern by line, N2/N3/N4 | rewritten |
| `f471d27` | `1dac534` | 15:43:29 | test(money): the bigint range check has a test that can fail, N5 | rewritten |
| `0304ffd` | `dcfc116` | 15:44:36 | test(api): 409 and 400 tests assert the whole acceptance row, N7/N8 | rewritten |
| `6a4fd77` | `1770ddf` | 15:47:59 | test: guard for the payload comparison, N6 | rewritten |
| `3b3187a` | `24e163b` | 15:49:49 | docs: README guard table lists the fifth guard, N6 follow-up | rewritten |
| `55f7d25` | `6c16f05` | 15:53:43 | fix(gate): pre-commit checks the staged snapshot, N12 | rewritten |
| `d50ab27` | `07191cc` | 15:54:59 | docs: mark branch protection as planned, describe main exactly, N13/N14 | rewritten |
| `85794b2` | `c6d3880` | 15:55:54 | chore: require the Node version that was tested, N16 | rewritten |
| `840f082` | `c63bf6f` | 15:57:25 | docs: README after review round 1 | rewritten |
| `3b55085` | `103fea5` | 15:58:21 | docs(evidence): name-scan result line, denylist kept outside, N15 | rewritten |
| `99aaa81` | `602e2e8` | 16:02:09 | docs(evidence): full verify and commit times after review round 1 | rewritten |
| `04bd7fd` | `56c1f1f` | 16:05:40 | docs(evidence): report and name scan after review round 1 | rewritten |
| `9da55cf` | `a0c947a` | 16:24:06 | docs(review): round 2 findings and main-agent triage | rewritten |
| `2f67ef0` | `585087b` | 16:27:40 | fix(gate): runner runs from the staged snapshot, no file writes, R2-B1 | rewritten |
| `2a71768` | `d7e3c51` | 16:28:38 | fix(agent): /verify allows only npm run verify, R2-B2 | rewritten |
| `88aba4c` | `6f80476` | 16:30:37 | fix(agent): check commands inside substitutions, R2-B3 | rewritten |
| `1d64541` | `1ce025b` | 16:31:31 | fix(agent): --gpg-sign no longer hides a following -n, R2-B4 | rewritten |
| `984bf8b` | `1fdcc37` | 16:32:38 | fix(agent): the PreToolUse hook fails closed, R2-N1 | rewritten |
| `219a68c` | `216e228` | 16:33:41 | fix(agent): deny Edit and Write on the guard rails, R2-N6 | rewritten |
| `a69e2d8` | `044f836` | 16:37:06 | fix(agent): fail closed on structural spellings, scoped, R2-N2 | rewritten |
| `0f2e03a` | `7ca56ca` | 16:37:58 | fix(agent): block the --f prefix of git add --force, R2-N3 | rewritten |
| `d147c79` | `9a38d72` | 16:40:03 | test(agent): assert the hook and the deny rules each on their own, R2-N4 | rewritten |
| `5865961` | `448ebc4` | 16:48:02 | test: guards for the push regex, gate-skip check and hook body, R2-N4 | rewritten |
| `a229566` | `00a31e4` | 16:49:02 | test(agent): /verify tools are an explicit list, R2-N5 | rewritten |
| `23466ca` | `6a1f81b` | 16:49:52 | docs: branch protection is planned everywhere it is named, R2-N7 | rewritten |
| `332b22e` | `0954b5f` | 16:51:27 | chore(ci): pin the org-owned ghcr gitleaks image, R2-names | rewritten |
| `7deec15` | `605150b` | 16:52:24 | docs(evidence): verify output states its stream ordering, R2-N9 | rewritten |
| `4332ac7` | `d1a9a34` | 16:54:19 | docs(evidence): correct the timing claims, keep recorded times, R2-N10 | rewritten |
| `c64a005` | `b4ee6c4` | 16:55:31 | test(lint): a require() fixture for the driver rule, R2 note on N3 | rewritten |
| `82f22f8` | `98608a8` | 16:56:30 | docs: README after review round 2 | rewritten |
| `6f351f6` | `76dc4fd` | 16:57:14 | docs: README claims only the fail-closed forms the hook has | rewritten |
| `98fbfb6` | `1dcf64b` | 16:59:48 | docs(evidence): full verify after the round-2 fixes | rewritten |
