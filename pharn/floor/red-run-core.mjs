#!/usr/bin/env node
// pharn/floor/red-run-core.mjs — /pharn-test's RED RUN, decided: the preflight (does every AC's level have a runner
// with per-test results?), the binding of a finished ac-test stamp to the mapping and the live tree, and the per-AC
// verdict (did each AC's test fail before the build, for the one reason the record can tell apart?). Contract:
// pharn/pharn-contracts/ac-tests.md, "The red run".
//
// WHY (the queue's item 04, the maintainer's decision — P7): item 03's `/pharn-test` wrote and locked the AC tests but
// never ran them, so a test that cannot fail, is never collected, or is skipped passed unnoticed. The red run runs
// them BEFORE the build and requires each to fail. This module is the floor under that; check-red-run.mjs is its CLI
// and ac-tests-lock.mjs `--record-red-run` re-derives the same verdict before it records anything (L22: the model
// never types the evidence).
//
// P3: it changes when "red for the right reason" changes. The mapping grammar is ac-tests-core.mjs's, the per-test
// record per-test-results-core.mjs's, the level→gate table gate-run-core.mjs's; this file imports all three and restates
// none.
//
// THE VERDICT, per AC (row `AC-<n> | <level> | <file>`), over the per-test record of EVERY gate its level maps to:
//   • the gate is in the stamp, else `ac-level-unavailable`;
//   • each such gate's record is available, else item 01's own reason (`not-configured`, `results-unavailable`, …),
//     fatal here, by its own name; and no per-test ANOMALY of that record sits in the AC's mapped file, else the
//     anomaly's own reason (`duplicate-test-id`, `unknown-status`) — an anomaly in any OTHER file is reported as a
//     NOTE (`unmapped_anomalies`) and never decides the verdict (6.31.0);
//   • entries MATCH when their `file` EQUALS the mapped file (exactly — no case-folding, fail-closed on a
//     case-sensitive volume, grill G13) and their LEAF title starts `AC-<n>:` — never a suite-wide title match,
//     because other features' AC tests share the suite and reuse the ids. Matches are unioned across the gates;
//   • ≥1 match, else `ac-test-not-collected`; none `passed`, else `ac-test-passes-before-build`; none `skipped`, else
//     `ac-test-skipped`. The gate's exit is expected non-zero and is NOT the verdict.
//
// WHAT "FOR THE RIGHT REASON" MEANS HERE, and no more (P0): the record distinguishes COLLECTED-AND-FAILED from
// NOT-COLLECTED (a file that failed to load — a syntax error, or a top-level import of a module the build has not
// written yet, measured on a real vitest run). It cannot tell a test that fails because the behaviour is missing from
// one that fails on a typo in its own body: both are `failed`. That is advisory, and the contract says so.
//
// THE BINDING (grill G1): a verdict is only about THIS mapping's run over THIS tree. bindStamp() requires the stamp to
// validate as `ac-test` for the feature, each run's `files` to equal the mapped files for that gate
// (gate-run-core.mjs acFilesFor), every run to be a gate some level needs, the runs to be EXACTLY what `init` resolves
// now from `<root>/package.json` and the mapping (ids, order, commands, files), and the LIVE fingerprint to equal
// `stamp.fingerprint.final` — the lock and the test files are in the fingerprint, so a test edit or a lock rewrite
// after the run breaks it. Bounded: AGREEMENT, never provenance — a self-consistent fabricated stamp and results set
// over the live tree passes (L43).
//
// TRUST (P2): test ids and titles are untrusted DATA from the project's reporter. They are compared as strings, copied
// into the lock as data, and never interpreted.
//
// THE FIX REASON (7.29.0, CORE-534a — CORE-533 D6, C3, C8). For a SPEC whose frontmatter carries `incident:`
// (spec-template-core.mjs specIncident, the reading the approval pin hashes), AC-1 is the regression test of a fix, and
// "red" also means "red for the reported reason": once AC-1's other checks pass, the run's witnessed fix task
// (fix-task-core.mjs readWitnessed, `pharn/.run/pharn-loop/<feature>/`) must check and name the SPEC's id, else
// `fix-task-unavailable`; AC-1's matched FAILED entries must carry per-test messages (a `pharn-json` results format
// carries none: `fix-messages-unavailable`); and one of those messages must name both the task's error class as a whole
// token and a stack frame in its frame-1 file (`<path>:<digit>`), else `fix-reason-unmatched`. A literal `indexOf`
// search over grammar-checked task strings (fix-task-core.mjs matchingMessage) — no RegExp is built from task or report
// text. On a match the verdict carries `fix: {ac, incident, task_sha256, messages_sha256}` (the sha256 of the JSON of
// the one matching message), which `--record-red-run` writes into the lock; the message text itself is stored nowhere.
// BOUND (P0): the messages are untrusted reporter text, so the check can only ADD a RED, never grant anything (C8); and
// the test's own code can print the class and a frame itself, so a match catches a test that fails by accident, never
// one written to pass the check (R1) — advisory beyond the match. A SPEC without `incident:` is untouched: same
// verdict, `fix: null`.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { acRowsOf } from "./ac-tests-core.mjs";
import { LEVEL_GATES, acFilesFor, discoverGates, levelExcludedGates, resolveSet, validateStamp } from "./gate-run-core.mjs";
import { RECORD_REASONS, formatFor, gateResults, loadResultsConfig, testRecord } from "./per-test-results-core.mjs";
import { specIncident } from "./spec-template-core.mjs";
import { matchingMessage, readWitnessed } from "./fix-task-core.mjs";
import { loadGateExclusion } from "./gate-exclusion-core.mjs";
import { fingerprint } from "./worktree-fingerprint.mjs";

