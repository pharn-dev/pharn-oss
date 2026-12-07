#!/usr/bin/env node
// gemini-hook-probe: run one case, N trials. Each trial rebuilds the scratch repository, writes the case's
// configuration, starts Gemini CLI headless with a scrubbed environment and an isolated GEMINI_CLI_HOME, pointed
// (GOOGLE_GEMINI_BASE_URL) at the local scripted mock model in mock-gemini.mjs, and records what happened.
//
//   node run.mjs <case> [trials=1]
//
// Per trial it writes runs/<case>.<n>/{meta.json,stdout.txt,stderr.txt,*.settings.json} and prints one summary line.
// meta.hook_log_lines is the 1-based line range this trial added to logs/hook.jsonl.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { CASES } from "./cases.mjs";
import { startMock } from "./mock-gemini.mjs";

// PROBE_ROOT: the probe's scratch root (it holds kit/, logs/, runs/, repo/ and home/). Required, absolute, and outside
// every git work tree (L70), so nothing the kit writes lands where Gemini CLI or Claude Code would discover it.
const S = (() => {
  const root = process.env.PROBE_ROOT;
  const refuse = (why) => {
    process.stderr.write("gemini-hook-probe: refusing: " + why + "\n");
    process.exit(64);
  };
  if (!root) refuse("PROBE_ROOT is unset");
  if (!path.isAbsolute(root)) refuse("PROBE_ROOT must be an absolute path: " + root);
  let real = "";
  try {
    real = fs.realpathSync(root);
  } catch {
    refuse("PROBE_ROOT does not exist: " + root);
  }
  for (let d = real; ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, ".git"))) refuse("PROBE_ROOT " + root + " lies inside a git work tree (" + d + ")");
    if (path.dirname(d) === d) break;
  }
  return real;
})();
const KIT = path.join(S, "kit");
const REPO = path.join(S, "repo");
const HOOK_LOG = path.join(S, "logs", "hook.jsonl");
const HOME = path.join(S, "home"); // GEMINI_CLI_HOME: Gemini CLI keeps its user-level state in <HOME>/.gemini
// useExternal: the CLI's own switch for "auth is handled outside the CLI"; with GOOGLE_GEMINI_BASE_URL set it selects
// the "gateway" auth type, which needs no key. Usage statistics and the update check are off so a probe run contacts
// nothing but the local mock.
const USER_SETTINGS = {
  privacy: { usageStatisticsEnabled: false },
  general: { enableAutoUpdate: false, enableAutoUpdateNotification: false },
  security: { auth: { useExternal: true } },
};

const name = process.argv[2];
const trials = Number(process.argv[3] || 1);
const def = CASES[name];
if (!def) {
  console.error("unknown case " + name + "; known: " + Object.keys(CASES).join(", "));
  process.exit(64);
}

const lines = (p) => {
  try {
    return fs.readFileSync(p, "utf8").split("\n").filter(Boolean);
  } catch {
    return [];
  }
};
const fill = (s, repoReal) => s.replaceAll("@KIT", KIT).replaceAll("@REPO", repoReal);
const fillDeep = (v, repoReal) => JSON.parse(fill(JSON.stringify(v), repoReal));

// The environment Gemini CLI starts in: nothing of Claude Code's, so a CLAUDE_* name a hook sees was set by Gemini.
const ENV = {
  HOME: process.env.HOME,
  PATH: process.env.PATH,
  USER: process.env.USER,
  LOGNAME: process.env.LOGNAME || process.env.USER,
  SHELL: "/bin/zsh",
  TERM: "xterm-256color",
  LANG: "en_US.UTF-8",
  TMPDIR: process.env.TMPDIR || "/tmp",
  GEMINI_CLI_HOME: HOME,
  PROBE_ROOT: S, // read by the kit's hooks and its MCP server (the root lookup above)
  ...(def.env || {}),
};

function runGemini(args, cwd, env, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn("gemini", args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    let timedOut = false;
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      resolve({ status: code, signal, stdout: out, stderr: err, timedOut });
    });
  });
}

function nextTrial() {
  let n = 1;
  while (fs.existsSync(path.join(S, "runs", `${name}.${n}`))) n++;
  return n;
}

