#!/usr/bin/env node
// gemini-hook-probe: one block per case. Trials with the same outcome are collapsed into one line that lists the
// trials and their logs/hook.jsonl line ranges. An outcome is: exit code, which hooks started for which tool and how
// they ended, what was on disk afterwards, the CLI's notable stderr lines, and what the "model" was told after each
// tool call (the functionResponse the CLI sent to the mock).
//   node summarize.mjs [case-prefix] [--wide]
import fs from "node:fs";
import path from "node:path";
// PROBE_ROOT: the probe's scratch root (it holds kit/, logs/, runs/, repo/ and home/). Required, absolute, and outside
// every git work tree (L70), so nothing the kit writes lands where Gemini CLI or Claude Code would discover it.
const S = (() => {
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
const prefix = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "";
const WIDE = process.argv.includes("--wide") ? 2400 : 520;
const BOILER = [/True color/, /^YOLO mode is enabled/, /^Ripgrep is not available/, /^\s*$/, /^\[STARTUP\]/];
const scrub = (s) => s.replaceAll(S + "/repo", "@REPO").replaceAll(S, "@S").replace(/\u001b\[[0-9;]*m/g, "").replace(/session-[0-9T:-]+-[0-9a-f]+/g, "session-…").replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d+Z/g, "<ts>").replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<uuid>");
const dirs = fs
  .readdirSync(path.join(S, "runs"))
  .filter((d) => d.startsWith(prefix) && fs.existsSync(path.join(S, "runs", d, "meta.json")))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const byCase = new Map();
for (const d of dirs) {
  const c = d.replace(/\.\d+$/, "");
  if (!byCase.has(c)) byCase.set(c, []);
  byCase.get(c).push(d);
}
for (const [c, runs] of byCase) {
  const groups = new Map();
  for (const d of runs) {
    const dir = path.join(S, "runs", d);
    const m = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8"));
    const hooks = (m.hook_events || [])
      .map((e) => (e.event === "start" || e.event === "guard-start" ? `${e.label}<${e.tool_name}>` : e.event === "exit" || e.event === "guard-exit" ? `=${e.code}` : `!${e.signal}`))
      .join(" ");
    const out = [`exit=${m.exit}${m.timed_out ? " TIMED-OUT" : ""} hooks=[${hooks}]`];
    const watch = Object.entries(m.watch || {}).map(([k, v]) => `${k}:${v.exists ? JSON.stringify(v.head.trim()) : "ABSENT"}`).join("  ");
    if (watch) out.push("disk: " + watch);
    for (const p of m.pre || []) out.push(`pre: ${p.cmd} -> exit ${p.exit}: ${scrub((p.stdout + p.stderr).trim()).split("\n").slice(0, 8).join(" | ").slice(0, WIDE)}`);
    try {
      const err = fs.readFileSync(path.join(dir, "stderr.txt"), "utf8").split("\n").filter((l) => !BOILER.some((r) => r.test(l)));
      const uniq = [...new Set(err)];
      if (uniq.length) out.push("stderr: " + scrub(uniq.join(" ⏎ ")).slice(0, WIDE * 2));
    } catch {
      /* no run */
    }
    try {
      const mock = fs.readFileSync(path.join(dir, "mock.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      for (const q of mock) {
        const last = ((q.request && q.request.contents) || []).slice(-1)[0];
        for (const p of (last && last.parts) || []) if (p.functionResponse) out.push(`told <${p.functionResponse.name}>: ${scrub(String(p.functionResponse.response)).slice(0, WIDE)}`);
      }
    } catch {
      /* no mock log */
    }
    const sig = out.join("\n    ");
    if (!groups.has(sig)) groups.set(sig, []);
    groups.get(sig).push(`${d.replace(c + ".", "#")}${m.hook_log_lines ? "@L" + m.hook_log_lines.join("-") : ""} ${m.duration_ms ?? "-"}ms`);
  }
  console.log(`\n=== ${c}: ${runs.length} trial(s), ${groups.size} distinct outcome(s)`);
  for (const [sig, who] of groups) console.log(`  [${who.join(", ")}]\n    ${sig}`);
}
