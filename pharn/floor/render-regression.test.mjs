// pharn/floor/render-regression.test.mjs — render-regression.mjs's suite: the render per outcome
// (no-regressions / regressions / inconclusive / a refusal), fencing of hostile text, the L62 case, no
// absolute path in any rendered outcome (GRILL G10), the ★ REGRESSION.md enumeration (GRILL G9), and a
// style probe (prettier + markdownlint-cli2) that self-skips when `node_modules` is not installed.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { renderDone, renderRefused, preRunLines, entryGateLines } from "./render-regression.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..");

// Absolute-path detection is imported by the TEST ONLY (GRILL G10/G6 — the renderer's own load graph must
// never grow to carry it).
import { ABS_PATH_RE } from "./cost-value-core.mjs";

function baseReport(overrides = {}) {
  return {
    base: "a".repeat(40),
    inside: ["src/a.js"],
    outside_gates: { test: { base: 0, head: 0 }, lint: { base: 0, head: 0 } },
    regressions: [],
    pre_existing: [],
    verdict: "no-regressions",
    ...overrides,
  };
}

function baseScope(overrides = {}) {
  return {
    inside: ["src/a.js"],
    declared: ["src/a.js"],
    escaped: [],
    escape_exempt: [],
    outside_tests: [],
    outside_eval_pairs: [],
    ...overrides,
  };
}

function baseProgress(overrides = {}) {
  return {
    install: { kind: "cmd", cmd: "npm ci", unmeasured: false },
    installResult: { ran: true, exit: 0, timedOut: false },
    cleanupResult: { ok: true },
    e2eExcluded: [],
    styleSkipped: false,
    ...overrides,
  };
}

// ── ONE PER OUTCOME ──────────────────────────────────────────────────────────────────────────────────
test("renderDone: no-regressions — the headline verdict line and the install command are present", () => {
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress: baseProgress() });
  assert.match(md, /^# REGRESSION — demo/);
  assert.match(md, /NO REGRESSIONS/);
  assert.match(md, /npm ci/);
});

test("renderDone: regressions — the count is stated, and the flipped gate is visible", () => {
  const report = baseReport({ verdict: "regressions", regressions: ["lint"], outside_gates: { lint: { base: 0, head: 1 } } });
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report, scope: baseScope(), progress: baseProgress() });
  assert.match(md, /1 REGRESSION\(S\) OUTSIDE THE FEATURE — STAGE FAILS/);
  assert.match(md, /REGRESSION/);
});

test("renderDone: inconclusive — the reason is quoted as DATA, and the headline never claims a pass or fail", () => {
  const report = baseReport({ verdict: "inconclusive", reason: "gate set mismatch between base and head" });
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report, scope: baseScope(), progress: baseProgress() });
  assert.match(md, /INCONCLUSIVE/);
  assert.match(md, /gate set mismatch between base and head/);
  assert.doesNotMatch(md, /NO REGRESSIONS/);
});

test("renderDone: a failed base install is named on ITS OWN line, and pre-existing gates are labeled accordingly", () => {
  const report = baseReport({ pre_existing: ["test", "lint"] });
  const progress = baseProgress({ installResult: { ran: true, exit: 1, timedOut: false } });
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report, scope: baseScope(), progress });
  assert.match(md, /THE BASE-COMMIT INSTALL FAILED/);
  assert.match(md, /regress-failed-install-false-green/);
});

// A6 (GATE 2 review): the warning must render ABOVE the verdict line (not six-plus lines below it, where
// a reader sees "NO REGRESSIONS" first and the caveat only afterward), and the "reads red" clause must be
// CONDITIONED on the report's own pre_existing rather than an unconditional "every base gate".
test("★ A6 — the failed-install warning renders BEFORE the verdict line, and never claims EVERY base gate went red", () => {
  const withPreExisting = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport({ pre_existing: ["test", "lint"] }),
    scope: baseScope(),
    progress: baseProgress({ installResult: { ran: true, exit: 1, timedOut: false } }),
  });
  const warnIdx = withPreExisting.indexOf("THE BASE-COMMIT INSTALL FAILED");
  const verdictIdx = withPreExisting.indexOf("NO REGRESSIONS");
  assert.ok(warnIdx >= 0 && verdictIdx >= 0, "both the warning and the verdict must render");
  assert.ok(warnIdx < verdictIdx, "the install-failure warning must render BEFORE the verdict line");
  assert.doesNotMatch(withPreExisting, /every base gate/i, "must never claim EVERY base gate went red");
  assert.match(withPreExisting, /2 gate\(s\) classified/, "must name the ACTUAL pre_existing count");

  // No base gate happened to read red this run — the warning must say so honestly, not assume any did.
  const withNonePreExisting = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport({ pre_existing: [] }),
    scope: baseScope(),
    progress: baseProgress({ installResult: { ran: true, exit: 1, timedOut: false } }),
  });
  assert.match(withNonePreExisting, /none were, this run/);
  assert.doesNotMatch(withNonePreExisting, /every base gate/i);
});

