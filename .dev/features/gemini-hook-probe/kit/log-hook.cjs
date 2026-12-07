#!/usr/bin/env node
// gemini-hook-probe: a logging hook. Records what the harness hands a hook process, then behaves as its mode says.
//
//   node log-hook.cjs [label] [mode] [extra...]
//
// label  free text naming the wiring that started this process (default: this file's basename)
// mode   exit0 | exit2 | exit2-silent | exit1 | deny-json | block-json | malformed | hang   (default exit0)
//
// One JSON line per start goes to <KIT>/logs/hook.jsonl. No secret is read or written: values are logged only for
// the names in ENV_VALUES; for the GEMINI/CLAUDE/GOOGLE families only the NAMES present are logged, never a value.
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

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
const ENV_VALUES = [
  "CLAUDE_PROJECT_DIR",
  "GEMINI_PROJECT_DIR",
  "GEMINI_CWD",
  "GEMINI_SESSION_ID",
  "GEMINI_CLI",
  "PWD",
  "OLDPWD",
  "INIT_CWD",
  "SHELL",
  "SHLVL",
];

function readFileOr(p, fallback) {
  try {
    return fs.readFileSync(p, "utf8").trim();
  } catch {
    return fallback;
  }
}

function append(entry) {
  try {
    fs.mkdirSync(path.dirname(LOG), { recursive: true });
    fs.appendFileSync(LOG, JSON.stringify(entry) + "\n");
  } catch {
    /* a probe that cannot log must still behave as its mode says */
  }
}

const label = process.argv[2] || path.basename(__filename);
const mode = process.argv[3] || "exit0";
const caseId = readFileOr(path.join(KIT, "state", "current-case"), "unset");

let stdinRaw = null;
let stdinError = null;
try {
  stdinRaw = fs.readFileSync(0, "utf8");
} catch (e) {
  stdinError = String(e && e.code ? e.code : e);
}
let stdinJson = null;
try {
  stdinJson = stdinRaw === null ? null : JSON.parse(stdinRaw);
} catch {
  /* logged raw */
}

let processCwd = null;
try {
  processCwd = process.cwd();
} catch (e) {
  processCwd = "THROWS:" + String(e && e.code ? e.code : e);
}

let parentComm = null;
try {
  parentComm = execFileSync("ps", ["-o", "comm=", "-p", String(process.ppid)], { encoding: "utf8" }).trim();
} catch {
  /* unavailable */
}

const envValues = {};
for (const k of ENV_VALUES) if (Object.prototype.hasOwnProperty.call(process.env, k)) envValues[k] = process.env[k];
const envNames = Object.keys(process.env)
  .filter((k) => /^(GEMINI|CLAUDE|GOOGLE|AGY|ANTIGRAVITY)/i.test(k))
  .sort();

const base = {
  ts: new Date().toISOString(),
  case: caseId,
  label,
  mode,
  pid: process.pid,
  ppid: process.ppid,
  parent_comm: parentComm,
  script: __filename,
  argv: process.argv.slice(2),
  process_cwd: processCwd,
  env_values: envValues,
  env_names_only: envNames,
  env_count: Object.keys(process.env).length,
  stdin_error: stdinError,
  stdin_bytes: stdinRaw === null ? null : Buffer.byteLength(stdinRaw),
  stdin_json: stdinJson,
  stdin_raw_if_not_json: stdinJson === null ? stdinRaw : undefined,
};
append({ event: "start", ...base });

function done(code) {
  append({ event: "exit", ts: new Date().toISOString(), case: caseId, label, mode, pid: process.pid, code });
  process.exit(code);
}

switch (mode) {
  case "exit2":
    process.stderr.write(`PROBE-EXIT2 from ${label}: this write is refused by the probe hook\n`);
    done(2);
    break;
  case "exit2-silent":
    done(2);
    break;
  case "exit1":
    process.stderr.write(`PROBE-EXIT1 from ${label}: the probe hook fails without blocking semantics\n`);
    done(1);
    break;
  case "deny-json":
    process.stdout.write(JSON.stringify({ decision: "deny", reason: `PROBE-JSON-DENY from ${label}` }) + "\n");
    done(0);
    break;
  case "block-json":
    process.stdout.write(JSON.stringify({ decision: "block", reason: `PROBE-JSON-BLOCK from ${label}` }) + "\n");
    done(0);
    break;
  case "malformed":
    process.stdout.write('{"decision": "deny", "reason": PROBE-MALFORMED not json {{{\n');
    done(0);
    break;
  case "hang": {
    for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) {
      process.on(sig, () => {
        append({ event: "signal", ts: new Date().toISOString(), case: caseId, label, mode, pid: process.pid, signal: sig });
        process.exit(143);
      });
    }
    setTimeout(() => done(0), 15 * 60 * 1000);
    break;
  }
  default:
    done(0);
}