/** The red run's OWN reasons. An AC whose gate record is refused carries item 01's RECORD_REASONS member instead. */
export const OWN_REASONS = Object.freeze([
  "ac-level-unavailable",
  "ac-test-not-collected",
  "ac-test-passes-before-build",
  "ac-test-skipped",
  // 7.29.0 — AC-1 of a SPEC carrying `incident:` (THE FIX REASON, above):
  "fix-messages-unavailable",
  "fix-reason-unmatched",
  "fix-task-unavailable",
]);

/** The three fix reasons, the subset of OWN_REASONS only AC-1 of a SPEC carrying `incident:` can carry. */
export const FIX_REASONS = Object.freeze(["fix-messages-unavailable", "fix-reason-unmatched", "fix-task-unavailable"]);

/** The results formats whose entries carry no per-test messages (per-test-results-formats.mjs: `pharn-json`'s schema has
 *  no message field), so a fix reason cannot be answered from them. */
export const NO_MESSAGE_FORMATS = Object.freeze(["pharn-json"]);

/** The fix context of a red run: `null` when the SPEC beside AC-TESTS.md carries no `incident:` line (or cannot be read
 *  — the run's other checks own that), `{ok: false}` when it carries one that is malformed or that the run's witnessed
 *  task does not check or name, else `{ok: true, incident, task, task_sha256}`. */
export function fixContext({ acTestsPath, root, feature }) {
  let text;
  try {
    text = readFileSync(join(dirname(resolve(acTestsPath)), "SPEC.md"), "utf8");
  } catch {
    return null;
  }
  const inc = specIncident(text);
  if (!inc.present) return null;
  if (!inc.valid) return { ok: false };
  const w = readWitnessed(root, feature);
  if (w.state !== "ok" || w.incident !== inc.id) return { ok: false };
  return { ok: true, incident: inc.id, task: w.task, task_sha256: w.sha256 };
}

/** Every reason an AC can carry: OWN_REASONS (four, plus the three fix reasons since 7.29.0) plus item 01's refusals,
 *  passed through by name. Sorted, closed. */
export const RED_RUN_REASONS = Object.freeze([...OWN_REASONS, ...RECORD_REASONS].sort());