test("renderDone: install none (no-manifest), and an UNMEASURED lockfile family is labeled honestly", () => {
  const noManifest = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({ install: { kind: "none", reason: "no-manifest" }, installResult: null }),
  });
  assert.match(noManifest, /install: none \(no-manifest\)/);

  const unmeasured = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({ install: { kind: "cmd", cmd: "pnpm install --frozen-lockfile", unmeasured: true } }),
  });
  assert.match(unmeasured, /UNMEASURED/);
  assert.match(unmeasured, /pnpm install --frozen-lockfile/);
});

test("renderDone (6.66.0): a DECLARED install says so; head-node-modules states its approximation in fixed text, no path", () => {
  const at = (install) =>
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport(),
      scope: baseScope(),
      progress: baseProgress({ install, installResult: null }),
    });
  const declared = "pharn.config.json#regress.install";
  const none = at({ kind: "none", cmd: null, unmeasured: false, declaredIn: declared });
  assert.match(none, /^install: none \(declared in `pharn\.config\.json#regress\.install`\)$/m);
  const fam = at({ kind: "cmd", cmd: "yarn install --frozen-lockfile", unmeasured: true, family: "yarn", declaredIn: declared });
  assert.match(
    fam,
    /^install \(UNMEASURED — no run of this stage has exercised this command\) \(declared in `pharn\.config\.json#regress\.install`\):$/m
  );
  // GATE 2 review: a FAILED declared install says where its command came from, too (and an undeclared one does not).
  const failedAt = (install) =>
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport(),
      scope: baseScope(),
      progress: baseProgress({ install, installResult: { ran: true, exit: 1, timedOut: false } }),
    });
  assert.match(
    failedAt({ kind: "cmd", cmd: "npm ci", unmeasured: false, family: "npm", declaredIn: declared }),
    /\*\*THE BASE-COMMIT INSTALL FAILED\*\* \(exit 1; the command was declared in `pharn\.config\.json#regress\.install`\) — /
  );
  assert.match(failedAt({ kind: "cmd", cmd: "npm ci", unmeasured: false }), /\*\*THE BASE-COMMIT INSTALL FAILED\*\* \(exit 1\) — /);
  const link = at({ kind: "none", cmd: null, unmeasured: false, link: "head-node-modules", declaredIn: declared });
  assert.match(
    link,
    /^install: none — `pharn\.config\.json#regress\.install` is `head-node-modules`: the base worktree used THIS tree's installed `node_modules`/m
  );
  assert.match(
    link,
    /\*\*APPROXIMATION:\*\* .* a regression caused purely by a dependency change is red on both sides and reads `pre_existing` — it is not attributed\./
  );
  assert.ok(!/\/(tmp|private|Users|home)\//.test(link), "the link line names no absolute path");
  // CONTROL: an undeclared none renders exactly as before 6.66.0.
  assert.match(at({ kind: "none", cmd: null, unmeasured: false }), /^install: none$/m);
});

test("renderDone: e2e_excluded is rendered as 'not run at regress (verify-only)', and styleSkipped is stated", () => {
  const md = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({ e2eExcluded: ["e2e", "test:e2e"], styleSkipped: true }),
  });
  assert.match(md, /not run at regress \(verify-only\): e2e, test:e2e/);
  assert.match(md, /style gates were SKIPPED/);
});

test("renderDone: a cleanup failure is reported, and never voids the already-written verdict", () => {
  const md = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({ cleanupResult: { ok: false, error: "ENOTEMPTY" } }),
  });
  assert.match(md, /removing the base worktree FAILED/);
  assert.match(md, /ENOTEMPTY/);
  assert.match(md, /NO REGRESSIONS/, "the verdict headline is unaffected by a cleanup failure");
});

test("renderRefused: chain-red / missing-artifact / plan-files-unparseable / scope-escaped all render 'NOT measured' plus a quoted detail", () => {
  for (const reasonCode of ["chain-red", "missing-artifact", "plan-files-unparseable", "scope-escaped"]) {
    const md = renderRefused({ feature: "demo", reasonCode, detail: `synthetic detail for ${reasonCode}` });
    assert.match(md, /refused: `/);
    assert.match(md, new RegExp(reasonCode));
    assert.match(md, /regression NOT measured/);
    assert.match(md, new RegExp(`synthetic detail for ${reasonCode}`));
  }
});

// ── FENCING OF HOSTILE TEXT / L62 ───────────────────────────────────────────────────────────────────
test("a gate id containing a fake heading or a fence run never becomes document structure", () => {
  const report = baseReport({
    outside_gates: { "# fake heading\n```\nmalicious": { base: 0, head: 1 } },
    verdict: "regressions",
    regressions: ["x"],
  });
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report, scope: baseScope(), progress: baseProgress() });
  // The id is JSON-quoted via dataText and always preceded by fixed prose on the same line, so it can
  // never sit at column 0.
  assert.doesNotMatch(md, /^# fake heading$/m);
  assert.match(md, /gate: base exit/);
});

test("L62 — a non-string 'reason'/'error'/'detail' whose own toString is not callable renders via dataText, never throws", () => {
  const needlesToString = JSON.parse('{"toString":1}');
  assert.doesNotThrow(() =>
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport({ verdict: "inconclusive", reason: needlesToString }),
      scope: baseScope(),
      progress: baseProgress(),
    })
  );
  assert.doesNotThrow(() =>
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport(),
      scope: baseScope(),
      progress: baseProgress({ cleanupResult: { ok: false, error: needlesToString } }),
    })
  );
  assert.doesNotThrow(() => renderRefused({ feature: "demo", reasonCode: "chain-red", detail: needlesToString }));
  // The control: a bare String() really does throw on it.
  assert.throws(() => String(needlesToString), /Cannot convert object to primitive value/);
});

