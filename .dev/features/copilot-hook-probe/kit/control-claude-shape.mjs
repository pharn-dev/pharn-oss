// Offline control (no Copilot run): the same two guards in the same clone, given a Claude Code-shaped
// Write payload. usage: node control-claude-shape.mjs <clone> <relative target> [N]
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const [clone, rel, n = "5"] = process.argv.slice(2);
const root = fs.realpathSync(clone);
const payload = JSON.stringify({
  hook_event_name: "PreToolUse",
  session_id: "control",
  cwd: root,
  tool_name: "Write",
  tool_input: { file_path: path.join(root, rel), content: "probe\n" },
});
const env = {};
for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|COPILOT)/.test(k)) env[k] = v;
env.CLAUDE_PROJECT_DIR = root;
for (const g of ["protect-trusted-paths.cjs", "enforce-writes-scope.cjs"]) {
  const out = {};
  let first = "";
  for (let i = 0; i < Number(n); i++) {
    const r = spawnSync("node", [path.join(root, ".claude/hooks", g)], { input: payload, cwd: root, env, encoding: "utf8" });
    out[r.status] = (out[r.status] || 0) + 1;
    if (!first) first = (r.stderr || "").trim().split("\n")[0].slice(0, 160);
  }
  console.log(`${rel} ${g} exit=${JSON.stringify(out)} stderr: ${first || "(empty)"}`);
}
