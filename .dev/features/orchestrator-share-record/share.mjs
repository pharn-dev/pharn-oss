#!/usr/bin/env node
// .dev/features/orchestrator-share-record/share.mjs — the orchestrator's share of one /pharn-loop run's weighted cost
// (Linear CORE-597). Read-only, Node stdlib only, no network, no model call. Build apparatus: it never ships.
//
// Weighted cost is the baseline's formula (`.dev/measurements/loop-baseline-2026-11-11.md` §2), in units of one input
// token: input + 1.25·cache_write_5m + 2·cache_write_1h + 0.1·cache_read + 5·output. `output_thinking` is a SUBSET of
// `output` (render-cost-ledger.mjs TOKEN_CLASSES), so it is never added. A request belongs to the orchestrator when
// its context equals the run's own (the same section; `audit.mjs` `requestRole`).
//
// Three readings, one per mode:
//   cost <bundle.json>    — the bundle's `worktree/feature/cost.json` rows (the run window only). A row's context is
//                           render-cost-ledger.mjs `rowContext`; the run's is the ledger's `membership.context`.
//   tokens <bundle.json>  — the bundle's `tokens.json` (every request of the session, summed per context). It holds one
//                           `cache_create` per context with no 5-minute/1-hour split, so it prints the share with every
//                           cache write at 2 and at 1.25 (the uniform readings), and the widest share any split allows
//                           (`any_split`: the orchestrator's writes at one weight, the agents' at the other).
//   transcript <projectsDir> <sessionId> [bundle.json]
//                         — the session's transcript, machine-local, read by pharn/floor/transcript-core.mjs
//                           (`findTranscriptDirs`, `sessionScan`), each request's usage normalized by render-cost-ledger.mjs
//                           `normalizeTokens`, so the split is exact. The run's context is `main`, as the bundle's
//                           cost.json records. With a bundle, it also sorts the orchestrator requests that are not
//                           cost.json rows by whether they fall before, inside or after the ledger's run window.
// Each mode prints one JSON object. Exit 0 on success, 2 on a usage or input error.

import { readFileSync } from "node:fs";
import { findTranscriptDirs, sessionScan } from "../../../pharn/floor/transcript-core.mjs";
import { normalizeTokens, rowContext } from "../../../pharn/floor/render-cost-ledger.mjs";

const COST_MEMBER = "worktree/feature/cost.json";
const TOKENS_MEMBER = "tokens.json";
const CLASSES = ["input", "cache_write_5m", "cache_write_1h", "cache_read", "output"];

/** The baseline's weighted cost of one token record. */
export const weighted = (t) => t.input + 1.25 * t.cache_write_5m + 2 * t.cache_write_1h + 0.1 * t.cache_read + 5 * t.output;

/** A member's parsed content from an evidence bundle (`members[<path>].content`, an object or a JSON string). */
function member(bundlePath, path) {
  const bundle = JSON.parse(readFileSync(bundlePath, "utf8"));
  const m = bundle?.members?.[path];
  if (m === undefined) throw new Error(`${bundlePath}: no member ${path}`);
  return typeof m.content === "string" ? JSON.parse(m.content) : m.content;
}

const empty = () => ({ requests: 0, weighted: 0, tokens: Object.fromEntries(CLASSES.map((c) => [c, 0])) });
const add = (acc, tokens) => {
  acc.requests += 1;
  acc.weighted += weighted(tokens);
  for (const c of CLASSES) acc.tokens[c] += tokens[c];
};

/** Sum rows `[{ ctx, tokens }]` into the orchestrator's and everyone's request count, token classes and weighted cost. */
function share(rows, runContext) {
  const out = { orchestrator: empty(), all: empty() };
  for (const { ctx, tokens } of rows) {
    add(out.all, tokens);
    if (ctx === runContext) add(out.orchestrator, tokens);
  }
  return {
    run_context: runContext,
    ...out,
    share_weighted: out.orchestrator.weighted / out.all.weighted,
    share_requests: out.orchestrator.requests / out.all.requests,
  };
}