// ── NO ABSOLUTE PATH ANYWHERE (GRILL G10) ───────────────────────────────────────────────────────────
test("★ G10 — every outcome, built from the REPO-RELATIVE inputs stage-regress.mjs is responsible for supplying, renders no absolute-path-shaped string", () => {
  // This is a property of the COMMITTED OUTPUT under CORRECT use, exactly as the plan states: the renderer
  // does not scrub a path it is handed (it only quotes what it receives), so the guarantee lives in
  // `stage-regress.mjs` handing every child repo-relative paths. This test therefore exercises every
  // render shape with the kind of input the CLI actually produces, never a deliberately hostile one.
  const outcomes = [
    renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress: baseProgress() }),
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport({ verdict: "regressions", regressions: ["lint"], outside_gates: { lint: { base: 0, head: 1 } } }),
      scope: baseScope({ escape_exempt: ["pharn/features/demo/PLAN.md"] }),
      progress: baseProgress(),
    }),
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport({ verdict: "inconclusive", reason: "gate set mismatch between base and head" }),
      scope: baseScope(),
      progress: baseProgress(),
    }),
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport(),
      scope: baseScope(),
      progress: baseProgress({
        cleanupResult: { ok: false, error: "EBUSY: resource busy or locked, rmdir 'pharn/.run/pharn-regress/base'" },
      }),
    }),
    renderRefused({
      feature: "demo",
      reasonCode: "chain-red",
      detail: "RED — spec->plan chain BROKEN: PLAN's carried spec_content_hash (…) != the SPEC's current body hash (…)",
    }),
  ];
  for (const md of outcomes) {
    assert.ok(!ABS_PATH_RE.test(md), `a repo-relative-only render must contain no absolute-path-shaped string:\n${md}`);
  }
  const hostileAbs = "/Users/someone/Projects/x/leaked.js";
  assert.ok(ABS_PATH_RE.test(`{"cwd":"${hostileAbs}"}`), "the control: the pattern really does match a real absolute path");
});

// ── ★ REGRESSION.md ENUMERATION (GRILL G9, the RUN-REPORT.md precedent) ─────────────────────────────
test("★ ENUMERATION (G9) — every site that must know REGRESSION.md names it", () => {
  const SITES = [
    ["pharn/floor/check-regress.mjs", /PIPELINE_ARTIFACTS[\s\S]*?"REGRESSION\.md"[\s\S]*?\];/],
    ["pharn/floor/reconcile-ignore.json", /"names":[\s\S]*?"REGRESSION\.md"/],
    ["pharn/floor/worktree-fingerprint.mjs", /EXCLUDED_ARTIFACTS[\s\S]*?"REGRESSION\.md"[\s\S]*?\]\);/],
    ["pharn/floor/loop-closeout.mjs", /STAGE_ARTIFACTS[\s\S]*?"REGRESSION\.md"[\s\S]*?\]\);/], // Step 6c's staging list, in the loop's closeout (6.44.0)
    [".prettierignore", /^pharn\/features\/\*\/REGRESSION\.md$/m],
    [".markdownlint-cli2.jsonc", /"pharn\/features\/\*\/REGRESSION\.md"/],
  ];
  assert.equal(SITES.length, 6, "non-vacuity: the site set must be counted");
  for (const [rel, re] of SITES) {
    const text = readFileSync(join(REPO, rel), "utf8");
    assert.match(text, re, `${rel} must name REGRESSION.md`);
  }
});

// ── STYLE PROBE — self-skips when node_modules is not installed ────────────────────────────────────
//
// A rendered REGRESSION.md is deliberately unformattable (it quotes untrusted text verbatim), so the
// commitment this repo makes is that the two style gates IGNORE it rather than flag it. This probe writes
// a deliberately malformed fixture (a heading missing its space, ragged inline spacing — real prettier and
// markdownlint findings) at the ignored glob's own path and asserts both tools pass it silently. If the
// ignore entries above were ever dropped, this is the test that would turn red instead of the next real
// pipeline run's `npm run check`.
test("style probe: a REGRESSION.md fixture under pharn/features/ is correctly ignored by prettier and markdownlint-cli2", (t) => {
  const prettierBin = join(REPO, "node_modules", ".bin", "prettier");
  const mdlintBin = join(REPO, "node_modules", ".bin", "markdownlint-cli2");
  if (!existsSync(prettierBin) || !existsSync(mdlintBin)) {
    t.skip("node_modules is not installed — this probe needs the dev toolchain, not the floor gate");
    return;
  }
  const rel = "pharn/features/render-regression-style-probe-tmp/REGRESSION.md";
  const abs = join(REPO, rel);
  // M11 (GATE 2 review): this fixture MUST live at a real pharn/features/*/REGRESSION.md path for the
  // probe to mean anything (the ignore globs it exercises are repo-relative, unlike render-run-report's
  // own scratch() fixtures, which build STANDALONE throwaway repos for a different purpose). A killed run
  // can therefore leave this untracked directory behind regardless of any cleanup code here — that is an
  // unavoidable residual of any interruptible process, never fully closed by a try/finally alone. Two
  // mitigations: (1) defensively clear any STALE leftover from a PREVIOUS killed run before writing, so
  // repeated runs self-heal; (2) register the SAME cleanup via `t.after()` too, as a second path to it that
  // does not depend on the `finally` block below being reached.
  rmSync(dirname(abs), { recursive: true, force: true });
  t.after(() => rmSync(dirname(abs), { recursive: true, force: true }));
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, "#REGRESSION\nunformatted   text   here\n");
  try {
    assert.doesNotThrow(
      () => execFileSync(prettierBin, ["--check", rel], { cwd: REPO, stdio: ["ignore", "pipe", "pipe"] }),
      "prettier must treat the fixture as ignored (a real finding would exit non-zero)"
    );
    assert.doesNotThrow(
      // --no-globs is LOAD-BEARING (CLAUDE.md, Step 2b): without it markdownlint-cli2 ADDS its config's
      // own `globs` (**/*.md) to this argv path rather than replacing it, so the run also lints every
      // OTHER markdown file in the repo — exactly the gotcha that section documents.
      () => execFileSync(mdlintBin, ["--no-globs", rel], { cwd: REPO, stdio: ["ignore", "pipe", "pipe"] }),
      "markdownlint-cli2 must treat the fixture as ignored (a real finding — missing heading space — would exit non-zero)"
    );
  } finally {
    rmSync(dirname(abs), { recursive: true, force: true });
  }
});

