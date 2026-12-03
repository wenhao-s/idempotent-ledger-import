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

/** Splits a shell command into segments of words. Handles quotes and escapes; splits on && || ; | & and newlines. */
export function shellSegments(command) {
  const segments = [];
  let words = [];
  let word = "";
  let inWord = false;
  const endWord = () => {
    if (inWord) words.push(word);
    word = "";
    inWord = false;
  };
  const endSegment = () => {
    endWord();
    if (words.length) segments.push(words);
    words = [];
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === "'") {
      const end = command.indexOf("'", i + 1);
      word += command.slice(i + 1, end === -1 ? undefined : end);
      inWord = true;
      i = end === -1 ? command.length : end;
    } else if (c === '"') {
      inWord = true;
      for (i++; i < command.length && command[i] !== '"'; i++) {
        if (command[i] === "\\" && i + 1 < command.length) i++;
        word += command[i];
      }
    } else if (c === "\\" && i + 1 < command.length) {
      word += command[++i];
      inWord = true;
    } else if (c === "&" || c === "|" || c === ";" || c === "\n") {
      endSegment();
      if ((c === "&" || c === "|") && command[i + 1] === c) i++;
    } else if (/\s/.test(c)) {
      endWord();
    } else {
      word += c;
      inWord = true;
    }
  }
  endSegment();
  return segments;
}

const RUNNERS = { npx: 1, bunx: 1, "npm exec": 2, "pnpm dlx": 2, "pnpm exec": 2, "yarn dlx": 2 };
const GATE_ENV = /^(SKIP_SIMPLE_GIT_HOOKS|SIMPLE_GIT_HOOKS_RC|GIT_CONFIG_PARAMETERS|GIT_CONFIG_COUNT|GIT_CONFIG_KEY_\d+|GIT_CONFIG_GLOBAL|GIT_CONFIG_SYSTEM)$/;
const COMMIT_VALUE_SHORT = new Set(["m", "F", "c", "C", "t"]);
const COMMIT_VALUE_LONG = new Set([
  "--message", "--file", "--author", "--date", "--reuse-message", "--reedit-message", "--fixup",
  "--squash", "--cleanup", "--template", "--trailer", "--pathspec-from-file",
]);
const GIT_GLOBAL_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env"]);

const isPrefixOf = (full, given, min) => given.length >= min && full.startsWith(given);

/**
 * True if the command writes a file through a shell redirect outside quotes.
 * `>&N` (to another file descriptor) and `> /dev/null` are not file writes.
 */
export function writesThroughRedirect(command) {
  let quote = null;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"') i++;
      continue;
    }
    if (c === "'" || c === '"') quote = c;
    else if (c === "\\") i++;
    else if (c === ">") {
      const rest = command.slice(i + 1).replace(/^>/, "").replace(/^\|/, "");
      if (/^&\d/.test(rest) || /^\s*\/dev\/null(\s|$)/.test(rest)) continue;
      return true;
    }
  }
  return false;
}

const OUTPUT_FLAG = /^(--output(-file|-dir|-directory)?|--outputFile|--outfile|--out-file)(=|\.|$)/i;

function checkGit(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith("-")) {
    const opt = args[i].split("=")[0];
    const value = args[i].includes("=") ? args[i].slice(args[i].indexOf("=") + 1) : args[i + 1];
    if ((opt === "-c" || opt === "--config-env") && /hookspath/i.test(value ?? "")) {
      return "Changing core.hooksPath skips the pre-commit gate. Fix the gate instead of bypassing it.";
    }
    if ((opt === "-c" || opt === "--config-env") && /^alias\./i.test(value ?? "")) {
      return "A git alias defined on the command line hides what runs. Run the git command directly.";
    }
    i += GIT_GLOBAL_WITH_VALUE.has(opt) && !args[i].includes("=") ? 2 : 1;
  }
  const sub = args[i];
  const rest = args.slice(i + 1);
  if (sub === "push") return "Push with `npm run push` (current feat/, fix/ or docs/ branch, no flags). Direct git push is not allowed.";
  if (sub === "merge") return "Merging is done by a human. Do not run git merge.";
  if (sub === "config" && rest.some((a) => /hookspath/i.test(a))) {
    return "Changing core.hooksPath skips the pre-commit gate. Fix the gate instead of bypassing it.";
  }
  if (sub === "add") {
    for (const a of rest) {
      if (a === "--") break;
      if (a.startsWith("--") ? isPrefixOf("--force", a.split("=")[0], 3) : a.startsWith("-") && a.slice(1).includes("f")) {
        return "git add --force stages ignored files such as .env.local. Do not force-add; fix .gitignore if a file is wrongly ignored.";
      }
    }
  }
  if (sub === "commit") {
    for (let j = 0; j < rest.length; j++) {
      const a = rest[j];
      if (a === "--") break;
      if (a.startsWith("--")) {
        const name = a.split("=")[0];
        if (isPrefixOf("--no-verify", name, 6)) return "--no-verify skips the pre-commit gate. Fix the gate instead of bypassing it.";
        if (COMMIT_VALUE_LONG.has(name) && !a.includes("=")) j++;
      } else if (a.startsWith("-") && a.length > 1) {
        for (let k = 1; k < a.length; k++) {
          if (a[k] === "n") return "-n (--no-verify) skips the pre-commit gate. Fix the gate instead of bypassing it.";
          if (COMMIT_VALUE_SHORT.has(a[k])) {
            if (k === a.length - 1) j++;
            break;
          }
        }
      }
    }
  }
  return null;
}

