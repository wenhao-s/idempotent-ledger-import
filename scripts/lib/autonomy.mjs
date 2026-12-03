// The autonomy line in code: what an agent may push, and which shell commands
// it may not run. Used by scripts/push-branch.mjs and scripts/hooks/pre-bash.mjs.

const PUSHABLE = /^(feat|fix|docs)\/[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/;

/**
 * Returns the git argv for pushing `branch` to the branch of the same name, or
 * throws. Takes no extra arguments, so there is nothing to bend: no refspec,
 * no flags, no other remote.
 */
export function planPush(branch, extraArgs = []) {
  if (extraArgs.length > 0) {
    throw new Error(`npm run push takes no arguments (got: ${extraArgs.join(" ")}). It pushes the current branch only.`);
  }
  if (!branch) {
    throw new Error("Not on a branch (detached HEAD). Switch to a feat/, fix/ or docs/ branch.");
  }
  if (!PUSHABLE.test(branch)) {
    throw new Error(`Refusing to push "${branch}". Agents push only feat/*, fix/* or docs/* branches; main is merged by a human.`);
  }
  return ["push", "--set-upstream", "origin", `HEAD:refs/heads/${branch}`];
}
