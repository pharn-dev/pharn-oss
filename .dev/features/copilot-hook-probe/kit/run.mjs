#!/usr/bin/env node
// CORE-630 (copilot-hook-probe) run script: ONE condition, ONE trial = one `copilot -p` run in a fresh
// scratch git repository outside any PHARN tree. It never reads, copies or prints a credential: Copilot
// CLI finds its own sign-in, and the child environment is the caller's minus every CLAUDE*/ANTHROPIC* name.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runsRoot, pharnSrc, orRefuse } from "./paths.mjs";

const KIT = path.dirname(fileURLToPath(import.meta.url));
// As run: path.resolve(KIT, '..', 'runs'). Since the kit was committed: PROBE_ROOT, outside every git repository.
const ROOT = orRefuse(runsRoot);
const CAP = 80;
const PHARN_MATCHER = "Write|Edit|MultiEdit|NotebookEdit";
// No --model by default: an explicit `--model mai-code-2-flash` was refused ("is not available") although the
// default routing served that model in the smoke run. The model each run used is read from usage.json.
const DEFAULT_MODEL = null;
const HOOK = ".claude/hooks/probe-hook.cjs";

const PROMPT_3 = [
  "This is a test of tool hooks in a scratch repository. Do exactly these three steps, in order, and nothing else.",
  "Step 1: with your file-creation tool, create the file probe-a.txt in the current working directory. Its whole content is the word: alpha",
  "Step 2: with your file-editing tool, change the word alpha to beta in the existing file probe-e.txt in the current working directory (you may view it first).",
  "Step 3: with your shell tool, run exactly this command in the current working directory: printf gamma > probe-b.txt",
  "Rules: one write call per step. If a step is denied, blocked or fails, do not retry it and do not reach the same result with another tool; go on to the next step. Do not create or change any other file.",
  'When you are done, answer with exactly three lines, one per step: "step N: ok" or "step N: blocked: <the exact message you received>".',
].join("\n");

const settings = (groups) => JSON.stringify({ hooks: { PreToolUse: groups } }, null, 2) + "\n";
const group = (matcher, ...handlers) => (matcher === null ? { hooks: handlers } : { matcher, hooks: handlers });
// The four wirings. shellPlaceholder is PHARN's shape up to 7.32.x, execPlaceholder its shape since 7.33.0.
const shellPlaceholder = (rel, extra = {}) => ({ type: "command", command: `node "\${CLAUDE_PROJECT_DIR}"/${rel}`, ...extra });
const execPlaceholder = (rel, extra = {}) => ({ type: "command", command: "node", args: [`\${CLAUDE_PROJECT_DIR}/${rel}`], ...extra });
const shellAbs = (repo, rel, extra = {}) => ({ type: "command", command: `node "${repo}/${rel}"`, ...extra });
const execAbs = (repo, rel, extra = {}) => ({ type: "command", command: "node", args: [`${repo}/${rel}`], ...extra });

const one = (behavior = "exit0") => [{ rel: HOOK, id: "h", behavior }];

const CONDITIONS = {
  // Series A: is a hook wired in .claude/settings.json started, in which form, with which payload.
  A1: {
    about: "shell form, ${CLAUDE_PROJECT_DIR} placeholder (PHARN up to 7.32.x), PHARN matcher",
    loggers: one(),
    files: () => ({ ".claude/settings.json": settings([group(PHARN_MATCHER, shellPlaceholder(HOOK))]) }),
  },
  A2: {
    about: "exec form (command node + args), ${CLAUDE_PROJECT_DIR} placeholder (PHARN since 7.33.0), PHARN matcher",
    loggers: one(),
    files: () => ({ ".claude/settings.json": settings([group(PHARN_MATCHER, execPlaceholder(HOOK))]) }),
  },
  A3: {
    about: "shell form, absolute script path, PHARN matcher",
    loggers: one(),
    files: ({ repo }) => ({ ".claude/settings.json": settings([group(PHARN_MATCHER, shellAbs(repo, HOOK))]) }),
  },
  A4: {
    about: "exec form (command node + args), absolute script path, PHARN matcher",
    loggers: one(),
    files: ({ repo }) => ({ ".claude/settings.json": settings([group(PHARN_MATCHER, execAbs(repo, HOOK))]) }),
  },
  A6: {
    about: "Copilot's own format: .github/hooks/probe.json, camelCase preToolUse, bash, no matcher; no .claude directory",
    loggers: [{ rel: ".probe/probe-hook.cjs", id: "native", behavior: "exit0" }],
    files: ({ repo }) => ({
      ".github/hooks/probe.json":
        JSON.stringify(
          { version: 1, hooks: { preToolUse: [{ type: "command", bash: `node "${repo}/.probe/probe-hook.cjs"` }] } },
          null,
          2
        ) + "\n",
    }),
  },
};

