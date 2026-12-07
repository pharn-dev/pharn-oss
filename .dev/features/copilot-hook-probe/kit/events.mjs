// Print the hook and tool events of a run's session event log (COPILOT_HOME/session-state/<id>/events.jsonl).
import fs from "node:fs";
import path from "node:path";
import { runsRoot, orRefuse } from "./paths.mjs";
const RUNS = orRefuse(runsRoot);
const short = (s) => s.split(fs.realpathSync(RUNS)).join("<runs>").split(RUNS).join("<runs>");
for (const arg of process.argv.slice(2)) {
  const [c, t] = arg.split("/");
  const base = path.join(RUNS, c, t, "copilot-home", "session-state");
  if (!fs.existsSync(base)) {
    console.log(`${arg}: no session-state`);
    continue;
  }
  for (const sid of fs.readdirSync(base)) {
    const f = path.join(base, sid, "events.jsonl");
    if (!fs.existsSync(f)) continue;
    fs.readFileSync(f, "utf8")
      .trim()
      .split("\n")
      .forEach((l, i) => {
        let j;
        try {
          j = JSON.parse(l);
        } catch {
          return;
        }
        const ty = j.type || "";
        const d = j.data || {};
        if (ty === "hook.start") console.log(`${arg} events:${i + 1} hook.start ${d.hookType}`);
        else if (ty === "hook.end")
          console.log(
            `${arg} events:${i + 1} hook.end ${d.hookType} success=${d.success}${d.error ? " error=" + short(JSON.stringify(d.error.message)).slice(0, 110) : ""}`
          );
        else if (ty === "tool.execution_start")
          console.log(`${arg} events:${i + 1} tool.start ${d.toolName} ${short(JSON.stringify(d.arguments)).slice(0, 120)}`);
        else if (ty === "tool.execution_complete")
          console.log(
            `${arg} events:${i + 1} tool.complete success=${d.success} ${short(JSON.stringify(d.result?.content ?? d.error ?? "")).slice(0, 150)}`
          );
      });
  }
}