// ── BASE-EVIDENCE REUSE (6.33.0) — one line, from the report's own block ──────────────────────────────────
const REQ = "f".repeat(64);

test("renderDone: a HIT names the reuse and the requirement, says nothing ran at BASE, and replaces the install line", () => {
  const progress = baseProgress({
    installResult: null,
    baseEvidence: { reused: true, miss: null, requirement_sha256: REQ, recorded: true, notRecordedWhy: null },
  });
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress });
  assert.match(md, /BASE evidence: REUSED — .*created no base worktree, ran no install and ran no base gate/);
  assert.ok(md.includes(REQ));
  assert.match(md, /install: none run by this invocation \(the BASE evidence was reused\)/);
  assert.doesNotMatch(md, /npm ci/, "no install command is shown for an install that did not run");
});

test("renderDone: a miss names its category and whether the evidence was recorded, or why not", () => {
  const recorded = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({
      baseEvidence: { reused: false, miss: "gates-changed", requirement_sha256: REQ, recorded: true, notRecordedWhy: null },
    }),
  });
  assert.match(recorded, /BASE evidence: produced by this invocation \(not reused: `gates-changed`\); recorded for reuse/);
  const notRecorded = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({
      baseEvidence: { reused: false, miss: "no-delivery-run", requirement_sha256: REQ, recorded: false, notRecordedWhy: "no-delivery-run" },
    }),
  });
  assert.match(notRecorded, /not reused: `no-delivery-run`\); not recorded for reuse \(`no-delivery-run`\)/);
  assert.match(notRecorded, /npm ci/, "a miss keeps the ordinary install line");
});

test("renderDone: with no baseEvidence (an older caller) nothing about reuse is rendered", () => {
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress: baseProgress() });
  assert.doesNotMatch(md, /BASE evidence/);
});

// ── 6.37.0: the pre-run snapshot (regress-pre-run-snapshot) ──────────────────────────────────────────────────────
const done = (pre) =>
  renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope({ pre_run_snapshot: pre }),
    progress: baseProgress(),
  });

test("renderDone: applied with paths lists them, fenced, as reported-not-counted; applied with none says so; a miss names its status", () => {
  const md = done({ status: "applied", unchanged: ["src/user.js", "pharn/features/old/SPEC.md"] });
  assert.match(md, /already changed when this run began \(2\)/);
  assert.match(md, /NOT counted as this build's escape/);
  assert.match(md, /```text\nsrc\/user\.js\npharn\/features\/old\/SPEC\.md\n```/);
  assert.match(done({ status: "applied", unchanged: [] }), /pre-run snapshot: applied — no undeclared path/);
  assert.match(
    done({ status: "other-run", unchanged: [] }),
    /pre-run snapshot: not applied \(other-run\) — every undeclared changed path is counted\./
  );
});

test("renderDone: a standalone regress (`no-delivery-run`) or an older scope with no block renders byte-identically to before", () => {
  const before = renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress: baseProgress() });
  assert.equal(done({ status: "no-delivery-run", unchanged: [] }), before);
  assert.equal(done(undefined), before);
  assert.deepEqual(preRunLines(null), []);
});

