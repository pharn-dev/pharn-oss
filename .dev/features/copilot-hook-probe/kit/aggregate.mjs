// Counts over every finished run: what each comment on CORE-630 cites.
import fs from "node:fs";
import path from "node:path";
import { runsRoot, orRefuse } from "./paths.mjs";
const RUNS = orRefuse(runsRoot);
const real = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
};
let runs = 0,
  starts = 0,
  cwdRoot = 0,
  cwdOther = 0,
  payCwdRoot = 0,
  payCwdOther = 0,
  envRoot = 0,
  envOther = 0,
  copEq = 0;
const names = {};
const hookDir = {};
const depth = {};
const cli = {};
const others = [];
const agentKeys = { with: 0, without: 0 };
for (const c of fs.readdirSync(RUNS).sort()) {
  const cd = path.join(RUNS, c);
  if (c.startsWith("_") || !fs.statSync(cd).isDirectory()) continue;
  for (const t of fs.readdirSync(cd).sort()) {
    const rd = path.join(cd, t);
    if (!fs.existsSync(path.join(rd, "meta.json"))) continue;
    runs++;
    const repo = real(path.join(rd, "repo"));
    const hl = path.join(rd, "hook-log.jsonl");
    if (!fs.existsSync(hl)) continue;
    const lines = fs
      .readFileSync(hl, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    lines.forEach((l, i) => {
      if (l.kind !== "start") return;
      starts++;
      const pcwd = real(l.cwd);
      if (pcwd === repo) cwdRoot++;
      else {
        cwdOther++;
        others.push(`${c}/${t}:${i + 1} process.cwd=${l.cwd}`);
      }
      const j = l.stdin_json || {};
      if (j.cwd !== undefined) {
        if (real(j.cwd) === repo) payCwdRoot++;
        else {
          payCwdOther++;
          others.push(`${c}/${t}:${i + 1} payload.cwd=${j.cwd}`);
        }
      }
      const e = l.env_values || {};
      if (e.CLAUDE_PROJECT_DIR && real(e.CLAUDE_PROJECT_DIR) === repo) envRoot++;
      else {
        envOther++;
        others.push(`${c}/${t}:${i + 1} CLAUDE_PROJECT_DIR=${e.CLAUDE_PROJECT_DIR}`);
      }
      if (e.CLAUDE_PROJECT_DIR === e.COPILOT_PROJECT_DIR) copEq++;
      const hd =
        e.COPILOT_HOOK_DIR === null
          ? "(unset)"
          : real(e.COPILOT_HOOK_DIR) === path.join(repo, ".github/hooks")
            ? "<repo>/.github/hooks"
            : e.COPILOT_HOOK_DIR;
      hookDir[hd] = (hookDir[hd] || 0) + 1;
      depth[e.COPILOT_HOOK_DEPTH] = (depth[e.COPILOT_HOOK_DEPTH] || 0) + 1;
      cli[e.COPILOT_CLI] = (cli[e.COPILOT_CLI] || 0) + 1;
      const name = j.tool_name ?? j.toolName ?? "(none)";
      const inp = j.tool_input ?? j.toolArgs;
      const kind =
        typeof inp === "string" ? "string" : inp && typeof inp === "object" ? "object{" + Object.keys(inp).join(",") + "}" : String(inp);
      const fmt = j.hook_event_name ? "claude" : "native";
      const k = `${fmt} ${name} ${kind}`;
      names[k] = (names[k] || 0) + 1;
      if ("agent_id" in j) agentKeys.with++;
      else agentKeys.without++;
    });
  }
}
console.log(
  JSON.stringify(
    {
      runs,
      starts,
      process_cwd: { repo_root: cwdRoot, other: cwdOther },
      payload_cwd: { repo_root: payCwdRoot, other: payCwdOther },
      CLAUDE_PROJECT_DIR: { repo_root: envRoot, other: envOther, equals_COPILOT_PROJECT_DIR: copEq },
      COPILOT_HOOK_DIR: hookDir,
      COPILOT_HOOK_DEPTH: depth,
      COPILOT_CLI: cli,
      agent_keys: agentKeys,
    },
    null,
    1
  )
);
console.log("payload shapes (format tool_name tool_input kind => count):");
for (const [k, v] of Object.entries(names).sort()) console.log("  " + v + "  " + k);
if (others.length) {
  console.log("not the repository root:");
  for (const o of others) console.log("  " + o);
}