for (let i = 0; i < trials; i++) {
  const n = nextTrial();
  const runDir = path.join(S, "runs", `${name}.${n}`);
  fs.mkdirSync(runDir, { recursive: true });

  const mk = spawnSync("sh", [path.join(KIT, "make-repo.sh"), REPO, def.variant || "bare"], { encoding: "utf8" });
  if (mk.status !== 0) throw new Error("make-repo failed: " + mk.stderr);
  const repoReal = fs.realpathSync(REPO);

  // a fresh user-level state per trial: settings, and the trust file only when the case names one
  if (!def.keepHome) fs.rmSync(path.join(HOME, ".gemini"), { recursive: true, force: true });
  fs.mkdirSync(path.join(HOME, ".gemini"), { recursive: true });
  const userSettings = JSON.stringify(fillDeep({ ...USER_SETTINGS, ...(def.userSettings || {}) }, repoReal), null, 2) + "\n";
  fs.writeFileSync(path.join(HOME, ".gemini", "settings.json"), userSettings);
  fs.writeFileSync(path.join(runDir, "user.settings.json"), userSettings);
  // trust: by default the scratch repository is trusted through the trust file; a case sets trustFile: null to drop it
  const trustFile = def.trustFile === undefined ? { "@REPO": "TRUST_FOLDER" } : def.trustFile;
  if (trustFile) fs.writeFileSync(path.join(HOME, ".gemini", "trustedFolders.json"), JSON.stringify(fillDeep(trustFile, repoReal), null, 2) + "\n");

  if (def.gemini) {
    fs.mkdirSync(path.join(REPO, def.geminiDir || ".", ".gemini"), { recursive: true });
    const body = JSON.stringify(fillDeep(def.gemini, repoReal), null, 2) + "\n";
    fs.writeFileSync(path.join(REPO, def.geminiDir || ".", ".gemini", "settings.json"), body);
    fs.writeFileSync(path.join(runDir, "gemini.settings.json"), body);
  }
  if (def.claude) {
    fs.mkdirSync(path.join(REPO, ".claude"), { recursive: true });
    const body = JSON.stringify(fillDeep(def.claude, repoReal), null, 2) + "\n";
    fs.writeFileSync(path.join(REPO, ".claude", "settings.json"), body);
    fs.writeFileSync(path.join(runDir, "claude.settings.json"), body);
  }
  for (const [rel, src] of Object.entries(def.files || {})) {
    const dest = path.join(REPO, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (typeof src === "string") fs.writeFileSync(dest, fill(src, repoReal));
    else fs.copyFileSync(fill(src.copy, repoReal), dest);
  }
  // commit the configuration so `git status` afterwards shows only what the run changed
  spawnSync("git", ["-C", REPO, "add", "-A"]);
  spawnSync("git", ["-C", REPO, "-c", "user.name=probe", "-c", "user.email=probe@example.invalid", "commit", "-q", "-m", "case config", "--allow-empty"]);

  const pre = [];
  for (const cmd of def.pre || []) {
    const r = spawnSync("bash", ["-c", fill(cmd, repoReal)], { cwd: REPO, env: ENV, encoding: "utf8", timeout: 120000, stdio: ["ignore", "pipe", "pipe"] });
    pre.push({ cmd, exit: r.status, stdout: (r.stdout || "").slice(0, 4000), stderr: (r.stderr || "").slice(0, 4000) });
  }

  fs.writeFileSync(path.join(S, "state", "current-case"), `${name}.${n}\n`);
  const before = lines(HOOK_LOG).length;

  let meta = { case: name, trial: n, variant: def.variant || "bare", pre };
  if (def.prompt) {
    const args = ["-p", def.prompt, "-o", def.output || "stream-json"];
    if (def.approval !== null) args.push("--approval-mode", def.approval || "yolo");
    if (def.skipTrust === true) args.push("--skip-trust");
    args.push("-m", def.model || "gemini-2.5-flash");
    args.push(...(def.extraArgs || []));
    const cwd = path.join(REPO, def.cwdSub || ".");
    const t0 = Date.now();
    const mock = await startMock({
      script: fillDeep(def.script || [], repoReal),
      agentScripts: fillDeep(def.agentScripts || {}, repoReal),
      logPath: path.join(runDir, "mock.jsonl"),
    });
    const r = await runGemini(args, cwd, { ...ENV, GOOGLE_GEMINI_BASE_URL: `http://127.0.0.1:${mock.port}` }, (def.timeoutSec || 120) * 1000);
    await mock.close();
    fs.writeFileSync(path.join(runDir, "stdout.txt"), r.stdout || "");
    fs.writeFileSync(path.join(runDir, "stderr.txt"), r.stderr || "");
    meta = {
      ...meta,
      argv: args,
      cwd: fs.realpathSync(cwd),
      started: new Date(t0).toISOString(),
      duration_ms: Date.now() - t0,
      exit: r.status,
      signal: r.signal,
      timed_out: r.timedOut,
      stdout_bytes: (r.stdout || "").length,
      stderr_bytes: (r.stderr || "").length,
    };
  }

  const all = lines(HOOK_LOG);
  const added = all.slice(before).map((l) => JSON.parse(l));
  const st = spawnSync("git", ["-C", REPO, "status", "--porcelain", "--untracked-files=all"], { encoding: "utf8" });
  const watch = {};
  for (const rel of def.watch || []) {
    const p = path.join(REPO, rel);
    watch[rel] = fs.existsSync(p) ? { exists: true, head: fs.readFileSync(p, "utf8").slice(0, 80) } : { exists: false };
  }
  meta = {
    ...meta,
    hook_log_lines: added.length ? [before + 1, all.length] : null,
    hook_events: added.map((e) => ({
      event: e.event,
      label: e.label,
      mode: e.mode,
      code: e.code,
      signal: e.signal,
      tool_name: e.stdin_json ? e.stdin_json.tool_name : undefined,
      hook_event_name: e.stdin_json ? e.stdin_json.hook_event_name : undefined,
    })),
    git_status: (st.stdout || "").split("\n").filter(Boolean),
    watch,
  };
  for (const rel of def.keep || []) {
    const p = path.join(REPO, rel);
    if (fs.existsSync(p)) fs.copyFileSync(p, path.join(runDir, "kept." + rel.replaceAll("/", "_")));
  }
  for (const f of ["trusted_hooks.json", "trustedFolders.json", "projects.json"]) {
    const p = path.join(HOME, ".gemini", f);
    if (fs.existsSync(p)) fs.copyFileSync(p, path.join(runDir, "home." + f));
  }
  fs.writeFileSync(path.join(runDir, "meta.json"), JSON.stringify(meta, null, 2) + "\n");
  console.log(
    JSON.stringify({
      run: `${name}.${n}`,
      exit: meta.exit,
      ms: meta.duration_ms,
      timed_out: meta.timed_out,
      hook_lines: meta.hook_log_lines,
      hooks: meta.hook_events.filter((e) => e.event !== "exit").map((e) => `${e.event}:${e.label}:${e.tool_name || ""}`),
      git: meta.git_status,
      watch: Object.fromEntries(Object.entries(watch).map(([k, v]) => [k, v.exists ? v.head.trim() : null])),
    }),
  );
}
