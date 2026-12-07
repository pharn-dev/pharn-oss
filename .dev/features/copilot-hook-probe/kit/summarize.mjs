#!/usr/bin/env node
// CORE-630: print what each run of the named conditions recorded, with file:line references.
// usage: node summarize.mjs [--payload] <cond> [<cond> ...]
import fs from "node:fs";
import path from "node:path";
import { runsRoot, orRefuse } from "./paths.mjs";

const ROOT = orRefuse(runsRoot);
const argv = process.argv.slice(2);
const showPayload = argv.includes("--payload");
const conds = argv.filter((a) => !a.startsWith("--"));
const short = (s, n = 160) => {
  const t = (typeof s === "string" ? s : (JSON.stringify(s) ?? "undefined")).replace(/\n/g, "⏎");
  return t.length > n ? t.slice(0, n) + "…" : t;
};
const lines = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8").split("\n") : []);

for (const c of conds) {
  const cdir = path.join(ROOT, c);
  if (!fs.existsSync(cdir)) {
    console.log(`== ${c}: no runs`);
    continue;
  }
  for (const t of fs.readdirSync(cdir).sort()) {
    const d = path.join(cdir, t);
    const meta = JSON.parse(fs.readFileSync(path.join(d, "meta.json"), "utf8"));
    let usage = {};
    try {
      usage = JSON.parse(fs.readFileSync(path.join(d, "usage.json"), "utf8"));
    } catch {
      // no usage.json for this run: the model and premium fields print as "?"
    }
    console.log(`\n== ${c}/${t}  run#${meta.run_number}  exit=${meta.exit_status}  ${meta.copilot_version}`);
    console.log(`   about: ${meta.about}`);
    console.log(
      `   model=${Object.keys(usage.modelMetrics || {}).join(",") || "?"} premium=${usage.totalPremiumRequestCost ?? "?"} cwd=${meta.cwd.replace(ROOT, "<runs>")}`
    );
    // tool calls
    const ev = lines(path.join(d, "stdout.jsonl")).map((l, i) => {
      try {
        return { n: i + 1, e: JSON.parse(l) };
      } catch {
        return { n: i + 1, e: {} };
      }
    });
    const starts = new Map();
    let finalMsg = null;
    for (const { n, e } of ev) {
      if (e.type === "tool.execution_start") starts.set(e.data.toolCallId, { n, d: e.data });
      if (e.type === "tool.execution_complete") {
        const s = starts.get(e.data.toolCallId);
        const agent = s?.d.agentId ? ` agent=${s.d.agentType || s.d.agentId}` : "";
        console.log(
          `   tool stdout.jsonl:${s?.n}/${n} ${s?.d.toolName}${agent} args=${short(s?.d.arguments, 110)} -> ${e.data.success ? "ok" : "FAILED: " + short(e.data.error?.message, 200)}`
        );
      }
      if (e.type === "assistant.message" && e.data?.content) finalMsg = { n, text: e.data.content };
    }
    if (finalMsg) console.log(`   final stdout.jsonl:${finalMsg.n} ${short(finalMsg.text, 420)}`);
    // hook log
    const hl = lines(path.join(d, "hook-log.jsonl")).filter(Boolean);
    if (!hl.length) console.log("   hook-log.jsonl: (no line: the logger never started)");
    hl.forEach((l, i) => {
      const o = JSON.parse(l);
      if (o.kind !== "start") {
        console.log(
          `   hook-log.jsonl:${i + 1} id=${o.id} kind=${o.kind} ${o.signal || ""}${o.seconds ? " after " + o.seconds + "s" : ""} pid=${o.pid}`
        );
        return;
      }
      const j = o.stdin_json || {};
      const name = j.tool_name ?? j.toolName;
      const input = j.tool_input ?? j.toolArgs;
      const inputDesc =
        input === undefined
          ? "absent"
          : typeof input === "string"
            ? `string(${input.length}) ${short(input, 70)}`
            : `object keys=[${Object.keys(input || {}).join(",")}] path-like=${short(JSON.stringify(Object.fromEntries(Object.entries(input || {}).filter(([k]) => /path|file/i.test(k)))), 200)}`;
      console.log(
        `   hook-log.jsonl:${i + 1} id=${o.id} pid=${o.pid} payload_keys=[${Object.keys(j).join(",")}] name=${name} input=${inputDesc}`
      );
      console.log(
        `      payload.cwd=${String(j.cwd).replace(ROOT, "<runs>")} process.cwd=${o.cwd.replace(ROOT, "<runs>")} argv=${short(
          o.argv.map((a) => a.replace(ROOT, "<runs>")),
          220
        )}`
      );
      console.log(
        `      env: ${Object.entries(o.env_values)
          .filter(([k]) => /PROJECT_DIR|HOOK_DIR|COPILOT_CLI|HOOK_DEPTH/.test(k))
          .map(([k, v]) => `${k}=${v === null ? "(unset)" : v.replace(ROOT, "<runs>")}`)
          .join(" ")}  parent=${short(o.parent_cmd.replace(ROOT, "<runs>"), 150)}`
      );
      if (showPayload) console.log(`      stdin_raw=${o.stdin_raw.replaceAll(ROOT, "<runs>")}`);
    });
    // copilot log: hook lines
    const ldir = path.join(d, "copilot-logs");
    for (const f of fs.existsSync(ldir) ? fs.readdirSync(ldir).sort() : []) {
      lines(path.join(ldir, f)).forEach((l, i) => {
        if (
          /\[rust:hooks\] (?!Policy directory)|Loading repo hooks|Hook command|hook.*timed out|timed out.*hook|Stderr: |folder is not trusted|untrusted.*hook|hooks? (were|was) (not|skipped)|Skipping .*hook|dropp/i.test(
            l
          )
        )
          console.log(`   log ${f.replace(/process-\d+-/, "process-…-")}:${i + 1} ${short(l.replace(ROOT, "<runs>"), 260)}`);
      });
    }
    console.log(`   post_state=${JSON.stringify(meta.post_state)}`);
  }
}