/** The file name run-gates.mjs writes a finished stamp to, under `<out>`. */
export const STAMP_FILE = "stamp.json";

/** The ONE line an unattended caller prints when a level has no runner (grill G11: the brief's `blocked:
 *  no-test-runner`). Built from closed-set values only — AC ids, levels and ALLOWLIST gate ids — so it carries no
 *  project text. 6.36.0: an unavailable AC whose level has discovered gates that the project's `pharn.config.json`
 *  `gates.exclude` removed (`excluded`, non-empty) needs a different remedy than a test-infra increment, so the
 *  suggestion names it — alone when every unavailable AC is exclusion-caused, after the setup command when only some
 *  are. The closed `blocked: no-test-runner — ` prefix is unchanged (S12 is decided by the preflight's exit code). */
export function blockedLine(unavailable) {
  const acs = unavailable.map((u) => `${u.id} (${u.level})`).join(", ");
  const byExclusion = unavailable.filter((u) => Array.isArray(u.excluded) && u.excluded.length);
  const others = unavailable.filter((u) => !byExclusion.includes(u));
  const levels = [...new Set(others.map((u) => u.level))].sort().join(" and ");
  const setup = `/pharn-ship "set up a test runner for ${levels} with per-test results (spec_kind: test-infra)"`;
  const unexclude = byExclusion.length
    ? `remove ${[...new Set(byExclusion.flatMap((u) => u.excluded))].join(", ")} from pharn.config.json gates.exclude, or ` +
      `re-specify ${byExclusion.map((u) => u.id).join(", ")} at a level whose gate is not excluded`
    : null;
  const suggested = others.length === 0 && unexclude ? unexclude : unexclude ? `${setup}; and ${unexclude}` : setup;
  return `blocked: no-test-runner — ${acs}; suggested: ${suggested}`;
}

/** The feature a mapping belongs to: the name of the directory AC-TESTS.md sits in. */
export function featureOf(acTestsPath) {
  return basename(dirname(resolve(acTestsPath)));
}

/** Read AC-TESTS.md and return its rows (ac-tests-core.mjs acRowsOf), or a refusal. */
export function readRows(acTestsPath) {
  let text;
  try {
    text = readFileSync(acTestsPath, "utf8");
  } catch (e) {
    return { ok: false, reason: `${acTestsPath} is not readable: ${e.code ?? e.message}` };
  }
  const rows = acRowsOf(text);
  return rows.ok ? rows : { ok: false, reason: `${acTestsPath}: ${rows.reason}` };
}

/**
 * PREFLIGHT, before anything runs: for each AC, its level's gates that package.json has (discoverGates), and for
 * each of those a configured per-test results format. An AC is unavailable when its level has no discovered gate,
 * or when ANY of its discovered gates has no results format — the verdict needs every gate's record, so a partly
 * configured level would fail later for a reason a human cannot act on before the run (grill G6).
 * `exclude` (6.36.0, required — L41): the project's declared gate exclusion (gate-exclusion-core.mjs), removed from
 * discovery exactly as the run removes it; a level whose discovered gates are ALL excluded is unavailable, and its
 * entry carries those ids in `excluded` — never a vacuous pass over a level nothing will run (L34).
 * @returns {{unavailable: {id: string, level: string, why: string, excluded: string[]}[], gates: string[]}}
 */