export function fromCost(bundlePath) {
  const ledger = member(bundlePath, COST_MEMBER);
  const rows = ledger.requests.map((r) => ({ ctx: rowContext(r), tokens: r.tokens }));
  return {
    reading: "cost.json (run window)",
    schema: ledger.schema,
    membership: ledger.membership.method,
    ...share(rows, ledger.membership.context),
  };
}

export function fromTokens(bundlePath) {
  const t = member(bundlePath, TOKENS_MEMBER);
  const contexts = [["main", t.main], ...Object.entries(t.agents)];
  const cost = (u, k) => u.input + k * u.cache_create + 0.1 * u.cache_read + 5 * u.output;
  const split = (kMain, kAgents) => {
    let orchestrator = 0;
    let all = 0;
    for (const [name, c] of contexts) {
      const w = cost(c.usage, name === "main" ? kMain : kAgents);
      all += w;
      if (name === "main") orchestrator += w;
    }
    return { cache_write_weight: { orchestrator: kMain, agents: kAgents }, orchestrator, all, share_weighted: orchestrator / all };
  };
  const requests = contexts.reduce((n, [, c]) => n + c.requests, 0);
  return {
    reading: "tokens.json (whole session, no 5m/1h split)",
    orchestrator_requests: t.main.requests,
    all_requests: requests,
    share_requests: t.main.requests / requests,
    uniform: [split(2, 2), split(1.25, 1.25)],
    any_split: [split(1.25, 2), split(2, 1.25)],
  };
}

export function fromTranscript(projectsDir, sessionId, bundlePath) {
  const dirs = findTranscriptDirs(projectsDir, sessionId);
  if (dirs.length !== 1) throw new Error(`session ${sessionId}: ${dirs.length} transcript directories, need exactly 1`);
  const { requests } = sessionScan(dirs[0], sessionId, []);
  const dropped = [];
  const rows = requests.map((r, n) => ({
    id: r.id,
    ts: r.record.timestamp,
    ctx: r.context,
    tokens: normalizeTokens(r.usage, n, dropped),
  }));
  if (dropped.length > 0) throw new Error(`refused token counts: ${dropped.join(", ")}`);
  const result = {
    reading: "transcript (whole session, exact split)",
    undecided_context_requests: rows.filter((r) => r.ctx === null).length,
    ...share(rows, "main"),
  };
  if (bundlePath) {
    const ledger = member(bundlePath, COST_MEMBER);
    const ids = new Set(ledger.requests.map((r) => r.request_id));
    const seen = new Set(rows.map((r) => r.id));
    const start = Date.parse(ledger.membership.start);
    const end = Date.parse(ledger.membership.end);
    const outside = { before_window: empty(), inside_window: empty(), after_window: empty() };
    for (const r of rows) {
      if (r.ctx !== "main" || ids.has(r.id)) continue;
      const t = Date.parse(r.ts);
      add(t < start ? outside.before_window : t > end ? outside.after_window : outside.inside_window, r.tokens);
    }
    result.versus_cost_json = {
      window: [ledger.membership.start, ledger.membership.end],
      ledger_rows_not_in_transcript: ledger.requests.filter((r) => !seen.has(r.request_id)).length,
      orchestrator_not_in_ledger: outside,
    };
  }
  return result;
}

function main(argv) {
  const [mode, a, b, c] = argv;
  try {
    let result;
    if (mode === "cost" && a) result = fromCost(a);
    else if (mode === "tokens" && a) result = fromTokens(a);
    else if (mode === "transcript" && a && b) result = fromTranscript(a, b, c);
    else {
      process.stderr.write(
        "usage: share.mjs cost <bundle.json> | tokens <bundle.json> | transcript <projectsDir> <sessionId> [bundle.json]\n"
      );
      return 2;
    }
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return 0;
  } catch (e) {
    process.stderr.write(`share.mjs: ${e.message}\n`);
    return 2;
  }
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
