#!/usr/bin/env node
// gemini-hook-probe: start one REAL PHARN guard and log what it was given and what it answered.
//   node wrap-guard.cjs <absolute path of the guard script>
// stdin, environment and working directory are handed to the guard unchanged; its stdout, stderr and exit code are
// passed back unchanged. The wrapper only adds two log lines, so the harness sees what the guard alone would give.
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
// PROBE_ROOT: the probe's scratch root (it holds kit/, logs/, runs/, repo/ and home/). Required, absolute, and outside
// every git work tree (L70), so nothing the kit writes lands where Gemini CLI or Claude Code would discover it.
const KIT = (() => {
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
const LOG = path.join(KIT, "logs", "hook.jsonl");
function append(o) {
  try {
    fs.appendFileSync(LOG, JSON.stringify(o) + "\n");
  } catch {
    /* best effort */
  }
}
let caseId = "unset";
try {
  caseId = fs.readFileSync(path.join(KIT, "state", "current-case"), "utf8").trim();
} catch {
  /* unset */
}
const guard = process.argv[2];
const stdin = fs.readFileSync(0);
let stdinJson = null;
try {
  stdinJson = JSON.parse(stdin.toString("utf8"));
} catch {
  /* raw only */
}
const env = {};
for (const k of ["CLAUDE_PROJECT_DIR", "GEMINI_PROJECT_DIR", "GEMINI_CWD", "PWD"]) if (k in process.env) env[k] = process.env[k];
append({
  event: "guard-start",
  ts: new Date().toISOString(),
  case: caseId,
  label: "wrap:" + path.basename(String(guard)),
  guard,
  process_cwd: process.cwd(),
  env_values: env,
  stdin_json: stdinJson,
});
const r = spawnSync(process.execPath, [guard], { input: stdin, env: process.env, cwd: process.cwd() });
const firstErr = (r.stderr ? r.stderr.toString("utf8") : "").split("\n").find((l) => l.trim() !== "") || "";
append({
  event: "guard-exit",
  ts: new Date().toISOString(),
  case: caseId,
  label: "wrap:" + path.basename(String(guard)),
  code: r.status,
  signal: r.signal,
  stdout_bytes: r.stdout ? r.stdout.length : 0,
  stderr_first: firstErr.slice(0, 200),
});
if (r.stdout) process.stdout.write(r.stdout);
if (r.stderr) process.stderr.write(r.stderr);
process.exit(r.status === null ? 1 : r.status);
