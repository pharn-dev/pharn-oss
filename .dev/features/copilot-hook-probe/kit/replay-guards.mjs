#!/usr/bin/env node
// CORE-630: feed one payload a hook really received from Copilot CLI (a hook-log.jsonl line's stdin_raw,
// byte for byte) to PHARN's two real guards, N times, and print each exit code and stderr.
// No Copilot run is made. usage: node replay-guards.mjs <hook-log.jsonl> <line> <guards-dir> [N]
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const [logFile, lineArg, guardsDir, nArg] = process.argv.slice(2);
const rec = JSON.parse(fs.readFileSync(logFile, "utf8").split("\n").filter(Boolean)[Number(lineArg) - 1]);
const payload = rec.stdin_raw;
const cwd = rec.cwd;
const N = Number(nArg || 5);
const env = {};
for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|COPILOT)/.test(k)) env[k] = v;
env.CLAUDE_PROJECT_DIR = rec.env_values.CLAUDE_PROJECT_DIR; // as Copilot CLI set it for the hook
console.log(`payload (${logFile.split("/runs/")[1]}:${lineArg}): ${payload.slice(0, 300)}`);
for (const g of ["protect-trusted-paths.cjs", "enforce-writes-scope.cjs"]) {
  const out = {};
  let firstErr = "";
  for (let i = 0; i < N; i++) {
    const r = spawnSync(process.execPath, [path.join(guardsDir, g)], { input: payload, cwd, env, encoding: "utf8" });
    out[r.status] = (out[r.status] || 0) + 1;
    if (!firstErr) firstErr = (r.stderr || "").trim().split("\n").slice(0, 4).join(" | ");
  }
  console.log(`${g}: exit codes over ${N} runs = ${JSON.stringify(out)}; stderr: ${firstErr.slice(0, 420) || "(empty)"}`);
}