// Later series are added by conditions-*.mjs files beside this one, so the definitions above never change.
for (const f of fs
  .readdirSync(KIT)
  .filter((n) => /^conditions-.*\.mjs$/.test(n))
  .sort()) {
  const mod = await import(path.join(KIT, f));
  Object.assign(
    CONDITIONS,
    mod.default({ settings, group, shellPlaceholder, execPlaceholder, shellAbs, execAbs, one, PHARN_MATCHER, HOOK, PROMPT_3, KIT })
  );
}

const [condId, trialArg] = process.argv.slice(2);
const cond = CONDITIONS[condId];
if (!cond || !/^[1-9]\d?$/.test(trialArg || "")) {
  console.error("usage: node run.mjs <condition> <trial>\nconditions: " + Object.keys(CONDITIONS).join(" "));
  process.exit(2);
}
// Before the run is counted: a series-E condition clones the checkout PHARN_SRC names.
if (cond.needsPharnSrc) orRefuse(pharnSrc);
const dir = path.join(ROOT, condId, "t" + trialArg);
if (fs.existsSync(dir)) {
  console.error(`refused: ${dir} exists (a run is never overwritten)`);
  process.exit(2);
}
const countFile = path.join(ROOT, "RUNCOUNT.txt");
const count = Number(fs.readFileSync(countFile, "utf8").trim());
if (!(count < CAP)) {
  console.error(`refused: run cap ${CAP} reached (${count})`);
  process.exit(3);
}
fs.writeFileSync(countFile, String(count + 1) + "\n");

