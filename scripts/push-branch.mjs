// `npm run push`: the only way an agent pushes. Pushes the current feat/, fix/
// or docs/ branch to the branch of the same name on origin, with no flags.
import { spawnSync } from "node:child_process";
import { planPush } from "./lib/autonomy.mjs";

const head = spawnSync("git", ["symbolic-ref", "--quiet", "--short", "HEAD"], { encoding: "utf8" });
const branch = head.status === 0 ? head.stdout.trim() : undefined;

let argv;
try {
  argv = planPush(branch, process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
console.log(`git ${argv.join(" ")}`);
const push = spawnSync("git", argv, { stdio: "inherit" });
process.exit(push.status ?? 1);
