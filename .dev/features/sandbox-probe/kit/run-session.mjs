#!/usr/bin/env node
// .dev/features/sandbox-probe/kit/run-session.mjs — launch ONE `claude -p` session for CORE-586 (build apparatus).
//
//   node run-session.mjs <run-dir> <cwd> [--profile <file.json> --at project|local|settings]
//                        [--prompt-key <key> [--var NAME=VALUE]...] [--env NAME=VALUE]... -- <claude args>...
//
// <run-dir> must not exist: it is created empty, so a wait on its stop.txt can never be satisfied by another session's
// file (L66). The session's stdout goes to <run-dir>/stream.jsonl, stderr to <run-dir>/stderr.txt; start.txt and
// stop.txt hold ISO times, stop.txt also the exit code.
//
// --profile installs a `sandbox` block for this session only:
//   --at project   sets the `sandbox` key of <cwd>/.claude/settings.json (the file a shipped profile would live in);
//   --at local     sets the `sandbox` key of <cwd>/.claude/settings.local.json (used where a test or a reconcile check
//                  reads the committed settings.json, so the measurement does not change what it measures);
//   --at settings  passes the profile with `--settings` and removes any `sandbox` key from settings.json.
// The original bytes are saved to <run-dir>/<name>.before.json and restored when the session ends (a missing
// settings.local.json is removed again). The settings actually used are copied to <run-dir>/settings.used.json.
// --prompt-key fills the named prompt of prompts.json (beside this file) from --var. argv arrays only: no shell is
// involved, so nothing here is parsed by a shell.
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, resolve } from "node:path";

const argv = process.argv.slice(2);
const sep = argv.indexOf("--");
if (sep < 2) {
  process.stderr.write("usage: run-session.mjs <run-dir> <cwd> [options] -- <claude args>...\n");
  process.exit(64);
}
const [runDirArg, cwdArg, ...opts] = argv.slice(0, sep);
const claudeArgs = argv.slice(sep + 1);
const runDir = resolve(runDirArg);
const cwd = resolve(cwdArg);
if (existsSync(runDir)) {
  process.stderr.write(`run-session: ${runDir} exists; every session needs a new empty directory\n`);
  process.exit(65);
}
let profile = null;
let at = null;
let promptKey = null;
const vars = {};
const env = { ...process.env };
for (let i = 0; i < opts.length; i += 2) {
  const [k, v] = [opts[i], opts[i + 1]];
  if (k === "--profile") profile = resolve(v);
  else if (k === "--at") at = v;
  else if (k === "--env" && /^[A-Z_][A-Z0-9_]*=/.test(v)) env[v.slice(0, v.indexOf("="))] = v.slice(v.indexOf("=") + 1);
  else if (k === "--prompt-key") promptKey = v;
  else if (k === "--var" && /^[A-Z_]+=/.test(v)) vars[v.slice(0, v.indexOf("="))] = v.slice(v.indexOf("=") + 1);
  else {
    process.stderr.write(`run-session: unknown option ${k}\n`);
    process.exit(64);
  }
}
if (profile !== null && !["project", "local", "settings"].includes(at)) {
  process.stderr.write("run-session: --profile needs --at project|local|settings\n");
  process.exit(64);
}
// The child is a fresh headless session, not a nested one.
delete env.CLAUDECODE;
delete env.CLAUDE_CODE_SESSION_ID;
delete env.CLAUDE_CODE_CHILD_SESSION;
delete env.CLAUDE_CODE_ENTRYPOINT;

mkdirSync(runDir, { recursive: true });
const args = ["-p", ...claudeArgs];
if (promptKey !== null) {
  const prompts = JSON.parse(readFileSync(new URL("./prompts.json", import.meta.url), "utf8"));
  if (typeof prompts[promptKey] !== "string") {
    process.stderr.write(`run-session: no prompt ${promptKey}\n`);
    process.exit(64);
  }
  const text = prompts[promptKey].replace(/\{([A-Z_]+)\}/g, (m, n) => (Object.hasOwn(vars, n) ? vars[n] : m));
  writeFileSync(join(runDir, "prompt.txt"), text + "\n");
  args.push(text);
}

const restores = []; // [path, original bytes | null (the file did not exist)]
function setSandbox(file, block) {
  const before = existsSync(file) ? readFileSync(file, "utf8") : null;
  restores.push([file, before]);
  if (before !== null) writeFileSync(join(runDir, `${file.endsWith("local.json") ? "local" : "settings"}.before.json`), before);
  const obj = before === null ? {} : JSON.parse(before);
  delete obj.sandbox;
  if (block !== null) obj.sandbox = block;
  writeFileSync(file, JSON.stringify(obj, null, 2) + "\n");
}
if (profile !== null) {
  const block = JSON.parse(readFileSync(profile, "utf8")).sandbox;
  const projectFile = join(cwd, ".claude", "settings.json");
  const localFile = join(cwd, ".claude", "settings.local.json");
  if (at === "project") {
    setSandbox(projectFile, block);
    copyFileSync(projectFile, join(runDir, "settings.used.json"));
  } else if (at === "local") {
    setSandbox(localFile, block);
    copyFileSync(localFile, join(runDir, "settings.used.json"));
  } else {
    setSandbox(projectFile, null);
    copyFileSync(profile, join(runDir, "settings.used.json"));
    args.unshift("--settings", profile);
  }
}
function restoreAll() {
  for (const [file, before] of restores.splice(0)) {
    if (before === null) rmSync(file, { force: true });
    else writeFileSync(file, before);
  }
}
writeFileSync(join(runDir, "argv.json"), JSON.stringify({ cwd, args, profile, at }, null, 2) + "\n");
writeFileSync(join(runDir, "start.txt"), new Date().toISOString() + "\n");

const child = spawn("claude", args, {
  cwd,
  env,
  stdio: ["ignore", openSync(join(runDir, "stream.jsonl"), "w"), openSync(join(runDir, "stderr.txt"), "w")],
});
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    child.kill(sig);
  });
}
child.on("close", (code, signal) => {
  restoreAll();
  writeFileSync(join(runDir, "stop.txt"), `${new Date().toISOString()} exit=${code} signal=${signal}\n`);
  process.exit(0);
});