export function preflight({ rows, scripts, root, exclude }) {
  if (!Array.isArray(exclude)) throw new TypeError("preflight: `exclude` must be the loaded gate exclusion (an array)");
  const discovered = new Set(discoverGates(scripts).map((e) => e.id));
  const have = new Set([...discovered].filter((id) => !exclude.includes(id)));
  const config = loadResultsConfig(root);
  const unavailable = [];
  const gates = new Set();
  for (const r of rows) {
    const ids = LEVEL_GATES[r.level].filter((id) => have.has(id));
    if (ids.length === 0) {
      // The one rule (gate-run-core levelExcludedGates, which check-ac-tests also applies at plan time — L35), read
      // against the manifest; with no manifest the reason is "no script", never the exclusion.
      const excluded =
        scripts !== null && typeof scripts === "object" && !Array.isArray(scripts)
          ? levelExcludedGates({ level: r.level, scripts, exclude })
          : [];
      unavailable.push({
        id: r.id,
        level: r.level,
        why: excluded.length
          ? `every ${r.level} gate package.json has (${excluded.map((g) => `\`${g}\``).join(", ")}) is excluded by the project's pharn.config.json gates.exclude`
          : `package.json has no ${LEVEL_GATES[r.level].map((g) => `\`${g}\``).join(" or ")} script`,
        excluded,
      });
      continue;
    }
    const unconfigured = ids.filter((id) => !formatFor(config, id).ok);
    if (unconfigured.length) {
      const f = formatFor(config, unconfigured[0]);
      unavailable.push({
        id: r.id,
        level: r.level,
        why: `no per-test results for ${unconfigured.map((g) => `\`${g}\``).join(", ")} (${f.reason_code})`,
        excluded: [],
      });
      continue;
    }
    for (const id of ids) gates.add(id);
  }
  return { unavailable, gates: [...gates].sort() };
}

/** Bind a finished stamp to the mapping and the live tree (grill G1). Returns `{ok: true}` or a refusal. `root` is
 *  the project root the gates ran in and the fingerprint is taken over. */
export function bindStamp({ stamp, rows, feature, root }) {
  const v = validateStamp(stamp, { stage: "ac-test", feature });
  if (!v.ok) return { ok: false, reason: `the stamp is not a finished ac-test run of ${feature}: ${v.reason_code} — ${v.reason}` };
  for (const run of stamp.runs) {
    const want = acFilesFor(rows, run.id);
    if (want.length === 0) return { ok: false, reason: `the stamp ran gate ${JSON.stringify(run.id)}, which no mapped level needs` };
    const got = Array.isArray(run.files) ? run.files : [];
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      return { ok: false, reason: `gate ${run.id} ran files other than the mapping's — the stamp is not this mapping's red run` };
    }
  }
  // HOW each gate ran (REVIEW finding 6): the runs must be EXACTLY what `init --stage ac-test` resolves NOW from the live
  // `<root>/package.json` and this mapping — same ids, order, commands and files. Without it a hand-edited in-progress
  // record (a swapped command) or an init over another manifest (one e2e gate dropped) still bound. Bounded: this is the
  // manifest at `<root>/package.json`, the one /pharn-test's pinned init discovers from.
  if (stamp.source !== "discover")
    return { ok: false, reason: "the stamp's gate set was not discovered — an ac-test run never takes --gates" };
  let scripts;
  try {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    scripts = pkg && typeof pkg === "object" ? pkg.scripts : null;
  } catch (e) {
    return { ok: false, reason: `cannot read ${join(root, "package.json")} to re-resolve the red run's gates: ${e.code ?? e.message}` };
  }
  // The exclusion `init` applied (6.36.0), read from the same root. A declaration changed since the run re-resolves to a
  // different set (or refuses) when it touches a level gate the mapping needs; any edit to pharn.config.json also moves
  // the fingerprint compared below, so the stamp does not bind either way.
  const ex = loadGateExclusion(root);
  if (!ex.ok) return { ok: false, reason: `cannot re-resolve the red run's gates: ${ex.reason}` };
  const res = resolveSet({ stage: "ac-test", feature, scripts, acRows: rows, exclude: ex.exclude });
  if (!res.ok) return { ok: false, reason: `the live package.json no longer resolves this mapping's red run: ${res.reason_code}` };
  const shape = (xs) => JSON.stringify(xs.map((e) => [e.id, e.shell ?? null, e.argv ?? null, e.files ?? []]));
  if (shape(res.spec.entries) !== shape(stamp.runs)) {
    return {
      ok: false,
      reason: "the stamp's gates are not the ones init resolves from the live package.json and mapping — a command or the gate set differs",
    };
  }
  const fp = fingerprint(root, { feature });
  if (!fp.ok) return { ok: false, reason: `cannot fingerprint the tree: ${fp.reason}` };
  if (fp.algo !== stamp.fingerprint.algo) {
    // A stamp from before an ALGO bump (worktree-fingerprint.mjs, UPGRADES) — refused by name, never as a tree change.
    return { ok: false, reason: `the red run was fingerprinted with ${stamp.fingerprint.algo}, the live tree with ${fp.algo} — re-run it` };
  }
  if (fp.digest !== stamp.fingerprint.final) {
    return { ok: false, reason: "the tree changed since the red run (a test file, the mapping or the lock) — re-run it" };
  }
  return { ok: true };
}

