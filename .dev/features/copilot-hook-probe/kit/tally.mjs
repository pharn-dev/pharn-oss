#!/usr/bin/env node
// CORE-630: one line per condition: trials, premium requests, logger starts, per-tool outcomes, post-state.
import fs from "node:fs";
import path from "node:path";
import { runsRoot, orRefuse } from "./paths.mjs";
const ROOT = orRefuse(runsRoot);
const want = process.argv.slice(2);
let runs = 0;
let premium = 0;
for (const c of fs
  .readdirSync(ROOT)
  .filter((n) => /^[A-Z]\d/.test(n) && (!want.length || want.includes(n)))
  .sort()) {
  const trials = fs.readdirSync(path.join(ROOT, c)).sort();
  const tools = {};
  const states = {};
  const models = new Set();
  let starts = 0;
  const ids = {};
  for (const t of trials) {
    const d = path.join(ROOT, c, t);
    if (!fs.existsSync(path.join(d, "meta.json"))) continue; // a run still in progress
    const meta = JSON.parse(fs.readFileSync(path.join(d, "meta.json"), "utf8"));
    runs++;
    try {
      const u = JSON.parse(fs.readFileSync(path.join(d, "usage.json"), "utf8"));
      premium += u.totalPremiumRequestCost || 0;
      Object.keys(u.modelMetrics || {}).forEach((m) => models.add(m));
    } catch {
      // no usage.json for this run: its premium requests and model stay uncounted
    }
    const st = JSON.stringify(meta.post_state);
    states[st] = (states[st] || 0) + 1;
    const hl = fs.existsSync(path.join(d, "hook-log.jsonl"))
      ? fs.readFileSync(path.join(d, "hook-log.jsonl"), "utf8").split("\n").filter(Boolean)
      : [];
    for (const l of hl) {
      const o = JSON.parse(l);
      if (o.kind !== "start") continue;
      starts++;
      const j = o.stdin_json || {};
      const k = `${o.id}:${j.tool_name ?? j.toolName}`;
      ids[k] = (ids[k] || 0) + 1;
    }
    const sm = new Map();
    for (const l of fs.readFileSync(path.join(d, "stdout.jsonl"), "utf8").split("\n").filter(Boolean)) {
      let e;
      try {
        e = JSON.parse(l);
      } catch {
        continue;
      }
      if (e.type === "tool.execution_start") sm.set(e.data.toolCallId, e.data.toolName);
      if (e.type === "tool.execution_complete") {
        const k = `${sm.get(e.data.toolCallId)}:${e.data.success ? "ok" : (e.data.error?.message || "failed").replace(/\s+/g, " ").slice(0, 90)}`;
        tools[k] = (tools[k] || 0) + 1;
      }
    }
  }
  console.log(`${c} trials=${trials.length} models=[${[...models]}] logger_starts=${starts} by_id_tool=${JSON.stringify(ids)}`);
  console.log(`   tools=${JSON.stringify(tools)}`);
  console.log(`   post_state=${JSON.stringify(states)}`);
}
console.log(
  `runs counted here=${runs} premium requests=${premium}; RUNCOUNT.txt=${fs.readFileSync(path.join(ROOT, "RUNCOUNT.txt"), "utf8").trim()}`
);
