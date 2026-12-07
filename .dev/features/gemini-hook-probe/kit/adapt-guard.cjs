#!/usr/bin/env node
// gemini-hook-probe: a KIT-ONLY adapter, not product. It renames Gemini CLI's two file-writing tools to the names
// PHARN's guards judge (write_file -> Write, replace -> Edit), hands the otherwise unchanged payload to one real
// guard, and passes the guard's stdout, stderr and exit code back. It exists to test ONE claim with the condition
// negated (L40): that the guards allow a Gemini write BECAUSE of the tool name, and for no other reason.
//   node adapt-guard.cjs <absolute path of the guard script>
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
const MAP = { write_file: "Write", replace: "Edit" };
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
const raw = fs.readFileSync(0, "utf8");
let payload = null;
try {
  payload = JSON.parse(raw);
} catch {
  /* handed on unchanged */
}
let out = raw;
if (payload && typeof payload === "object" && typeof payload.tool_name === "string" && MAP[payload.tool_name]) {
  out = JSON.stringify({ ...payload, tool_name: MAP[payload.tool_name] });
}
append({
  event: "guard-start",
  ts: new Date().toISOString(),
  case: caseId,
  label: "adapt:" + path.basename(String(guard)),
  guard,
  process_cwd: process.cwd(),
  env_values: Object.fromEntries(["CLAUDE_PROJECT_DIR", "GEMINI_PROJECT_DIR", "GEMINI_CWD", "PWD"].filter((k) => k in process.env).map((k) => [k, process.env[k]])),
  stdin_json: payload,
  renamed_to: payload && MAP[payload.tool_name] ? MAP[payload.tool_name] : null,
});
const r = spawnSync(process.execPath, [guard], { input: out, env: process.env, cwd: process.cwd() });
const firstErr = (r.stderr ? r.stderr.toString("utf8") : "").split("\n").find((l) => l.trim() !== "") || "";
append({ event: "guard-exit", ts: new Date().toISOString(), case: caseId, label: "adapt:" + path.basename(String(guard)), code: r.status, signal: r.signal, stdout_bytes: r.stdout ? r.stdout.length : 0, stderr_first: firstErr.slice(0, 200) });
if (r.stdout) process.stdout.write(r.stdout);
if (r.stderr) process.stderr.write(r.stderr);
process.exit(r.status === null ? 1 : r.status);