/**
 * THE MATCH RULE, one copy (L35): the red run's verdict and /pharn-verify's AC gate (ac-gate-core.mjs) both call it.
 * Over the per-test records of `gateIds` (`recordOf(gateId)` → a per-test-results-core.mjs testRecord), an entry belongs to
 * AC `id` when its `file` EQUALS one of `files` — exactly, no case-folding — and its LEAF title starts `<id>:`. Never a
 * suite-wide title match: other features' AC tests share the suite and reuse the ids. EVERY observation is kept — one
 * per (gate, test) — never one status per test id: two e2e gates can report the same id, and keying by id let the later
 * gate's `failed` overwrite the earlier one's `passed` (REVIEW finding 1). The first refused record stops the walk and
 * is returned by name.
 *
 * A PER-TEST ANOMALY (6.31.0, per-test-results-core.mjs ANOMALY_REASONS) refuses the AC only when its `file` EQUALS one of
 * `files` — the same exact comparison the match uses — because a test there whose status cannot be read (a shared id,
 * a flaky run the report marks, an expected failure) could be this AC's test: fail-closed where the verdict reads.
 * Anywhere else it is not this AC's business and is skipped here; unmappedAnomalies() reports it. Before 6.31.0 one
 * such test anywhere in the suite refused the whole record, and every AC with it.
 * @returns {{refused: {gate: string, reason_code: string, reason: string} | null, observations: {gate: string, id: string, status: string}[]}}
 */
export function observeAc({ id, files, gateIds, recordOf }) {
  const observations = [];
  for (const gateId of gateIds) {
    const rec = recordOf(gateId);
    if (!rec.ok) return { refused: { gate: gateId, reason_code: rec.reason_code, reason: rec.reason }, observations: [] };
    const inMapped = rec.anomalies.find((a) => files.includes(a.file));
    if (inMapped) return { refused: { gate: gateId, reason_code: inMapped.reason_code, reason: inMapped.reason }, observations: [] };
    for (const t of rec.tests) {
      if (files.includes(t.file) && t.title.startsWith(`${id}:`)) observations.push({ gate: gateId, id: t.id, status: t.status });
    }
  }
  return { refused: null, observations };
}

/** How many example ids an unmapped-anomaly entry carries. The count is exact; the examples only give a reader a
 *  place to start, and a suite can hold thousands of parametrized duplicates, so the list stays bounded. */
export const MAX_ANOMALY_EXAMPLES = 3;

/**
 * The per-test anomalies NO verdict read (6.31.0): over the `ok` records in `records` (a Map gate → testRecord, the
 * records a red run or an AC gate actually read), those in no file a mapping row maps AT A LEVEL WHOSE GATES INCLUDE
 * THAT GATE — exactly the ones observeAc never sees, since it reads a row's file only through its own level's gates —
 * summarized as `[{gate, reason, count, examples}]`, sorted by gate then reason, `examples` the first
 * MAX_ANOMALY_EXAMPLES ids in id order. `rows` is the mapping's `[{file, level}]` (`[]` for a bootstrap SPEC, which maps
 * nothing). REPORTED, never verdict-bearing: every other anomaly is observeAc's refusal instead, so none is dropped.
 * The ids are untrusted DATA from the project's reporter.
 */