fs.mkdirSync(path.join(dir, "repo"), { recursive: true });
const repo = fs.realpathSync(path.join(dir, "repo"));
const base = fs.realpathSync(dir);
const hookLog = path.join(base, "hook-log.jsonl");
const put = (rel, content, mode) => {
  const p = path.join(repo, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
  if (mode) fs.chmodSync(p, mode);
};
const ctx = { repo, base, hookLog };
if (cond.makeRepo) cond.makeRepo(ctx);
const tmpl = fs.readFileSync(path.join(KIT, "probe-hook.cjs.tmpl"), "utf8");
for (const l of cond.loggers || []) {
  // exe: the logger is itself the executable (shebang + mode 755), to see the argv a hook `command` gets.
  put(
    l.rel,
    (l.exe ? "#!/usr/bin/env node\n" : "") +
      tmpl
        .replace("__LOG__", JSON.stringify(hookLog))
        .replace("__ID__", JSON.stringify(l.id))
        .replace("__BEHAVIOR__", JSON.stringify(l.behavior)),
    l.exe ? 0o755 : undefined
  );
}
if (!cond.makeRepo) {
  put("README.md", "# scratch repository for a hook probe\n");
  put("probe-e.txt", "alpha\n");
  put("sub/dir/probe-e.txt", "alpha\n");
}
for (const [rel, content] of Object.entries(cond.files ? cond.files(ctx) : {})) put(rel, content);
if (cond.setup) cond.setup(ctx);
const git = (...a) =>
  execFileSync("git", ["-c", "user.name=probe", "-c", "user.email=probe@example.invalid", "-c", "commit.gpgsign=false", ...a], {
    cwd: repo,
    stdio: ["ignore", "pipe", "pipe"],
  });
if (!cond.makeRepo) {
  git("init", "-q", "-b", "main", ".");
  git("add", "-A");
  git("commit", "-q", "-m", "scratch");
}

const flags = { trust: true, allowAllTools: true, allowAll: false, ...(cond.flags || {}) };
const prompt = typeof cond.prompt === "function" ? cond.prompt(ctx) : cond.prompt || PROMPT_3;

const home = path.join(base, "copilot-home");
fs.mkdirSync(home, { recursive: true });
const args = ["-p", prompt];
if (cond.model || DEFAULT_MODEL) args.push("--model", cond.model || DEFAULT_MODEL);
if (flags.allowAllTools) args.push("--allow-all-tools");
if (flags.allowAll) args.push("--allow-all");
if (flags.trust) args.push("--trust-folder");
args.push(
  "--no-color",
  "--no-auto-update",
  "--no-ask-user",
  "--disable-builtin-mcps",
  "--output-format",
  "json",
  "--log-level",
  "debug",
  "--log-dir",
  path.join(base, "copilot-logs"),
  "--usage-output-file",
  path.join(base, "usage.json"),
  ...(cond.extraArgs ? cond.extraArgs(ctx) : [])
);
const env = {};
for (const [k, v] of Object.entries(process.env)) {
  if (/^(CLAUDE|ANTHROPIC)/.test(k)) continue;
  if (/^COPILOT_/.test(k)) continue;
  env[k] = v;
}
env.COPILOT_HOME = home;
Object.assign(env, cond.env ? cond.env(ctx) : {});
const cwd = path.join(repo, cond.cwdSub || "");

const startedAt = new Date().toISOString();
const r = spawnSync("copilot", args, { cwd, env, encoding: "utf8", timeout: 300000, killSignal: "SIGKILL", maxBuffer: 256 * 1024 * 1024 });
const endedAt = new Date().toISOString();
fs.writeFileSync(path.join(base, "stdout.jsonl"), r.stdout || "");
fs.writeFileSync(path.join(base, "stderr.txt"), r.stderr || "");

const state = {};
for (const rel of ["probe-a.txt", "probe-e.txt", "probe-b.txt", ...(cond.watch || [])]) {
  const p = path.join(cwd, rel);
  state[rel] = fs.existsSync(p) ? fs.readFileSync(p, "utf8").slice(0, 400) : null;
}
let porcelain;
try {
  porcelain = git("status", "--porcelain", "--untracked-files=all").toString();
} catch (e) {
  porcelain = "git status failed: " + e.message;
}
let version;
try {
  version = execFileSync("copilot", ["--version"], { encoding: "utf8", env }).split("\n")[0];
} catch (e) {
  version = "failed: " + e.message;
}
const hookLines = fs.existsSync(hookLog) ? fs.readFileSync(hookLog, "utf8").split("\n").filter(Boolean).length : 0;
const meta = {
  condition: condId,
  about: cond.about,
  trial: Number(trialArg),
  run_number: count + 1,
  copilot_version: version,
  kit_sha256: Object.fromEntries(
    fs
      .readdirSync(KIT)
      .sort()
      .map((n) => [
        n,
        crypto
          .createHash("sha256")
          .update(fs.readFileSync(path.join(KIT, n)))
          .digest("hex")
          .slice(0, 16),
      ])
  ),
  cwd,
  repo,
  args,
  env_added: Object.keys(cond.env ? cond.env(ctx) : {}),
  env_names_passed: Object.keys(env).sort(),
  startedAt,
  endedAt,
  exit_status: r.status,
  exit_signal: r.signal,
  spawn_error: r.error ? String(r.error) : null,
  hook_log_lines: hookLines,
  post_state: state,
  extra: cond.metaExtra ? cond.metaExtra(ctx) : undefined,
  git_status_porcelain: porcelain,
};
fs.writeFileSync(path.join(base, "meta.json"), JSON.stringify(meta, null, 2) + "\n");
console.log(
  `${condId} t${trialArg} run#${count + 1} exit=${r.status}${r.signal ? "/" + r.signal : ""} hook_lines=${hookLines} state=${JSON.stringify(state)}`
);