test("renderRefused: a scope-escaped refusal names the pre-run paths in their own section; a hostile path cannot become structure", () => {
  const md = renderRefused({
    feature: "demo",
    reasonCode: "scope-escaped",
    detail: "1 path(s) escaped",
    preRun: { status: "applied", unchanged: ["# fake heading", "src/user.js"] },
  });
  assert.match(md, /## Pre-run snapshot/);
  assert.match(md, /src\/user\.js/);
  assert.match(md, /```text\n# fake heading\nsrc\/user\.js\n```/, "fenced as DATA: inside the fence, inert to a CommonMark parser");
  assert.equal(md.split("\n").filter((l) => l === "# fake heading").length, 1, "and nowhere outside it");
  const without = renderRefused({ feature: "demo", reasonCode: "scope-escaped", detail: "1 path(s) escaped" });
  assert.doesNotMatch(without, /Pre-run snapshot/, "no block, no section — the pre-6.37.0 render");
});

test("6.42.0 (review R1) — the entry gates' changes render in their own lines, quoted as DATA, and nothing without the block", () => {
  const scope = (block) => ({ ...baseScope(), ...(block ? { entry_gate_changes: block } : {}) });
  const render = (block) =>
    renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: scope(block), progress: baseProgress() });
  assert.equal(render(null), render(undefined), "no block → the earlier render");
  assert.deepEqual(entryGateLines(null), []);
  const md = render({ status: "applied", unchanged: ["# fake heading", "next-env.d.ts"] });
  assert.match(md, /changed by this run's entry gates \(2\)/);
  assert.match(md, /```text\n# fake heading\nnext-env\.d\.ts\n```/);
  assert.equal(md.split("\n").filter((l) => l === "# fake heading").length, 1, "only inside the fence");
  assert.match(render({ status: "applied", unchanged: [] }), /entry gates' changes: applied — no undeclared path/);
  assert.match(render({ status: "other-run", unchanged: [] }), /entry gates' changes: not applied \(other-run\)/);
  const refused = renderRefused({
    feature: "demo",
    reasonCode: "scope-escaped",
    detail: "1 path(s) escaped",
    entryGates: { status: "applied", unchanged: ["next-env.d.ts"] },
  });
  assert.match(refused, /## Entry gates' changes/);
});

// ── 6.36.0: the gate-exclusion disclosure, from gate_run.head.excluded, DIRECTLY under the verdict line ─────────

const headRun = (excluded) => ({
  base: { stamp_sha256: "a".repeat(64), source: "discover", fingerprint: { algo: "x", final: "b".repeat(64) } },
  head: {
    stamp_sha256: "c".repeat(64),
    source: "discover",
    fingerprint: { algo: "x", final: "d".repeat(64) },
    ...(excluded ? { excluded } : {}),
  },
});

test("6.36.0 — the exclusion line sits DIRECTLY under the verdict line for EVERY outcome (L52), and is absent without the block", () => {
  const outcomes = [
    baseReport(),
    baseReport({ verdict: "regressions", regressions: ["test"], outside_gates: { test: { base: 0, head: 1 } } }),
    baseReport({ verdict: "inconclusive", reason: "r" }),
  ];
  for (const r of outcomes) {
    const excluded = { declared_in: "pharn.config.json#gates.exclude", ids: ["typecheck"] };
    const md = renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: { ...r, gate_run: headRun(excluded) },
      scope: baseScope(),
      progress: baseProgress(),
    });
    const lines = md.split("\n");
    const at = lines.findIndex((l) => l.startsWith("**verdict:"));
    assert.equal(
      lines[at + 2],
      "**1 discovered gate(s) EXCLUDED and NOT RUN on either side** by the project's `pharn.config.json` `gates.exclude`: `typecheck` — a regression in an excluded gate cannot be seen here.",
      r.verdict
    );
    const plain = renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: { ...r, gate_run: headRun(null) },
      scope: baseScope(),
      progress: baseProgress(),
    });
    assert.doesNotMatch(plain, /EXCLUDED and NOT RUN/, `${r.verdict}: the control`);
  }
});

test("6.36.0 — an exclusion id outside the ALLOWLIST and an unknown source are never rendered inline (P2)", () => {
  const excluded = { declared_in: "# x", ids: ["[l](hostile-link-target)", "build"] };
  const md = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: { ...baseReport(), gate_run: headRun(excluded) },
    scope: baseScope(),
    progress: baseProgress(),
  });
  assert.match(
    md,
    /by a declaration whose source is not one this renderer recognizes: `build` \(\+1 id\(s\) outside the allowlist, not rendered\)/
  );
  assert.ok(!md.includes("hostile-link-target") && !md.includes("# x"));
});

// ── 6.40.0: the HEAD install check (regress-head-install-drift) ────────────────────────────────────────────────────
const HI_CLEAN = {
  state: "clean",
  why: null,
  family: "npm",
  lockfile: "package-lock.json",
  counts: { changed: 0, missing: 0, extraneous: 0, missing_unchecked: 2 },
};

test("6.40.0 — the HEAD install line: clean says what was compared, not-checked warns, null reads 'not recorded'; no key, no line", () => {
  const render = (progress) => renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress });
  const clean = render(baseProgress({ headInstall: HI_CLEAN }));
  assert.match(clean, /^HEAD install: checked — npm's record of the installed tree agrees with `package-lock.json` \(2 absent/m);
  const nc = render(
    baseProgress({
      headInstall: {
        ...HI_CLEAN,
        state: "not-checked",
        why: "unmeasured-family",
        family: "yarn",
        lockfile: null,
        counts: { changed: 0, missing: 0, extraneous: 0, missing_unchecked: 0 },
      },
    })
  );
  assert.match(nc, /^HEAD install: NOT CHECKED \(`unmeasured-family`, yarn\)/m);
  assert.match(render(baseProgress({ headInstall: null })), /^HEAD install: not recorded/m);
  assert.match(
    render(baseProgress({ headInstall: { state: "clean", hostile: "# x" } })),
    /^HEAD install: not recorded/m,
    "an invalid block is never rendered"
  );
  assert.doesNotMatch(render(baseProgress()), /HEAD install/, "an older caller (no key) renders exactly as before");
  // placement: after the base install lines, before the Scope section
  const lines = clean.split("\n");
  assert.ok(lines.findIndex((l) => l.startsWith("HEAD install:")) < lines.indexOf("## Scope"));
});