const KEYWORDS = new Set(["then", "do", "else", "elif", "if", "while", "until", "!"]);
const WRAPPERS = new Set(["command", "exec", "xargs"]);
const INTERPRETERS = new Set(["sh", "bash", "zsh", "dash", "fish", "node", "deno", "bun", "python", "python3", "perl", "ruby"]);
const ENV_WITH_VALUE = new Set(["-u", "-C", "-S", "--unset", "--chdir", "--split-string"]);
const GH_WITH_VALUE = new Set(["-R", "--repo", "--hostname"]);
const SUPABASE_WITH_VALUE = new Set(["--workdir", "--profile", "--network-id", "--dns-resolver"]);

/** Drops flags (and the values of the listed value-taking flags) to get the positional words. */
function positional(args, withValue) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith("-")) out.push(args[i]);
    else if (withValue.has(args[i])) i++;
  }
  return out;
}

const FAIL_CLOSED = "is a shell form the hook cannot see through, so it fails closed. Run the command directly.";

function checkWords(words, depth) {
  let w = [...words];
  while (w.length && KEYWORDS.has(w[0])) w = w.slice(1);
  if (w.length && /^[({]/.test(w[0])) return `A subshell or group (${w[0]}) ${FAIL_CLOSED}`;
  if (w.length && WRAPPERS.has(w[0])) return `\`${w[0]}\` ${FAIL_CLOSED}`;
  if (w.some((a) => a === "-exec" || a === "-execdir" || a === "-ok")) return `\`find -exec\` ${FAIL_CLOSED}`;
  if (w[0] === "export" || w[0] === "set" || w[0] === "unset") {
    const name = w.slice(1).map((x) => x.split("=")[0]).find((n) => GATE_ENV.test(n));
    if (name) return `Setting ${name} can skip or change the git hooks. Do not touch it.`;
  }
  if (w[0] === "env") {
    w = w.slice(1);
    while (w.length && w[0].startsWith("-")) w = w.slice(ENV_WITH_VALUE.has(w[0]) ? 2 : 1);
  }
  while (w.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(w[0])) {
    const name = w[0].split("=")[0];
    if (GATE_ENV.test(name)) return `Setting ${name} can skip or change the git hooks. Do not touch it.`;
    w = w.slice(1);
  }
  if (!w.length) return null;
  const base = w[0].includes("/") ? w[0].slice(w[0].lastIndexOf("/") + 1) : w[0];
  if (INTERPRETERS.has(base) && w.slice(1).some((a) => /^-[a-zA-Z]*[cep]/.test(a) || /^--(eval|print|command)(=|$)/.test(a))) {
    return `\`${base}\` with inline code ${FAIL_CLOSED}`;
  }
  if (w[0] === "eval" && w.length > 1) {
    return depth > 3 ? "Nested eval too deep to check." : checkCommand(w.slice(1).join(" "), depth + 1);
  }
  w = [base, ...w.slice(1)];
  for (const [runner, size] of Object.entries(RUNNERS)) {
    if (w.slice(0, size).join(" ") === runner) {
      w = w.slice(size).filter((x, idx, arr) => !(x.startsWith("-") && arr.slice(0, idx).every((y) => y.startsWith("-"))));
      break;
    }
  }
  const [cmd, ...args] = w;
  const writes = args.find((a) => OUTPUT_FLAG.test(a) || ((a === "-o" || /^-o\S/.test(a)) && !(cmd === "git" && args[0] === "commit")));
  if (writes) return `"${writes}" writes a file. Commands the agent may run must not write files; read the output instead.`;
  if (cmd === "git") return checkGit(args);
  if (cmd === "gh") {
    const [group, action] = positional(args, GH_WITH_VALUE);
    if (group === "pr" && action === "merge") return "Merging is done by a human. Do not run gh pr merge.";
    if (group === "pr" && action === "review" && args.some((a) => a === "--approve" || /^-[a-z]*a/.test(a))) {
      return "Approving a pull request is a human decision. Do not run gh pr review --approve.";
    }
    if (group === "api" && args.some((a) => /merge/i.test(a))) return "Merging is done by a human. Do not call the merge API.";
  }
  if (cmd === "vercel" || cmd === "netlify") return `Deploying is done by a human. Do not run ${cmd}.`;
  const [sub1, sub2] = cmd === "supabase" ? positional(args, SUPABASE_WITH_VALUE) : [];
  if (cmd === "supabase" && ((sub1 === "db" && sub2 === "push") || (sub1 === "functions" && sub2 === "deploy"))) {
    return "Deploying is done by a human. Do not run supabase db push or functions deploy.";
  }
  return null;
}

/**
 * Removes the bodies of heredocs whose delimiter is quoted: those are literal
 * data. With an unquoted delimiter the shell expands $(…) inside the body, so
 * those bodies are kept and checked.
 */
function stripQuotedHeredocs(command) {
  return command.replace(/<<-?[ \t]*(['"])([A-Za-z_][A-Za-z0-9_]*)\1[^\n]*\n[\s\S]*?\n[ \t]*\2[ \t]*(?=\n|$)/g, "<<HEREDOC");
}

// Inside a command substitution only these two forms may run: `cat <file>`
// and `cat` of a heredoc with a quoted delimiter (literal text). Everything
// else fails closed, so the check never has to parse what the body does.
const CAT_FILE = /^\s*cat\s+[A-Za-z0-9._/-]+\s*$/;
const CAT_QUOTED_HEREDOC = /^\s*cat\s+<<-?[ \t]*(['"])([A-Za-z_][A-Za-z0-9_]*)\1[ \t]*\n[\s\S]*?\n[ \t]*\2[ \t]*\n?\s*$/;
export const allowedSubstitution = (body) => CAT_FILE.test(body) || CAT_QUOTED_HEREDOC.test(body);

/**
 * Finds the bodies of $(…), `…`, <(…) and >(…) outside single quotes, so they
 * can be checked like any other command. Returns null if one is unbalanced.
 */
export function substitutions(command) {
  const bodies = [];
  let quote = null;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      continue;
    }
    if (c === "\\") {
      i++;
      continue;
    }
    if (c === "'" && quote !== '"') {
      quote = "'";
    } else if (c === '"') {
      quote = quote === '"' ? null : '"';
    } else if (c === "`") {
      const end = command.indexOf("`", i + 1);
      if (end === -1) return null;
      bodies.push(command.slice(i + 1, end));
      i = end;
    } else if ((c === "$" || c === "<" || c === ">") && command[i + 1] === "(") {
      let depth = 0;
      let j = i + 1;
      for (; j < command.length; j++) {
        if (command[j] === "(") depth++;
        else if (command[j] === ")" && --depth === 0) break;
      }
      if (depth !== 0) return null;
      bodies.push(command.slice(i + 2, j));
      i = j;
    }
  }
  return bodies;
}

/**
 * Returns a reason string if the command crosses the autonomy line (skips the
 * gate, pushes, merges, approves or deploys), or null if it may run.
 */
export function checkCommand(rawCommand, depth = 0) {
  const bodies = substitutions(rawCommand);
  if (bodies === null) return "Unbalanced command substitution; cannot check it. Rewrite the command without it.";
  const disallowed = bodies.find((body) => !allowedSubstitution(body));
  if (disallowed !== undefined) {
    return "Inside $(…) or backticks only `cat <file>` or `cat <<'EOF'` (quoted delimiter) may run; this fails closed. Write the text to a file and use `git commit -F <file>`.";
  }
  const command = stripQuotedHeredocs(rawCommand);
  if (writesThroughRedirect(command)) {
    return "Redirecting output into a file (> or >>) can overwrite the gate or its config. Read the output instead.";
  }
  if (/SKIP_SIMPLE_GIT_HOOKS|hookspath/i.test(command)) {
    return "This command touches the git hook setup (SKIP_SIMPLE_GIT_HOOKS or core.hooksPath). Fix the gate instead of bypassing it.";
  }
  for (const words of shellSegments(command)) {
    const reason = checkWords(words, depth);
    if (reason) return reason;
  }
  return null;
}