export function unmappedAnomalies({ records, rows }) {
  if (!Array.isArray(rows)) throw new TypeError("unmappedAnomalies: `rows` must be the mapping's [{file, level}] rows");
  const decided = (gate, file) => rows.some((r) => r.file === file && (LEVEL_GATES[r.level] ?? []).includes(gate));
  const groups = new Map();
  for (const [gate, rec] of records) {
    if (!rec || !rec.ok) continue;
    for (const a of rec.anomalies) {
      if (decided(gate, a.file)) continue;
      const key = `${gate}\0${a.reason_code}`;
      if (!groups.has(key)) groups.set(key, { gate, reason: a.reason_code, ids: [] });
      groups.get(key).ids.push(a.id);
    }
  }
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  return [...groups.values()]
    .sort((x, y) => cmp(x.gate, y.gate) || cmp(x.reason, y.reason))
    .map((g) => ({ gate: g.gate, reason: g.reason, count: g.ids.length, examples: [...g.ids].sort(cmp).slice(0, MAX_ANOMALY_EXAMPLES) }));
}

/**
 * THE VERDICT over a bound stamp. Each AC gets `reason: null` (red, as required) or one RED_RUN_REASONS member, and
 * the matched test ids (untrusted data, sorted, unique). `unmapped_anomalies` reports, never decides (6.31.0). `fix`
 * (7.29.0) is AC-1's fix evidence on a GREEN verdict over a SPEC carrying `incident:`, else null; `fix` (the input) is
 * fixContext()'s value, null for every other SPEC.
 * @returns {{green: boolean, acs: {id: string, level: string, file: string, reason: string|null, detail: string, tests: string[]}[], gates: {gate: string, results_sha256: string}[], unmapped_anomalies: {gate: string, reason: string, count: number, examples: string[]}[]}}
 */
export function verdict({ rows, stamp, outDir, root, fix = null }) {
  let fixEvidence = null;
  const records = new Map();
  const recordOf = (gateId) => {
    if (!records.has(gateId)) records.set(gateId, testRecord({ stamp, outDir, gateId, root }));
    return records.get(gateId);
  };
  const inStamp = new Set(stamp.runs.map((r) => r.id));
  const acs = [];
  for (const row of rows) {
    const ac = { id: row.id, level: row.level, file: row.file, reason: null, detail: "", tests: [] };
    acs.push(ac);
    const gateIds = LEVEL_GATES[row.level].filter((id) => inStamp.has(id));
    if (gateIds.length === 0) {
      ac.reason = "ac-level-unavailable";
      ac.detail = `the run has none of ${LEVEL_GATES[row.level].join(", ")}`;
      continue;
    }
    const obs = observeAc({ id: row.id, files: [row.file], gateIds, recordOf });
    if (obs.refused) {
      ac.reason = obs.refused.reason_code;
      ac.detail = `gate ${obs.refused.gate}: ${obs.refused.reason}`;
      continue;
    }
    const statuses = obs.observations.map((o) => o.status);
    ac.tests = [...new Set(obs.observations.map((o) => o.id))].sort();
    const count = (status) => statuses.filter((x) => x === status).length;
    if (statuses.length === 0) {
      ac.reason = "ac-test-not-collected";
      ac.detail = `no test titled \`${row.id}: …\` was collected from ${row.file} — it failed to load, or the title is wrong`;
    } else if (count("passed")) {
      ac.reason = "ac-test-passes-before-build";
      ac.detail = `${count("passed")} of ${statuses.length} matched result(s) passed before the build`;
    } else if (count("skipped")) {
      ac.reason = "ac-test-skipped";
      ac.detail = `${count("skipped")} of ${statuses.length} matched result(s) are skipped`;
    } else if (fix !== null && row.id === "AC-1") {
      const r = fixReason({ fix, row, gateIds, stamp, outDir, root });
      if (r.reason) {
        ac.reason = r.reason;
        ac.detail = r.detail;
      } else fixEvidence = r.evidence;
    }
  }
  for (const ac of acs) {
    if (ac.reason !== null && !RED_RUN_REASONS.includes(ac.reason))
      throw new Error(`internal: ${ac.reason} is not a RED_RUN_REASONS member`);
  }
  const gates = [...records.entries()]
    .filter(([, rec]) => rec.ok)
    .map(([gate, rec]) => ({ gate, results_sha256: rec.results_sha256 }))
    .sort((a, b) => (a.gate < b.gate ? -1 : 1));
  const unmapped_anomalies = unmappedAnomalies({ records, rows });
  const green = acs.every((a) => a.reason === null);
  return { green, acs, gates, unmapped_anomalies, fix: green ? fixEvidence : null };
}