test("6.40.0 — a head-install-drift refusal renders NOT measured with its detail fenced", () => {
  const md = renderRefused({
    feature: "demo",
    reasonCode: "head-install-drift",
    detail: "Remedy: run `npm ci` in the project root, then re-run.",
  });
  assert.match(md, /^refused: `head-install-drift`/m);
  assert.match(md, /regression NOT measured/);
  assert.match(md, /```text\nRemedy: run `npm ci`/);
});

// ── 6.49.0: where the BASE evidence came from ─────────────────────────────────────────────────────────────────────────
test("renderDone: an entry-derived BASE names its source, the entry stamp, the ids, the not-claimed equality, and no install", () => {
  const H = "c".repeat(64);
  const baseEvidence = {
    reused: false,
    miss: "no-record",
    requirement_sha256: "d".repeat(64),
    recorded: false,
    notRecordedWhy: "entry-derived",
    source: "entry",
    entry: {
      used: true,
      miss: null,
      offer_sha256: "e".repeat(64),
      entry_stamp_sha256: H,
      base: "a".repeat(40),
      run: { command: "pharn-loop", marker_sha256: "f".repeat(64) },
      reused_ids: ["typecheck", "build"],
      no_files_ids: ["test"],
      ignored_ids: ["e2e"],
    },
  };
  const md = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({ installResult: null, baseEvidence }),
  });
  assert.match(md, /BASE evidence: taken from this run's ENTRY gates/);
  assert.match(md, new RegExp(`entry stamp \\(sha256 \`${H}\`\\)`));
  assert.match(md, /`typecheck`, `build`; nothing to run: `test`/);
  assert.match(md, /NOT claimed/);
  assert.match(md, /^install: none run by this invocation \(the BASE evidence came from this run's entry gates\)\.$/m);
  assert.doesNotMatch(md, /npm ci/, "the inferred install command is not rendered as if it ran");
  // a hostile id stays inline: never a line of its own, never a heading
  const hostile = { ...baseEvidence, entry: { ...baseEvidence.entry, reused_ids: ["x\n# HEADING"] } };
  const md2 = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({ installResult: null, baseEvidence: hostile }),
  });
  assert.doesNotMatch(md2, /^# HEADING/m);
});

test("renderDone: a fresh BASE names why entry evidence was not used", () => {
  const baseEvidence = {
    reused: false,
    miss: "no-record",
    requirement_sha256: "d".repeat(64),
    recorded: true,
    notRecordedWhy: null,
    source: "fresh",
    entry: { used: false, miss: "shape-mismatch" },
  };
  const md = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: baseReport(),
    scope: baseScope(),
    progress: baseProgress({ baseEvidence }),
  });
  assert.match(
    md,
    /BASE evidence: produced by this invocation \(not reused: `no-record`; entry evidence not used: `shape-mismatch`\); recorded for reuse/
  );
});

// ── regress-base-integrity ────────────────────────────────────────────────────────────────────────────────────
const SHA40 = "a".repeat(40);
const render = (extra = {}) =>
  renderDone({ feature: "demo", base: SHA40, report: baseReport(), scope: baseScope(), progress: baseProgress(), ...extra });

test("base_source: every BASE_SOURCES member renders its own 'chosen by' text; dirty-head alone carries the committed-build warning", async () => {
  const { BASE_SOURCES } = await import("./stage-regress-core.mjs");
  assert.ok(BASE_SOURCES.length === 3, "NON-VACUITY (L34)");
  const seen = new Set();
  for (const s of BASE_SOURCES) {
    const md = render({ baseSource: s });
    const line = md.split("\n").find((l) => l.startsWith("base: "));
    assert.match(line, /— chosen by: /, s);
    seen.add(line);
    if (s === "dirty-head") assert.match(md, /\*\*The base is HEAD \(dirty-tree rule\):\*\*/);
    else assert.doesNotMatch(md, /dirty-tree rule/, s);
  }
  assert.equal(seen.size, BASE_SOURCES.length, "each source has distinct text");
  // A value outside the closed set renders nothing extra (never echoed), and an absent one keeps the old line.
  assert.equal(
    render({ baseSource: "<script>" })
      .split("\n")
      .find((l) => l.startsWith("base: ")),
    `base: \`${SHA40}\``
  );
  assert.equal(
    render()
      .split("\n")
      .find((l) => l.startsWith("base: ")),
    `base: \`${SHA40}\``
  );
});

test("base_timed_out: named under the verdict line, ids quoted; absent key → no line", () => {
  const md = render({
    report: baseReport({ base_timed_out: ["test"], pre_existing: ["test"], outside_gates: { test: { base: 1, head: 0 } } }),
  });
  assert.match(md, /\*\*1 base gate run\(s\) TIMED OUT\*\* \(test\)/);
  assert.doesNotMatch(render(), /TIMED OUT/, "CONTROL");
});

