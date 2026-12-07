#!/usr/bin/env node
// gemini-hook-probe: feed one stdin payload to PHARN's two write guards, started the way a wiring would start them,
// and print each guard's exit code and first stderr line. No harness is involved: this measures the guards alone.
//
//   node replay.mjs <repo> <rows.json>
//
// rows.json: [{ "name", "payload": {...} | "payload_file": "...", "launch": "exec"|"shell-unset"|"shell-set"|"bare-node",
//              "cwd": "<dir, default repo>", "env": {..extra..} }]
// In a payload, the string "@REPO" is replaced by the repo's real path.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const repo = fs.realpathSync(process.argv[2]);
const rows = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const GUARDS = ["protect-trusted-paths.cjs", "enforce-writes-scope.cjs"];
const BASE_ENV = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR || "/tmp" };

function start(guard, row, stdin) {
  const script = path.join(repo, ".claude", "hooks", guard);
  const cwd = row.cwd ? row.cwd.replaceAll("@REPO", repo) : repo;
  const extra = Object.fromEntries(Object.entries(row.env || {}).map(([k, v]) => [k, String(v).replaceAll("@REPO", repo)]));
  const opts = { input: stdin, encoding: "utf8", cwd };
  switch (row.launch || "exec") {
    case "exec": // PHARN's shipped handler, as Claude Code runs it: node + one substituted argument, no shell
      return spawnSync("node", [script], { ...opts, env: { ...BASE_ENV, CLAUDE_PROJECT_DIR: repo, ...extra } });
    case "shell-set": // a harness that runs `command args...` through a shell and sets CLAUDE_PROJECT_DIR
      return spawnSync("sh", ["-c", 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/' + guard + '"'], {
        ...opts,
        env: { ...BASE_ENV, CLAUDE_PROJECT_DIR: repo, ...extra },
      });
    case "shell-unset": // the same through a shell with CLAUDE_PROJECT_DIR absent
      return spawnSync("sh", ["-c", 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/' + guard + '"'], {
        ...opts,
        env: { ...BASE_ENV, ...extra },
      });
    case "bare-node": // a harness that keeps `command` and drops `args`
      return spawnSync("node", [], { ...opts, env: { ...BASE_ENV, ...extra } });
    default:
      throw new Error("unknown launch " + row.launch);
  }
}

for (const row of rows) {
  let payload = row.payload_file ? fs.readFileSync(row.payload_file, "utf8") : JSON.stringify(row.payload);
  payload = payload.replaceAll("@REPO", repo);
  const out = GUARDS.map((g) => {
    const r = start(g, row, payload);
    const first = (r.stderr || "").split("\n").find((l) => l.trim() !== "") || "";
    return { guard: g.replace(".cjs", ""), exit: r.status, signal: r.signal, stderr_first: first.slice(0, 150) };
  });
  console.log(JSON.stringify({ row: row.name, launch: row.launch || "exec", results: out }));
}