/** AC-1's fix reason (THE FIX REASON, header), over the matched FAILED entries of every gate its level maps to. Returns
 *  `{reason, detail}` or `{evidence}`. The details name codes and fixed text only — never a task value or a message. */
function fixReason({ fix, row, gateIds, stamp, outDir, root }) {
  if (!fix.ok) {
    return {
      reason: "fix-task-unavailable",
      detail: "the SPEC carries an `incident:` line, but this run holds no checked fix task naming it (fix-task.mjs --witness)",
    };
  }
  const messages = [];
  let capable = 0;
  for (const gateId of gateIds) {
    const g = gateResults({ stamp, outDir, gateId, root });
    if (!g.ok) continue;
    const matched = g.parsed.entries.filter((e) => e.file === row.file && e.status === "failed" && e.title.startsWith(`${row.id}:`));
    if (matched.length === 0 || NO_MESSAGE_FORMATS.includes(g.format)) continue;
    capable += matched.length;
    for (const e of matched) for (const m of Array.isArray(e.messages) ? e.messages : []) messages.push(m);
  }
  if (capable === 0) {
    return {
      reason: "fix-messages-unavailable",
      detail: `the results format of ${row.id}'s gate carries no per-test failure messages (${NO_MESSAGE_FORMATS.join(", ")}), so the reported reason cannot be checked`,
    };
  }
  const m = matchingMessage(messages, fix.task);
  if (m === null) {
    return {
      reason: "fix-reason-unmatched",
      detail: `no failure message of ${row.id}'s test names both the fix task's error class and a stack frame in its frame-1 file`,
    };
  }
  return {
    evidence: {
      ac: row.id,
      incident: fix.incident,
      task_sha256: fix.task_sha256,
      messages_sha256: createHash("sha256").update(JSON.stringify(m)).digest("hex"),
    },
  };
}

/** Read `<out>/stamp.json`: the parsed stamp and the sha256 of its bytes, or a refusal. */
export function readStamp(outDir) {
  const path = join(outDir, STAMP_FILE);
  let bytes;
  try {
    bytes = readFileSync(path);
  } catch (e) {
    return { ok: false, reason: `${path} is not readable (${e.code ?? e.message}) — the red run did not finish` };
  }
  try {
    return { ok: true, stamp: JSON.parse(bytes.toString("utf8")), sha256: createHash("sha256").update(bytes).digest("hex") };
  } catch (e) {
    return { ok: false, reason: `${path} is not JSON: ${e.message}` };
  }
}

/** The whole decision for a finished run: rows, stamp, binding, verdict. Used by both CLIs so they cannot disagree. */
export function evaluateRedRun({ acTestsPath, outDir, root }) {
  const rows = readRows(acTestsPath);
  if (!rows.ok) return { ok: false, reason: rows.reason };
  const st = readStamp(outDir);
  if (!st.ok) return st;
  const feature = featureOf(acTestsPath);
  const bound = bindStamp({ stamp: st.stamp, rows: rows.rows, feature, root });
  if (!bound.ok) return bound;
  const fix = fixContext({ acTestsPath, root, feature });
  return {
    ok: true,
    feature,
    rows: rows.rows,
    stamp_sha256: st.sha256,
    ...verdict({ rows: rows.rows, stamp: st.stamp, outDir, root, fix }),
  };
}