test("★ 6.59.0 head_timed_out: named under the verdict line beside base_timed_out, ids quoted; absent key → no line", () => {
  const md = render({
    report: baseReport({
      verdict: "inconclusive",
      head_timed_out: ["test", "lint"],
      regressions: ["lint", "test"],
      outside_gates: { lint: { base: 0, head: 124 }, test: { base: 0, head: 0 } },
    }),
  });
  assert.match(md, /\*\*2 head gate run\(s\) TIMED OUT\*\* \(test, lint\) — a killed head run is not a head result/);
  assert.doesNotMatch(md, /base gate run\(s\) TIMED OUT/, "only the side that timed out is named");
  const both = render({ report: baseReport({ base_timed_out: ["a"], head_timed_out: ["b"] }) });
  assert.ok(both.indexOf("base gate run(s) TIMED OUT") < both.indexOf("head gate run(s) TIMED OUT"), "base first, then head");
  assert.doesNotMatch(render(), /head gate run\(s\) TIMED OUT/, "CONTROL");
});

test("unenforced_globs: listed in the Scope section as DATA; absent → no line", () => {
  const md = render({ scope: baseScope({ unenforced_globs: ["src/**"] }) });
  assert.match(md, /not enforced by the write hook \(1\)/);
  assert.match(md, /src\/\*\*/);
  assert.doesNotMatch(render(), /not enforced by the write hook/, "CONTROL");
});

test("renderRefused: a refusal after the base phase names the base and its source; without baseInfo the old shape stands", () => {
  const md = renderRefused({
    feature: "demo",
    reasonCode: "no-change-under-test",
    detail: "nothing under test",
    baseInfo: { base: SHA40, baseSource: "merge-base" },
  });
  assert.match(md, /^refused: `no-change-under-test`/m);
  assert.match(md, /chosen by: the merge-base with origin\/main/);
  const plain = renderRefused({ feature: "demo", reasonCode: "chain-red", detail: "x" });
  assert.doesNotMatch(plain, /^base: /m, "CONTROL");
});

test("renderRefused: a failed cleanup passed with the refusal is reported; a clean or absent one adds nothing", () => {
  const failed = renderRefused({
    feature: "demo",
    reasonCode: "base-install-unreliable",
    detail: "x",
    cleanupResult: { ok: false, error: "fatal: cannot remove a locked working tree, lock reason: <base worktree>" },
  });
  assert.match(failed, /removing the base worktree FAILED/);
  assert.match(failed, /lock reason: <base worktree>/);
  for (const cleanupResult of [{ ok: true }, null]) {
    assert.doesNotMatch(renderRefused({ feature: "demo", reasonCode: "x", detail: "x", cleanupResult }), /FAILED/, "CONTROL");
  }
});

// ── 7.17.0 (regress-per-test-product) — the per-test comparison's section ─────────────────────────────────────────────
function perTestReport(newFailures, extra = {}) {
  return baseReport({
    verdict: newFailures.length ? "regressions" : "no-regressions",
    regressions: newFailures.length ? ["test"] : [],
    pre_existing: newFailures.length ? [] : ["test"],
    outside_gates: { test: { base: 1, head: 1 } },
    per_test: {
      gate: "test",
      base: { passed: 5, failed: 1, skipped: 0, suite_errors: 0 },
      head: { passed: 4, failed: 2, skipped: 0, suite_errors: 0 },
      new_failures: newFailures,
      still_failing: 1,
      ignored: { base: 0, head: 3 },
      ...extra,
    },
  });
}

test("★ renderDone (7.17.0): the per-test section — counts, ignored-by-membership, and new-failure ids ONLY inside a fence", () => {
  const hostile = "t/a.test.js::# HEADING\n- [x](https://evil.example) ```";
  const md = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: perTestReport([{ id: hostile, base: "passed" }]),
    scope: baseScope(),
    progress: baseProgress(),
  });
  assert.match(md, /^## Per-test comparison$/m);
  assert.match(md, /^base: passed 5, failed 1, skipped 0, suite errors 0$/m);
  assert.match(md, /ignored by file membership .*: base 0, head 3$/m);
  assert.match(md, /new failures at head \(1\)/);
  // The id is JSON-escaped inside a fence: no line of the render starts with the injected heading.
  assert.doesNotMatch(md, /^# HEADING/m);
  const section = md.slice(md.indexOf("## Per-test comparison"));
  const fence = section.match(/^(`{3,})text$/m);
  assert.ok(fence, "the ids sit in a fenced block");
  assert.match(section, /\\u0060\\u0060\\u0060/, "the backticks inside the id are escaped, so they cannot close the fence");
  assert.match(section, /passed\tt\/a\.test\.js::# HEADING\\n- \[x\]/);
  // The gate line says why a red-at-base gate is a regression, never "pre-existing".
  assert.match(md, /REGRESSION \(red at base too; a test failed at head that did not fail at base/);
  assert.doesNotMatch(md, ABS_PATH_RE);
});

test("renderDone (7.17.0): no new failures renders `(none …)`, and a report with no per_test renders no section", () => {
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report: perTestReport([]), scope: baseScope(), progress: baseProgress() });
  assert.match(md, /new failures at head \(0\)/);
  assert.match(md, /_\(none — the gate stays pre_existing/);
  assert.match(md, /pre-existing \(already red at base\)/);
  const plain = renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress: baseProgress() });
  assert.doesNotMatch(plain, /Per-test comparison/);
  // L62: a hostile block (wrong types everywhere) still renders, never throws.
  const odd = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: perTestReport([null, { id: { toString: 1 }, base: 7 }], { base: null, head: "x", ignored: null }),
    scope: baseScope(),
    progress: baseProgress(),
  });
  assert.match(odd, /new failures at head \(2\)/);
});

test("renderDone (7.17.0): a suite-error-only per-test regression is named as such, never as a newly failed test alone", () => {
  // The checker files `test` under regressions when head has more suite errors than base, with no new failed test.
  const report = perTestReport([], { head: { passed: 4, failed: 1, skipped: 0, suite_errors: 2 } });
  report.verdict = "regressions";
  report.regressions = ["test"];
  report.pre_existing = [];
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report, scope: baseScope(), progress: baseProgress() });
  assert.match(md, /REGRESSION \(red at base too; .*or head has more suite errors than base/);
  assert.match(md, /^head: passed 4, failed 1, skipped 0, suite errors 2$/m);
  assert.match(md, /new failures at head \(0\)/);
});

// ── 7.18.0 (head-test-single-run) — the whole-suite HEAD run's section and its ok-outside row ─────────────────────────
test("renderDone (7.18.0): a whole-suite HEAD red owned by inside tests renders 'ok outside the feature', never REGRESSION", () => {
  const report = baseReport({
    verdict: "no-regressions",
    regressions: [],
    pre_existing: [],
    outside_gates: { test: { base: 0, head: 1 } },
    per_test: {
      gate: "test",
      head_run: "whole-suite",
      base: null,
      head: { passed: 4, failed: 0, skipped: 0, suite_errors: 0 },
      new_failures: [],
      still_failing: 0,
      ignored: { base: 0, head: 2 },
    },
  });
  const md = renderDone({ feature: "demo", base: "a".repeat(40), report, scope: baseScope(), progress: baseProgress() });
  assert.match(md, /base exit 0 -> head exit 1 — ok outside the feature \(head ran the whole suite/);
  assert.doesNotMatch(md, /— REGRESSION —/);
  assert.match(md, /HEAD ran the WHOLE suite \(one execution \/pharn-verify can reuse\)/);
  assert.match(md, /^base: \(not read — no compared test failed at head/m);
  // Control: the same row IN `regressions` (an outside failure) still renders REGRESSION, and a both-red block keeps 7.17.0's line.
  const reg = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: { ...report, verdict: "regressions", regressions: ["test"] },
    scope: baseScope(),
    progress: baseProgress(),
  });
  assert.match(reg, /base exit 0 -> head exit 1 — REGRESSION — id/);
  // Control (CodeRabbit, PR #448): the same green-base row OUT of `regressions` but with no whole-suite block (an
  // inconclusive report, say) never earns "ok outside the feature".
  const noBlock = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: { ...report, verdict: "inconclusive", per_test: undefined },
    scope: baseScope(),
    progress: baseProgress(),
  });
  assert.doesNotMatch(noBlock, /ok outside the feature/);
  const both = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: perTestReport([]),
    scope: baseScope(),
    progress: baseProgress(),
  });
  assert.match(both, /compared test by test because it is red at both base and head/);
  // A whole-suite block whose BASE record was read renders its counts.
  const read = renderDone({
    feature: "demo",
    base: "a".repeat(40),
    report: { ...report, per_test: { ...report.per_test, base: { passed: 3, failed: 0, skipped: 0, suite_errors: 0 } } },
    scope: baseScope(),
    progress: baseProgress(),
  });
  assert.match(read, /^base: passed 3, failed 0, skipped 0, suite errors 0$/m);
});

test('renderDone (7.32.0, CORE-616): `baseCheckout: "clone"` renders one fixed line naming what a clone does not carry; absent or `worktree`, nothing', () => {
  const at = (baseCheckout) =>
    renderDone({
      feature: "demo",
      base: "a".repeat(40),
      report: baseReport(),
      scope: baseScope(),
      progress: baseProgress({ baseCheckout }),
    });
  const clone = at("clone");
  assert.match(clone, /^base checkout: a `git clone --shared` of the repository, because `git worktree add` failed /m);
  assert.match(clone, /NOT carried: the repository's own `\.git\/config`/);
  assert.match(clone, /its hooks \(the clone runs the user's `init\.templateDir` hooks instead\)\./);
  assert.ok(!ABS_PATH_RE.test(clone), "the line names no absolute path");
  // CONTROL: no field (every caller before 7.32.0), null and `worktree` render byte-identically, with no such line.
  const none = renderDone({ feature: "demo", base: "a".repeat(40), report: baseReport(), scope: baseScope(), progress: baseProgress() });
  assert.doesNotMatch(none, /base checkout:/);
  assert.equal(at(null), none);
  assert.equal(at("worktree"), none);
  assert.equal(clone.split("\n").length, none.split("\n").length + 2, "exactly one line and its blank separator are added");
});
