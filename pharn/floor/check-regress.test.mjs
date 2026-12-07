// pharn/floor/check-regress.test.mjs — hermetic tests for the deterministic regression core.
//
// NO `claude -p`, NO git, NO network. `scope` is pure set math over CLI args; `verdict` reads two small
// results maps we compose in an os.tmpdir() scratch dir. We assert the public surface (exit code +
// stdout JSON) by subprocess, mirroring check-variance.test.mjs / check-structural.test.mjs.
//
// The ★ tests are load-bearing — they are the whole reason /regress is floor, not judgment:
//   • a changed path outside the declared writes IS a blocking fix#7 escape (scope);
//   • a GREEN→RED flip outside the feature IS a regression (verdict);
//   • a gate already RED at baseline is EXCLUDED, never blamed on the feature (verdict);
//   • a gate that ran on only one side is INCONCLUSIVE, never a silent pass (verdict, fail-closed P5).

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { mkdtempSync, writeFileSync, rmSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const CR = join(here, "check-regress.mjs");

function run(args) {
  return spawnSync(process.execPath, [CR, ...args], { encoding: "utf8" });
}
function json(r) {
  return JSON.parse(r.stdout);
}

// ----------------------------------------------------------------------------- scope (partition) ---

test("scope: clean partition — inside ⊆ declared, outside derived, exit 0", () => {
  const r = run([
    "scope",
    "--changed",
    "floor/check-regress.mjs, floor/check-regress.test.mjs",
    "--declared",
    "floor/check-regress.mjs, floor/check-regress.test.mjs, .claude/commands/regress.md",
    "--tests",
    "floor/check-regress.test.mjs, floor/validate.test.mjs",
    "--eval-pairs",
    "a/expected.json::b/findings.json",
  ]);
  assert.equal(r.status, 0);
  const o = json(r);
  assert.deepEqual(o.escaped, []);
  // the inside test file is excluded from the outside suite; the other remains
  assert.deepEqual(o.outside_tests, ["floor/validate.test.mjs"]);
  // both files of the pair are outside the feature → it is an outside gate
  assert.deepEqual(o.outside_eval_pairs, [{ expected: "a/expected.json", actual: "b/findings.json" }]);
});

test("scope: an eval pair touching an INSIDE file is NOT an outside gate", () => {
  const r = run([
    "scope",
    "--changed",
    "a/expected.json",
    "--declared",
    "a/expected.json",
    "--eval-pairs",
    "a/expected.json::b/findings.json",
  ]);
  assert.equal(r.status, 0);
  assert.deepEqual(json(r).outside_eval_pairs, []); // expected is inside → pair excluded
});

test("★ scope: a changed path outside declared writes → exit 1 + blocking P0 fix#7 finding", () => {
  const r = run(["scope", "--changed", "floor/evil.mjs, floor/check-regress.mjs", "--declared", "floor/check-regress.mjs"]);
  assert.equal(r.status, 1);
  const o = json(r);
  assert.deepEqual(o.escaped, ["floor/evil.mjs"]); // the declared file is NOT flagged
  assert.equal(o.findings.length, 1);
  assert.equal(o.findings[0].type, "FINDING");
  assert.equal(o.findings[0].rule_id, "P0");
  assert.equal(o.findings[0].severity, "blocking");
  assert.equal(o.findings[0].file, "floor/evil.mjs");
});

test("scope: a glob in declared (pharn/features/regress/**) covers nested changed files", () => {
  const r = run(["scope", "--changed", "pharn/features/regress/REGRESSION.md", "--declared", "pharn/features/regress/**"]);
  assert.equal(r.status, 0);
  assert.deepEqual(json(r).escaped, []);
});

// --- escape-exempt: the L17 floor check (the pipeline's own artifacts + the trusted docs) ------------
//
// The first case IS the live defect, as a regression test: with `base = HEAD` on a working-tree dogfood,
// the feature's own PLAN.md / GRILL.md land in `git diff` and were reported as a BLOCKING P0 fix#7
// "the build escaped its scope" — provably false, since each is written by its OWN stage under that
// stage's own Step-0 scope. Measured 11 times before this fix, hand-excluded every time.

test("★ escape-exempt: the feature's OWN pipeline artifacts are not escapes (the L17 defect, fixed)", () => {
  const r = run([
    "scope",
    "--changed",
    ".dev/features/my-feat/PLAN.md, .dev/features/my-feat/GRILL.md, pharn/floor/check-spec.mjs",
    "--declared",
    "pharn/floor/check-spec.mjs",
    "--feature",
    "my-feat",
  ]);
  assert.equal(r.status, 0);
  const j = json(r);
  assert.deepEqual(j.escaped, []);
  // Reported, never silently dropped — the operator can still see what was suppressed.
  assert.deepEqual(j.escape_exempt.sort(), [".dev/features/my-feat/GRILL.md", ".dev/features/my-feat/PLAN.md"]);
});

test("escape-exempt: the PRODUCT pharn/features/<name>/ root is exempt too, not only .dev/", () => {
  const r = run(["scope", "--changed", "pharn/features/my-feat/VERIFY.md", "--declared", "src/a.ts", "--feature", "my-feat"]);
  assert.equal(r.status, 0);
  assert.deepEqual(json(r).escape_exempt, ["pharn/features/my-feat/VERIFY.md"]);
});

test("escape-exempt is NARROW: a stray file in the feature dir is STILL an escape (exact names, not a glob)", () => {
  const r = run(["scope", "--changed", ".dev/features/my-feat/notes.md", "--declared", "src/a.ts", "--feature", "my-feat"]);
  assert.equal(r.status, 1);
  assert.deepEqual(json(r).escaped, [".dev/features/my-feat/notes.md"]);
  assert.deepEqual(json(r).escape_exempt, []);
});

test("escape-exempt is PER-FEATURE: another feature's PLAN.md is STILL an escape", () => {
  const r = run(["scope", "--changed", ".dev/features/other/PLAN.md", "--declared", "src/a.ts", "--feature", "my-feat"]);
  assert.equal(r.status, 1);
  assert.deepEqual(json(r).escaped, [".dev/features/other/PLAN.md"]);
});

test("escape-exempt is FAIL-CLOSED: with no --feature, an artifact is NOT exempt", () => {
  const r = run(["scope", "--changed", ".dev/features/my-feat/PLAN.md", "--declared", "src/a.ts"]);
  assert.equal(r.status, 1);
  assert.deepEqual(json(r).escaped, [".dev/features/my-feat/PLAN.md"]);
});

test("escape-exempt: an EMPTY-segment path is not exempt — the `!feature` guard is load-bearing, not decorative", () => {
  // Without the early `if (!feature) return false`, an absent --feature would build the prefix
  // `.dev/features//` and this crafted path (an untrusted --changed operand; git never emits it) would
  // be silently exempted. This is the one input where the guard changes the answer, so it is the one
  // that pins it.
  const r = run(["scope", "--changed", ".dev/features//PLAN.md", "--declared", "src/a.ts"]);
  assert.equal(r.status, 1);
  assert.deepEqual(json(r).escape_exempt, []);
  // An explicitly EMPTY --feature is refused outright by the shape gate — stronger than merely inert.
  const empty = run(["scope", "--changed", "pharn/features//PLAN.md", "--declared", "src/a.ts", "--feature", ""]);
  assert.equal(empty.status, 2);
  assert.match(empty.stdout, /inconclusive/);
});

test("escape-exempt: a crafted --feature is REJECTED fail-closed (exit 2), not merely ineffective", () => {
  // The first cut only asserted "does not exempt ANOTHER feature", which a crafted value satisfies while
  // still exempting something else: `--feature ..` builds the prefix `.dev/features/../` and DID exempt
  // `.dev/features/../PLAN.md` (i.e. `.dev/PLAN.md`), outside every feature dir. Refuse the value instead.
  for (const feature of ["*", "**", "..", "../..", "my-feat/../other", "a/b", "/abs", "with space"]) {
    const r = run(["scope", "--changed", ".dev/features/other/PLAN.md", "--declared", "src/a.ts", "--feature", feature]);
    assert.equal(r.status, 2, `--feature ${JSON.stringify(feature)} must be refused`);
    assert.match(r.stdout, /inconclusive/);
  }
  // The exact traversal that used to slip through:
  const r = run(["scope", "--changed", ".dev/features/../PLAN.md", "--declared", "src/a.ts", "--feature", ".."]);
  assert.equal(r.status, 2);
});

// --- D1 (BLOCKING): the enum was written from the DEV loop's artifacts and omitted the PRODUCT ones, so
// /pharn-regress RED'd on every product run. BUILD.md is the sharp case: /pharn-build writes it under a
// SEPARATE re-scope, and `--declared` is the plan's `## Files`, so it is STRUCTURALLY never declared.

test("★ escape-exempt covers the PRODUCT artifacts too — BUILD.md / SPEC.md / findings.json", () => {
  const r = run([
    "scope",
    "--changed",
    "pharn/features/my-feat/SPEC.md,pharn/features/my-feat/BUILD.md,pharn/features/my-feat/findings.json,src/impl.ts",
    "--declared",
    "src/impl.ts",
    "--feature",
    "my-feat",
  ]);
  assert.equal(r.status, 0, r.stdout);
  assert.deepEqual(json(r).escaped, []);
  assert.equal(json(r).escape_exempt.length, 3);
});

test("escape-exempt covers a lens's NESTED findings.json, and only that shape", () => {
  const ok = run(["scope", "--changed", "pharn/features/f/lenses/security/findings.json", "--declared", "src/a.ts", "--feature", "f"]);
  assert.equal(ok.status, 0);
  assert.deepEqual(ok.escape_exempt ?? json(ok).escape_exempt, ["pharn/features/f/lenses/security/findings.json"]);
  // deeper nesting, and any other filename under lenses/, are STILL escapes
  for (const p of ["pharn/features/f/lenses/a/b/findings.json", "pharn/features/f/lenses/security/notes.md"]) {
    const bad = run(["scope", "--changed", p, "--declared", "src/a.ts", "--feature", "f"]);
    assert.equal(bad.status, 1, `${p} must still be an escape`);
  }
});

test("★ recurrence guard: the enum covers EVERY pharn/features/<name>/ artifact the commands declare", () => {
  // The defect this pins is not "a name is missing" but "the list was written from memory". Derive the
  // truth from the commands themselves; a newly-added artifact now fails HERE instead of REDding a
  // user's pipeline. Files (not directories) only — `lenses` is a dir, covered by its own nested shape.
  const cmdDir = join(here, "..", "..", ".claude", "commands");
  const declared = new Set();
  for (const f of readdirSync(cmdDir).filter((n) => n.endsWith(".md"))) {
    const text = readFileSync(join(cmdDir, f), "utf8");
    for (const m of text.matchAll(/features\/<name>\/([A-Za-z0-9._-]+)/g)) {
      if (m[1].includes(".")) declared.add(m[1]); // has an extension => a file, not a directory
    }
  }
  assert.ok(declared.size >= 10, `expected to discover the artifact set, found ${declared.size}`);
  const missing = [...declared].filter((name) => {
    const r = run(["scope", "--changed", `pharn/features/probe/${name}`, "--declared", "src/a.ts", "--feature", "probe"]);
    return r.status !== 0;
  });
  assert.deepEqual(missing, [], `PIPELINE_ARTIFACTS is missing artifact(s) the commands declare: ${missing}`);
});

test("★ ENUMERATION (L23/L29): every machine-written JSON pipeline artifact is in .prettierignore — a new one fails until classified", () => {
  // THE RECORDED FAILURE (6.20.5): AC-TESTS.lock.json is JSON.stringify(…, null, 2) output that `prettier --check`
  // rejects, and it was the one machine-written pipeline artifact .prettierignore did not list — a test-first dogfood
  // run here failed its own `format:check`. The rule is quantified over a SET, so the set is materialized: every
  // `.json` member of PIPELINE_ARTIFACTS, parsed from source, must be CLASSIFIED below (closure), and every
  // machine-written one must be ignored. A new JSON artifact fails here until someone decides which it is.
  const src = readFileSync(join(here, "check-regress.mjs"), "utf8");
  const block = src.match(/const PIPELINE_ARTIFACTS = \[([\s\S]*?)\n\];/);
  assert.ok(block, "PIPELINE_ARTIFACTS must be parseable from check-regress.mjs");
  const json = [...block[1].matchAll(/"([^"]+\.json)"/g)].map((m) => m[1]).sort();
  // name → the floor module that writes it (the command's verbatim copy of that module's stdout, for the two reports)
  const MACHINE_WRITTEN = {
    "AC-TESTS.lock.json": "ac-tests-lock.mjs",
    "assignments.json": "render-review-assignments.mjs",
    "cost.json": "render-cost-ledger.mjs",
    "findings.json": "merge-findings.mjs",
    "merge-report.json": "merge-findings.mjs",
    "regression-report.json": "check-regress.mjs",
    "spec-contract.json": "spec-contract.mjs",
    "verify-report.json": "check-verify.mjs",
  };
  // name → why it is not machine-written (so the ignore rule does not apply)
  const MODEL_WRITTEN = {
    "ship-record.json": "/pharn-ship writes it with the Write tool; only record_hash is computed",
    "grill-findings.json": "/pharn-grill writes it with the Write tool; grill-findings.mjs only renders and checks it (7.6.0)",
    "grill-triage.json": "/pharn-triage writes it with the Write tool; grill-triage.mjs only prints a skeleton and checks it (7.7.0)",
    // The round archives (7.8.0): grill-round.mjs renames the model-written files byte for byte, so they stay model-written.
    "grill-findings.r1.json": "grill-round.mjs renames /pharn-grill's grill-findings.json unchanged (7.8.0)",
    "grill-triage.r1.json": "grill-round.mjs renames /pharn-triage's grill-triage.json unchanged (7.8.0)",
    "grill-findings.r2.json": "grill-round.mjs renames /pharn-grill's grill-findings.json unchanged (7.8.0)",
    "grill-triage.r2.json": "grill-round.mjs renames /pharn-triage's grill-triage.json unchanged (7.8.0)",
    "SUPERVISOR.json": "/pharn-supervise writes it on an escalation (7.9.0)",
    // The amend archive (7.10.0): spec-amend.mjs begin renames the model-written files byte for byte.
    "grill-findings.a1.json": "spec-amend.mjs begin renames grill-findings.json unchanged (7.10.0)",
    "grill-triage.a1.json": "spec-amend.mjs begin renames grill-triage.json unchanged (7.10.0)",
    "grill-findings.r1.a1.json": "spec-amend.mjs begin renames a round archive unchanged (7.10.0)",
    "grill-triage.r1.a1.json": "spec-amend.mjs begin renames a round archive unchanged (7.10.0)",
    "grill-findings.r2.a1.json": "spec-amend.mjs begin renames a round archive unchanged (7.10.0)",
    "grill-triage.r2.a1.json": "spec-amend.mjs begin renames a round archive unchanged (7.10.0)",
    "SUPERVISOR.a1.json": "spec-amend.mjs begin renames /pharn-supervise's SUPERVISOR.json unchanged (7.10.0)",
  };
  assert.deepEqual(
    json,
    [...Object.keys(MACHINE_WRITTEN), ...Object.keys(MODEL_WRITTEN)].sort(),
    "every .json pipeline artifact is classified, and nothing else is"
  );
  assert.ok(json.length >= 7, `non-vacuity: found ${json.length} JSON artifacts`);
  const ignored = new Set(readFileSync(join(here, "..", "..", ".prettierignore"), "utf8").split(/\r?\n/));
  for (const [name, writer] of Object.entries(MACHINE_WRITTEN)) {
    assert.match(readFileSync(join(here, writer), "utf8"), /JSON\.stringify\(/, `${writer} must be the machine writer it is classified as`);
    assert.ok(ignored.has(`pharn/features/*/${name}`), `.prettierignore must list pharn/features/*/${name} (written by ${writer})`);
  }
});

// --- D3: a space is a legal filename character and `git diff --name-only` does not quote it. Splitting
// --changed on whitespace turned ONE real path into TWO tokens which the exempt sets then absorbed.

test("★ a space-containing path is ONE path, not two exempt tokens (escape laundering)", () => {
  // Before the fix this exited 0 with escape_exempt naming two trusted docs that were never touched.
  const r = run(["scope", "--changed", "pharn/THREAT-MODEL.md pharn/LIMITS.md", "--declared", "src/a.ts"]);
  assert.equal(r.status, 1, r.stdout);
  assert.deepEqual(json(r).escaped, ["pharn/THREAT-MODEL.md pharn/LIMITS.md"]);
  assert.deepEqual(json(r).escape_exempt, []);
});

test("a space-containing path cannot be laundered through the feature exemption either", () => {
  const r = run(["scope", "--changed", "src/a.ts pharn/features/f/PLAN.md", "--declared", "src/a.ts", "--feature", "f"]);
  assert.equal(r.status, 1);
  assert.deepEqual(json(r).escaped, ["src/a.ts pharn/features/f/PLAN.md"]);
});

test("comma lists still tolerate spaces AROUND the separator (normPath trims)", () => {
  const r = run(["scope", "--changed", "src/a.ts, src/b.ts", "--declared", "src/a.ts, src/b.ts"]);
  assert.equal(r.status, 0);
  assert.deepEqual(json(r).inside, ["src/a.ts", "src/b.ts"]);
});

test("escape-exempt: a hook-protected trusted doc is exempt, and needs no --feature", () => {
  const r = run(["scope", "--changed", "pharn/ARCHITECTURE.md, pharn/THREAT-MODEL.md", "--declared", "src/a.ts"]);
  assert.equal(r.status, 0);
  assert.deepEqual(json(r).escape_exempt.sort(), ["pharn/ARCHITECTURE.md", "pharn/THREAT-MODEL.md"]);
});

test("escape-exempt: a NON-protected doc at the root is still an escape (the enum is the four, exactly)", () => {
  const r = run(["scope", "--changed", "README.md, CHANGELOG.md", "--declared", "src/a.ts"]);
  assert.equal(r.status, 1);
  assert.deepEqual(json(r).escaped.sort(), ["CHANGELOG.md", "README.md"]);
});

test("escape-exempt does NOT suppress a genuine escape alongside exempt paths", () => {
  const r = run([
    "scope",
    "--changed",
    ".dev/features/my-feat/PLAN.md, pharn/floor/evil.mjs",
    "--declared",
    "src/a.ts",
    "--feature",
    "my-feat",
  ]);
  assert.equal(r.status, 1);
  assert.deepEqual(json(r).escaped, ["pharn/floor/evil.mjs"]);
  assert.deepEqual(json(r).escape_exempt, [".dev/features/my-feat/PLAN.md"]);
  assert.equal(json(r).findings.length, 1);
  assert.equal(json(r).findings[0].rule_id, "P0");
  assert.equal(json(r).findings[0].severity, "blocking");
});

test("escape_exempt is emitted on the CLEAN path too (always present, so absence is never ambiguous)", () => {
  const r = run(["scope", "--changed", "src/a.ts", "--declared", "src/a.ts"]);
  assert.equal(r.status, 0);
  assert.deepEqual(json(r).escape_exempt, []);
});

test("scope: a glob in --tests → inconclusive exit 2 (expand it first, fail-closed)", () => {
  const r = run(["scope", "--changed", "floor/check-regress.mjs", "--declared", "floor/check-regress.mjs", "--tests", "floor/*.test.mjs"]);
  assert.equal(r.status, 2);
  assert.match(r.stdout, /inconclusive/);
});

test("scope: a malformed --eval-pairs token (no '::') → inconclusive exit 2 (fail-closed)", () => {
  const r = run([
    "scope",
    "--changed",
    "floor/check-regress.mjs",
    "--declared",
    "floor/check-regress.mjs",
    "--eval-pairs",
    "a/expected.json::b/findings.json, oops-no-separator",
  ]);
  assert.equal(r.status, 2);
  assert.match(r.stdout, /inconclusive/);
});

test("scope: missing required args → inconclusive exit 2", () => {
  const r = run(["scope", "--changed", "a"]); // no --declared
  assert.equal(r.status, 2);
  assert.match(r.stdout, /inconclusive/);
});

// ------------------------------------------------------------------------------- verdict (compare) ---

function withResults(base, head, fn) {
  const root = mkdtempSync(join(tmpdir(), "pharn-regress-"));
  try {
    const b = join(root, "base.json");
    const h = join(root, "head.json");
    writeFileSync(b, JSON.stringify(base));
    writeFileSync(h, JSON.stringify(head));
    return fn(b, h, root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("verdict: no flips → no-regressions, exit 0", () => {
  withResults({ tests: 0, validate: 0 }, { tests: 0, validate: 0 }, (b, h) => {
    const r = run(["verdict", b, h]);
    assert.equal(r.status, 0);
    assert.equal(json(r).verdict, "no-regressions");
  });
});

test("★ verdict: a 0→1 flip outside the feature → regression, exit 1, gate-id named", () => {
  withResults({ tests: 0, validate: 0 }, { tests: 1, validate: 0 }, (b, h) => {
    const r = run(["verdict", b, h, "--base", "abc123", "--inside", "floor/check-regress.mjs"]);
    assert.equal(r.status, 1);
    const o = json(r);
    assert.equal(o.verdict, "regressions");
    assert.deepEqual(o.regressions, ["tests"]);
    assert.deepEqual(o.pre_existing, []);
    assert.equal(o.base, "abc123"); // provenance echoed into the report verbatim
    assert.deepEqual(o.inside, ["floor/check-regress.mjs"]);
    assert.deepEqual(o.outside_gates.tests, { base: 0, head: 1 });
  });
});

test("★ verdict: a gate already RED at baseline stays red → EXCLUDED (pre-existing), exit 0", () => {
  withResults({ tests: 1, validate: 0 }, { tests: 1, validate: 0 }, (b, h) => {
    const r = run(["verdict", b, h]);
    assert.equal(r.status, 0); // base != 0 → pre-existing, never blamed on the feature
    const o = json(r);
    assert.deepEqual(o.regressions, []);
    assert.deepEqual(o.pre_existing, ["tests"]);
    assert.equal(o.verdict, "no-regressions");
  });
});

test("verdict: a gate red at base but GREEN at head is a fix, not a regression → exit 0", () => {
  withResults({ tests: 1 }, { tests: 0 }, (b, h) => {
    const r = run(["verdict", b, h]);
    assert.equal(r.status, 0);
    assert.deepEqual(json(r).pre_existing, ["tests"]);
    assert.deepEqual(json(r).regressions, []);
  });
});

test("verdict: missing a results file → inconclusive exit 2", () => {
  withResults({ tests: 0 }, { tests: 0 }, (b, _h, root) => {
    const r = run(["verdict", b, join(root, "nope.json")]);
    assert.equal(r.status, 2);
    assert.match(r.stdout, /inconclusive/);
  });
});

test("verdict: a non-integer exit code → inconclusive exit 2 (fail-closed)", () => {
  withResults({ tests: "0" }, { tests: 0 }, (b, h) => {
    const r = run(["verdict", b, h]);
    assert.equal(r.status, 2);
    assert.match(r.stdout, /inconclusive/);
  });
});

test("verdict: an empty results map → inconclusive exit 2", () => {
  withResults({}, {}, (b, h) => {
    const r = run(["verdict", b, h]);
    assert.equal(r.status, 2);
  });
});

test("★ verdict: gate-set mismatch (a gate ran on one side only) → inconclusive exit 2, never a silent pass", () => {
  withResults({ tests: 0, validate: 0 }, { tests: 0 }, (b, h) => {
    const r = run(["verdict", b, h]);
    assert.equal(r.status, 2);
    assert.match(r.stdout, /gate set mismatch/);
  });
});
// ── ✧ L2: gate-set membership must be an OWN-property test (lessons-learned L15) ──────────────────

function withMaps(baseObj, headObj, fn) {
  const dir = mkdtempSync(join(tmpdir(), "pharn-regress-proto-"));
  try {
    const b = join(dir, "base.json");
    const h = join(dir, "head.json");
    writeFileSync(b, JSON.stringify(baseObj));
    writeFileSync(h, JSON.stringify(headObj));
    return fn(b, h);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("✧ L2: a HEAD gate id colliding with an Object.prototype member is not silently treated as shared", () => {
  // `"toString" in {test:0}` is TRUE via the prototype chain, so with `in` the extra gate dropped out of
  // onlyHead, the mismatch check passed, and the verdict came back no-regressions at exit 0 — where a
  // gate-set mismatch is contractually INCONCLUSIVE (exit 2).
  const r = withMaps({ test: 0 }, { toString: 1, test: 0 }, (b, h) => run(["verdict", b, h, "--base", "HEAD", "--inside", "x"]));
  assert.notEqual(r.status, 0, "must not report no-regressions");
  assert.equal(r.status, 2, "a gate-set mismatch is inconclusive, exit 2");
});

test("✧ L2: the same holds for a prototype-named gate present only in BASE", () => {
  const r = withMaps({ valueOf: 0, test: 0 }, { test: 0 }, (b, h) => run(["verdict", b, h, "--base", "HEAD", "--inside", "x"]));
  assert.equal(r.status, 2, "a base-only prototype-named gate is still a gate-set mismatch");
});

test("✧ L2: identical gate sets still compare equal (the fix did not over-tighten)", () => {
  const r = withMaps({ test: 0, validate: 0 }, { test: 0, validate: 0 }, (b, h) =>
    run(["verdict", b, h, "--base", "HEAD", "--inside", "x"])
  );
  assert.equal(r.status, 0, "matching gate sets must still pass");
});

// ===================================================================================================
// The OPT-IN stamp surface on `verdict` (gate-run-stamp increment).
//
// PROVENANCE, not semantics: the same two maps, read out of stamps instead of hand-written results.json
// files, must produce the IDENTICAL verdict. The two checks that exist only on this path — the base
// stamp's recorded `head` vs `--base`, and side-spec agreement — are each paired with a control. The L43
// bound is proven by CONSTRUCTING a self-consistent fabricated pair and showing it passes.
// ===================================================================================================

const A64 = "a".repeat(64);
const B64 = "b".repeat(64);
const SHA = "0".repeat(40);

function mkRegressStamp(gates, side, over = {}) {
  const ids = Object.keys(gates);
  const runs = ids.map((id, i) => ({
    seq: i,
    id,
    exit: gates[id],
    ran: true,
    timed_out: false,
    mutated: false,
    reason: null,
    fp_before: A64,
    fp_after: i === ids.length - 1 ? B64 : A64,
    stdout_sha256: A64,
    stderr_sha256: A64,
  }));
  return {
    schema: "gate-run-record/1",
    stage: "regress",
    side,
    feature: "demo",
    head: side === "base" ? SHA : "1".repeat(40),
    source: "discover",
    source_raw: null,
    style_skipped: false,
    finalized: true,
    fingerprint: { algo: "worktree-fingerprint/2+sha256", init: A64, final: B64 },
    required: ids,
    runs,
    aux: {},
    ...over,
  };
}

function withPair(baseStamp, headStamp, fn) {
  const dir = mkdtempSync(join(tmpdir(), "cr-stamp-"));
  const bp = join(dir, "base.json");
  const hp = join(dir, "head.json");
  writeFileSync(bp, JSON.stringify(baseStamp, null, 2));
  writeFileSync(hp, JSON.stringify(headStamp, null, 2));
  try {
    return fn(bp, hp, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("★ EQUIVALENCE — stamps yield the IDENTICAL verdict to the flag-less run, over EVERY fixture pair", () => {
  const pairs = [
    [{ test: 0 }, { test: 0 }], // clean
    [{ test: 0 }, { test: 1 }], // a regression
    [{ test: 1 }, { test: 1 }], // pre-existing, excluded
    [
      { test: 0, lint: 0 },
      { test: 0, lint: 2 },
    ], // one flip among several
    [
      { test: 1, lint: 0 },
      { test: 1, lint: 1 },
    ], // pre-existing AND a regression
  ];
  assert.ok(pairs.length > 0, "the fixture set is empty — this rule would be vacuous");
  for (const [b, h] of pairs) {
    const dir = mkdtempSync(join(tmpdir(), "cr-eq-"));
    try {
      const bp = join(dir, "b.json");
      const hp = join(dir, "h.json");
      writeFileSync(bp, JSON.stringify(b));
      writeFileSync(hp, JSON.stringify(h));
      const flagless = run(["verdict", bp, hp, "--base", SHA]);
      const viaStamp = withPair(mkRegressStamp(b, "base"), mkRegressStamp(h, "head"), (x, y) =>
        run(["verdict", "--base-stamp", x, "--head-stamp", y, "--base", SHA])
      );
      assert.equal(viaStamp.status, flagless.status, `exit differed for ${JSON.stringify([b, h])}`);
      const a = JSON.parse(flagless.stdout);
      const c = JSON.parse(viaStamp.stdout);
      delete c.gate_run;
      assert.deepEqual(c, a, `verdict differed for ${JSON.stringify([b, h])}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

test("★ the stamp path adds a PER-SIDE `gate_run` block and nothing else", () => {
  withPair(mkRegressStamp({ test: 0 }, "base"), mkRegressStamp({ test: 0 }, "head"), (b, h) => {
    const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    assert.equal(r.status, 0);
    const j = JSON.parse(r.stdout);
    assert.deepEqual(Object.keys(j.gate_run).sort(), ["base", "head"]);
    assert.match(j.gate_run.base.stamp_sha256, /^[0-9a-f]{64}$/);
    assert.match(j.gate_run.head.stamp_sha256, /^[0-9a-f]{64}$/);
  });
});

test("★ the BASE stamp's recorded head must equal --base (the check only a stamp can support)", () => {
  withPair(mkRegressStamp({ test: 0 }, "base", { head: "9".repeat(40) }), mkRegressStamp({ test: 0 }, "head"), (b, h) => {
    const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    assert.equal(r.status, 2);
    assert.equal(JSON.parse(r.stdout).reason_code, "base-head-mismatch");
  });
  // Control: the matching head is accepted, so the refusal is about the mismatch and nothing else.
  withPair(mkRegressStamp({ test: 0 }, "base"), mkRegressStamp({ test: 0 }, "head"), (b, h) => {
    assert.equal(run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]).status, 0);
  });
});

test("★ --base must be a 40-hex SHA on the stamp path — a symbolic ref is refused", () => {
  withPair(mkRegressStamp({ test: 0 }, "base"), mkRegressStamp({ test: 0 }, "head"), (b, h) => {
    for (const ref of ["HEAD", "main", "abc", ""]) {
      const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", ref]);
      assert.equal(r.status, 2, `accepted --base ${JSON.stringify(ref)}`);
      assert.equal(JSON.parse(r.stdout).reason_code, "base-not-sha");
    }
  });
});

test("★ the two sides' SPECS must agree — a divergent gate set is `spec-mismatch`", () => {
  withPair(mkRegressStamp({ test: 0 }, "base"), mkRegressStamp({ test: 0, lint: 0 }, "head"), (b, h) => {
    const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    assert.equal(r.status, 2);
    assert.equal(JSON.parse(r.stdout).reason_code, "spec-mismatch");
  });
});

test("★ a side whose stamp records the WRONG side is `side-mismatch`; a feature mismatch is its own code", () => {
  withPair(mkRegressStamp({ test: 0 }, "head"), mkRegressStamp({ test: 0 }, "head"), (b, h) => {
    assert.equal(JSON.parse(run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]).stdout).reason_code, "side-mismatch");
  });
  withPair(mkRegressStamp({ test: 0 }, "base"), mkRegressStamp({ test: 0 }, "head", { feature: "other" }), (b, h) => {
    assert.equal(JSON.parse(run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]).stdout).reason_code, "feature-mismatch");
  });
});

test("★ stamp refusals: missing, malformed, unfinalized, coverage — each with its own code", () => {
  const good = mkRegressStamp({ test: 0 }, "head");
  const cases = [
    [mkRegressStamp({ test: 0 }, "base", { finalized: false }), good, "stamp-unfinalized"],
    [mkRegressStamp({ test: 0 }, "base", { schema: "nope" }), good, "stamp-malformed"],
    [mkRegressStamp({ test: 0 }, "base", { required: ["test", "lint"] }), good, "coverage-violation"],
  ];
  for (const [b, h, code] of cases) {
    withPair(b, h, (x, y) => {
      const r = run(["verdict", "--base-stamp", x, "--head-stamp", y, "--base", SHA]);
      assert.equal(r.status, 2, `expected inconclusive for ${code}`);
      assert.equal(JSON.parse(r.stdout).reason_code, code);
    });
  }
  const r = run(["verdict", "--base-stamp", "/nope/b.json", "--head-stamp", "/nope/h.json", "--base", SHA]);
  assert.equal(JSON.parse(r.stdout).reason_code, "stamp-missing");
});

test("★ the stamp flags are MUTUALLY EXCLUSIVE with the positional maps, and must come as a PAIR", () => {
  withPair(mkRegressStamp({ test: 0 }, "base"), mkRegressStamp({ test: 0 }, "head"), (b, h, dir) => {
    const m = join(dir, "m.json");
    writeFileSync(m, JSON.stringify({ test: 0 }));
    const both = run(["verdict", m, m, "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    assert.equal(JSON.parse(both.stdout).reason_code, "usage-error");
    const lone = run(["verdict", "--base-stamp", b, "--base", SHA]);
    assert.equal(JSON.parse(lone.stdout).reason_code, "usage-error");
  });
});

// ── 6.37.0: partitionScope's pre-run input (regress-pre-run-snapshot) ─────────────────────────────────────────────
test("partitionScope — a pre-run path is subtracted AFTER the closed exemptions, only when undeclared, and REPORTED", async () => {
  const { partitionScope } = await import("./check-regress.mjs");
  const inside = ["src/a.js", "src/user.js", "pharn/features/demo/GRILL.md", "pharn/LIMITS.md", "src/stray.js", "src/user.test.js"];
  const args = { inside, declared: ["src/a.js"], tests: ["src/user.test.js", "src/other.test.js"], evalPairs: [], feature: "demo" };
  const before = partitionScope(args);
  assert.deepEqual(before.escaped, ["src/user.js", "src/stray.js", "src/user.test.js"]);
  assert.deepEqual(before.preRun, [], "no pre-run input: nothing subtracted (the CLI's case)");
  const after = partitionScope({
    ...args,
    preRunUnchanged: ["src/a.js", "src/user.js", "pharn/features/demo/GRILL.md", "src/user.test.js", "not/inside.js"],
  });
  assert.deepEqual(after.escaped, ["src/stray.js"], "only the path the snapshot does not hold escapes");
  assert.deepEqual(after.preRun, ["src/user.js", "src/user.test.js"], "undeclared and not exempt — and nothing outside `inside`");
  assert.deepEqual(after.escapeExempt, before.escapeExempt, "the closed exemptions are applied first and unchanged");
  assert.deepEqual(after.outsideTests, before.outsideTests, "inside is unchanged, so the outside gate inputs are too");
  assert.deepEqual(after.outsideTests, ["src/other.test.js"], "a pre-run test file stays inside — not compared at regress (stated bound)");
});

test("partitionScope — the `scope` CLI passes no pre-run list, so its output is unchanged (no pre_run key)", () => {
  const r = run(["scope", "--changed", "src/a.js,src/b.js", "--declared", "src/a.js", "--feature", "demo"]);
  assert.equal(r.status, 1);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.escaped, ["src/b.js"]);
  assert.equal(Object.hasOwn(out, "pre_run_snapshot"), false);
  assert.equal(Object.hasOwn(out, "preRun"), false);
});

test("★ L43 BOUND, PROVEN NOT ASSERTED — a self-consistent FABRICATED pair passes", () => {
  // Hand-built, never produced by run-gates.mjs. Internally consistent, therefore accepted — which is
  // precisely the claim's limit. "The checker accepted these stamps" never means "these gates ran".
  withPair(mkRegressStamp({ test: 0, lint: 0 }, "base"), mkRegressStamp({ test: 0, lint: 0 }, "head"), (b, h) => {
    const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    assert.equal(r.status, 0, "the fabricated pair was rejected — then this bound is overstated and the header must change");
    assert.equal(JSON.parse(r.stdout).verdict, "no-regressions");
  });
});

// ===================================================================================================
// regress-base-integrity (the 2026-10-07 audit's P2-C, P2-E, P3-O(a), and the P1-B partition rule).
// ===================================================================================================

/** A regress stamp whose runs listed in `timedOut` carry `timed_out: true`. */
function mkTimedOut(gates, side, timedOut) {
  const s = mkRegressStamp(gates, side);
  for (const r of s.runs) if (timedOut.includes(r.id)) r.timed_out = true;
  return s;
}

test("★ P2-C — a timed-out BASE run whose head is red makes the verdict inconclusive (base-timed-out), never pre_existing → no-regressions", () => {
  // The audit's f2: base `test` killed at --timeout-ms (node's test runner exits 1, not 124), head fails fast.
  withPair(mkTimedOut({ test: 1, lint: 0 }, "base", ["test"]), mkRegressStamp({ test: 1, lint: 0 }, "head"), (b, h) => {
    const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    assert.equal(r.status, 2, r.stdout);
    const j = JSON.parse(r.stdout);
    assert.equal(j.verdict, "inconclusive");
    assert.equal(j.reason_code, "base-timed-out");
    assert.deepEqual(j.base_timed_out, ["test"]);
    assert.deepEqual(j.pre_existing, ["test"], "the table is still reported; the verdict refuses to read it");
    assert.deepEqual(Object.keys(j.outside_gates).sort(), ["lint", "test"]);
    assert.ok(j.gate_run, "the provenance block stays");
  });
  // CONTROL 1 (L34): the SAME exits with no timeout are a plain pre-existing red — the rule is about the timeout alone.
  withPair(mkRegressStamp({ test: 1 }, "base"), mkRegressStamp({ test: 1 }, "head"), (b, h) => {
    const j = JSON.parse(run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]).stdout);
    assert.equal(j.verdict, "no-regressions");
    assert.equal(Object.hasOwn(j, "base_timed_out"), false, "no key when nothing timed out (every older report keeps its bytes)");
  });
  // CONTROL 2: a timed-out base under a GREEN head masks nothing — the verdict stands, the timeout is still named.
  withPair(mkTimedOut({ test: 1 }, "base", ["test"]), mkRegressStamp({ test: 0 }, "head"), (b, h) => {
    const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    assert.equal(r.status, 0);
    const j = JSON.parse(r.stdout);
    assert.equal(j.verdict, "no-regressions");
    assert.deepEqual(j.base_timed_out, ["test"]);
  });
  // A masked gate wins over a regression elsewhere: the run is not a clean measurement.
  withPair(mkTimedOut({ test: 1, lint: 0 }, "base", ["test"]), mkRegressStamp({ test: 1, lint: 1 }, "head"), (b, h) => {
    const j = JSON.parse(run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]).stdout);
    assert.equal(j.verdict, "inconclusive");
    assert.deepEqual(j.regressions, ["lint"], "the regression is still listed");
  });
});

test("★ 6.59.0 — a timed-out HEAD run over a base that is not a measured red is inconclusive (head-timed-out), never OK or a regression", () => {
  const verdictOf = (b, h) => {
    const r = run(["verdict", "--base-stamp", b, "--head-stamp", h, "--base", SHA]);
    return { status: r.status, j: JSON.parse(r.stdout) };
  };
  // Every head exit a kill can leave (124, a runner's own 1, a trapping gate's 0), over a GREEN base.
  for (const headExit of [124, 1, 0]) {
    withPair(mkRegressStamp({ test: 0, lint: 0 }, "base"), mkTimedOut({ test: headExit, lint: 0 }, "head", ["test"]), (b, h) => {
      const { status, j } = verdictOf(b, h);
      assert.equal(status, 2, `head exit ${headExit}: ${JSON.stringify(j)}`);
      assert.equal(j.verdict, "inconclusive");
      assert.equal(j.reason_code, "head-timed-out");
      assert.deepEqual(j.head_timed_out, ["test"]);
      assert.equal(Object.hasOwn(j, "base_timed_out"), false);
      assert.deepEqual(j.outside_gates.test, { base: 0, head: headExit }, "the table is still reported");
      assert.ok(j.gate_run);
    });
    // CONTROL (L34): the same exits run to completion keep today's verdict.
    withPair(mkRegressStamp({ test: 0, lint: 0 }, "base"), mkRegressStamp({ test: headExit, lint: 0 }, "head"), (b, h) => {
      const { j } = verdictOf(b, h);
      assert.equal(j.verdict, headExit === 0 ? "no-regressions" : "regressions", `CONTROL head exit ${headExit}`);
      assert.equal(Object.hasOwn(j, "head_timed_out"), false, "no key when nothing timed out (older reports keep their bytes)");
    });
  }
  // Over a base that ALSO timed out (exit 0 at head, so the base rule does not fire): still not a head result.
  withPair(mkTimedOut({ test: 1 }, "base", ["test"]), mkTimedOut({ test: 0 }, "head", ["test"]), (b, h) => {
    const { j } = verdictOf(b, h);
    assert.equal(j.verdict, "inconclusive");
    assert.equal(j.reason_code, "head-timed-out");
    assert.deepEqual(j.base_timed_out, ["test"]);
    assert.deepEqual(j.head_timed_out, ["test"]);
  });
  // Over a MEASURED red base: nothing is masked — the gate is pre_existing whatever head did, and the verdict stands.
  withPair(mkRegressStamp({ test: 1 }, "base"), mkTimedOut({ test: 124 }, "head", ["test"]), (b, h) => {
    const { status, j } = verdictOf(b, h);
    assert.equal(status, 0);
    assert.equal(j.verdict, "no-regressions");
    assert.deepEqual(j.pre_existing, ["test"]);
    assert.deepEqual(j.head_timed_out, ["test"], "the timeout is still named");
  });
  // An unclassifiable head wins over a regression elsewhere, as a masked base does.
  withPair(mkRegressStamp({ test: 0, lint: 0 }, "base"), mkTimedOut({ test: 124, lint: 1 }, "head", ["test"]), (b, h) => {
    const { j } = verdictOf(b, h);
    assert.equal(j.verdict, "inconclusive");
    // The table is reported as computed — `test` included, exactly as a masked base stays in `pre_existing` — and the
    // verdict refuses to read it; `head_timed_out` names the row no reader may take as a regression.
    assert.deepEqual(j.regressions, ["lint", "test"], "the table is still reported");
    assert.deepEqual(j.head_timed_out, ["test"]);
  });
  // The base rule comes FIRST, so a base-timed-out report keeps its code when both fire.
  withPair(mkTimedOut({ test: 1, lint: 0 }, "base", ["test"]), mkTimedOut({ test: 1, lint: 124 }, "head", ["lint"]), (b, h) => {
    const { j } = verdictOf(b, h);
    assert.equal(j.reason_code, "base-timed-out");
    assert.deepEqual(j.head_timed_out, ["lint"]);
  });
  // Q3's bound: 126/127 at regress is compared as before — a head-only 127 over a green base is a regression.
  withPair(mkRegressStamp({ test: 0 }, "base"), mkRegressStamp({ test: 127 }, "head"), (b, h) => {
    assert.equal(verdictOf(b, h).j.verdict, "regressions");
  });
});

test("P2-C — the positional maps carry exits only, so they keep the plain table (the stamp path is the one stage-regress uses)", () => {
  withResults({ test: 1 }, { test: 1 }, (b, h) => {
    const j = JSON.parse(run(["verdict", b, h]).stdout);
    assert.equal(j.verdict, "no-regressions");
    assert.equal(Object.hasOwn(j, "base_timed_out"), false);
  });
});

test("★ P2-E — declaredClasses: total globs (only `*` and `/`, or `.`) vs entries the write hook drops; narrow globs are never total", async () => {
  const { declaredClasses } = await import("./check-regress.mjs");
  for (const total of ["**", "*", "**/*", "*/**", "**/**", "/**", "."]) {
    assert.deepEqual(declaredClasses([total]).totalGlobs, [total], total);
  }
  const { totalGlobs, unenforcedGlobs } = declaredClasses(["src/a.js", "src/**", "src/foo/*.ts", "a?.js", "pharn/features/<name>/X", "**"]);
  assert.deepEqual(totalGlobs, ["**"]);
  assert.deepEqual(unenforcedGlobs, ["src/**", "src/foo/*.ts", "a?.js", "pharn/features/<name>/X"]);
  assert.deepEqual(declaredClasses(["src/a.js", "README.md"]), { totalGlobs: [], unenforcedGlobs: [] }, "CONTROL: concrete paths");
});

test("★ P2-E — partitionScope gives a total glob NO coverage (a caller that forgets to refuse still sees the escapes) and returns it", async () => {
  const { partitionScope } = await import("./check-regress.mjs");
  const p = partitionScope({ inside: ["src/index.js", "src/evil.js", "ROOT.txt"], declared: ["src/index.js", "**"], feature: "demo" });
  assert.deepEqual(p.escaped, ["src/evil.js", "ROOT.txt"]);
  assert.deepEqual(p.totalGlobs, ["**"]);
  // CONTROL: a narrow glob covers its subtree only.
  const q = partitionScope({ inside: ["src/index.js", "src/evil.js", "ROOT.txt"], declared: ["src/**"], feature: "demo" });
  assert.deepEqual(q.escaped, ["ROOT.txt"]);
  assert.deepEqual(q.unenforcedGlobs, ["src/**"]);
});

test("★ P2-E — the `scope` CLI refuses a total glob (exit 2, total-glob-declared) and reports unenforced globs only when present", () => {
  for (const pat of ["**", "*", "**/*", "."]) {
    const r = run(["scope", "--changed", "src/a.js,src/evil.js", "--declared", `src/a.js,${pat}`, "--feature", "demo"]);
    assert.equal(r.status, 2, `${pat}: ${r.stdout}`);
    assert.equal(json(r).reason_code, "total-glob-declared");
    assert.deepEqual(json(r).total_globs, [pat]);
  }
  const g = run(["scope", "--changed", "src/a.js", "--declared", "src/**", "--feature", "demo"]);
  assert.equal(g.status, 0);
  assert.deepEqual(json(g).unenforced_globs, ["src/**"]);
  const c = run(["scope", "--changed", "src/a.js", "--declared", "src/a.js", "--feature", "demo"]);
  assert.equal(Object.hasOwn(json(c), "unenforced_globs"), false, "CONTROL: a concrete plan's output keeps its bytes");
});

test("✧ L31 PARITY — the isConcrete check-regress.mjs imports (plan-files-core.mjs) is byte-for-byte set-writes-scope.cjs's", () => {
  const fn = (rel) => {
    const src = readFileSync(join(here, "..", "..", rel), "utf8");
    const m = src.match(/function isConcrete\(entry\) \{\n[\s\S]*?\n\}/);
    assert.ok(m, `${rel} no longer carries function isConcrete(entry)`);
    return m[0];
  };
  assert.equal(fn("pharn/floor/plan-files-core.mjs"), fn(".claude/hooks/set-writes-scope.cjs"));
  const cr = readFileSync(CR, "utf8");
  assert.match(cr, /import \{ isConcrete \} from "\.\/plan-files-core\.mjs";/, "check-regress.mjs imports it");
  assert.doesNotMatch(cr, /function isConcrete\(/, "and keeps no third copy (L35)");
});

test("P1-B — changedUnderTest: the changed set minus EXACTLY the closed exemptions; empty means nothing could be compared", async () => {
  const { changedUnderTest } = await import("./check-regress.mjs");
  assert.deepEqual(changedUnderTest(["pharn/features/demo/PLAN.md", "pharn/features/demo/BUILD.md", "pharn/LIMITS.md"], "demo"), []);
  assert.deepEqual(changedUnderTest([], "demo"), [], "the audit's f1b: nothing changed at all");
  assert.deepEqual(
    changedUnderTest(["pharn/features/demo/PLAN.md", "src/a.js"], "demo"),
    ["src/a.js"],
    "CONTROL: a build change is under test"
  );
  assert.deepEqual(
    changedUnderTest(["pharn/features/other/PLAN.md", "pharn/features/demo/notes.md"], "demo"),
    ["pharn/features/other/PLAN.md", "pharn/features/demo/notes.md"],
    "another feature's artifact, or a non-artifact file in this one, is under test"
  );
});

test("✧ P3-O(a) — check-regress.mjs keeps no private slug grammar: it imports gate-run-core.mjs's FEATURE_SLUG_RE", () => {
  const src = readFileSync(CR, "utf8");
  assert.doesNotMatch(src, /const FEATURE_SLUG_RE\s*=/, "a private copy is back");
  assert.match(src, /import \{[^}]*\bFEATURE_SLUG_RE\b[^}]*\} from "\.\/gate-run-core\.mjs";/);
  // The behaviour that changed: slugs the looser copy admitted are refused now, as everywhere else.
  for (const slug of ["My_Feat", "a.b", "UPPER"]) {
    const r = run(["scope", "--changed", "src/a.ts", "--declared", "src/a.ts", "--feature", slug]);
    assert.equal(r.status, 2, slug);
  }
  assert.equal(run(["scope", "--changed", "src/a.ts", "--declared", "src/a.ts", "--feature", "my-feat"]).status, 0, "CONTROL");
});

// ------------------------------------------------------------------- verdict --per-test (6.72.0) ---
// A gate red at base used to hide every NEW head failure behind `pre_existing` (load-flake-regress; the recorded run:
// .dev/features/frontmatter-parser-parity/REGRESSION.md, 11 real head failures under a load-red base). With --per-test
// the two `pharn-test-results/1` documents decide that row per test.

const doc = (tests, suite_errors = 0) => ({
  schema: "pharn-test-results/1",
  suite_errors,
  tests: tests.map(([file, title, status]) => ({ file, path: [title], status })),
});
const SLOW_RED = ["t/slow.test.mjs", "slow", "failed"]; // the load-red test, failed on both sides
const B1_OK = ["t/b.test.mjs", "b1", "passed"];
const B1_RED = ["t/b.test.mjs", "b1", "failed"];

/** Writes the two maps and the two documents (a document `null` = no file; a string = raw bytes) and runs `verdict`
 *  with --per-test over them, plus `extra` argv. */
function perTest({ base, head, baseDoc, headDoc, extra = [], args = null }) {
  const dir = mkdtempSync(join(tmpdir(), "regress-pt-"));
  try {
    const p = (n) => join(dir, n);
    writeFileSync(p("base.json"), JSON.stringify(base));
    writeFileSync(p("head.json"), JSON.stringify(head));
    for (const [n, d] of [
      ["base-tests.json", baseDoc],
      ["head-tests.json", headDoc],
    ]) {
      if (d !== null) writeFileSync(p(n), typeof d === "string" ? d : JSON.stringify(d));
    }
    const argv = args
      ? args(p)
      : [
          "verdict",
          p("base.json"),
          p("head.json"),
          "--per-test",
          "tests",
          "--base-tests",
          p("base-tests.json"),
          "--head-tests",
          p("head-tests.json"),
          ...extra,
        ];
    return run(argv);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("★ per-test: a NEW head failure under a red base is a REGRESSION — the masking the exit-code row hid", () => {
  const r = perTest({ base: { tests: 1 }, head: { tests: 1 }, baseDoc: doc([SLOW_RED, B1_OK]), headDoc: doc([SLOW_RED, B1_RED]) });
  assert.equal(r.status, 1, r.stdout);
  const o = json(r);
  assert.equal(o.verdict, "regressions");
  assert.deepEqual(o.regressions, ["tests"]);
  assert.deepEqual(o.pre_existing, []);
  assert.deepEqual(o.per_test.new_failures, [{ id: "t/b.test.mjs::b1", base: "passed" }]);
  assert.equal(o.per_test.still_failing, 1);
  assert.deepEqual(o.per_test.base, { passed: 1, failed: 1, skipped: 0, suite_errors: 0 });
  assert.deepEqual(o.per_test.head, { passed: 0, failed: 2, skipped: 0, suite_errors: 0 });
  // CONTROL: the same maps without --per-test read exactly what they always did — the masked verdict.
  const dir = mkdtempSync(join(tmpdir(), "regress-pt-ctl-"));
  try {
    writeFileSync(join(dir, "b.json"), JSON.stringify({ tests: 1 }));
    writeFileSync(join(dir, "h.json"), JSON.stringify({ tests: 1 }));
    const c = json(run(["verdict", join(dir, "b.json"), join(dir, "h.json")]));
    assert.equal(c.verdict, "no-regressions");
    assert.deepEqual(c.pre_existing, ["tests"]);
    assert.equal(Object.hasOwn(c, "per_test"), false, "no per_test block without the flags");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("per-test: the SAME failing set on both sides stays pre_existing (exit 0), and the block is reported", () => {
  const r = perTest({ base: { tests: 1 }, head: { tests: 1 }, baseDoc: doc([SLOW_RED, B1_OK]), headDoc: doc([SLOW_RED, B1_OK]) });
  assert.equal(r.status, 0, r.stdout);
  const o = json(r);
  assert.equal(o.verdict, "no-regressions");
  assert.deepEqual(o.pre_existing, ["tests"]);
  assert.deepEqual(o.per_test.new_failures, []);
  assert.equal(o.per_test.still_failing, 1);
});

test("per-test: a head failure that was SKIPPED or ABSENT at base is new, and says which", () => {
  for (const [baseRow, want] of [
    [["t/b.test.mjs", "b1", "skipped"], "skipped"],
    [null, "absent"],
  ]) {
    const baseDoc = doc(baseRow ? [SLOW_RED, baseRow] : [SLOW_RED]);
    const r = perTest({ base: { tests: 1 }, head: { tests: 1 }, baseDoc, headDoc: doc([SLOW_RED, B1_RED]) });
    assert.equal(r.status, 1, `${want}: ${r.stdout}`);
    assert.deepEqual(json(r).per_test.new_failures, [{ id: "t/b.test.mjs::b1", base: want }]);
  }
});

test("per-test: more suite errors at head than at base is a regression; the same count is not", () => {
  const more = perTest({ base: { tests: 1 }, head: { tests: 1 }, baseDoc: doc([SLOW_RED]), headDoc: doc([SLOW_RED], 1) });
  assert.equal(more.status, 1, more.stdout);
  assert.deepEqual(json(more).per_test.new_failures, []);
  const same = perTest({ base: { tests: 1 }, head: { tests: 1 }, baseDoc: doc([SLOW_RED], 1), headDoc: doc([SLOW_RED], 1) });
  assert.equal(same.status, 0, same.stdout);
});

test("per-test: the other rows of the table are unchanged — 0/0 OK, 0/1 regression, 1/0 a fix (still listed pre_existing)", () => {
  const green = doc([B1_OK]);
  const red = doc([B1_RED]);
  for (const [b, h, bd, hd, code, verdict, pre] of [
    [0, 0, green, green, 0, "no-regressions", []],
    [0, 1, green, red, 1, "regressions", []],
    [1, 0, red, green, 0, "no-regressions", ["tests"]],
  ]) {
    const r = perTest({ base: { tests: b, validate: 0 }, head: { tests: h, validate: 0 }, baseDoc: bd, headDoc: hd });
    assert.equal(r.status, code, `${b}/${h}: ${r.stdout}`);
    const o = json(r);
    assert.equal(o.verdict, verdict, `${b}/${h}`);
    assert.deepEqual(o.pre_existing, pre, `${b}/${h}`);
    assert.deepEqual(o.outside_gates.validate, { base: 0, head: 0 }, "another gate is untouched");
  }
});

test("★ per-test FAIL-CLOSED: every refusal is inconclusive exit 2 with its reason code, never a classification", () => {
  const ok = doc([SLOW_RED, B1_OK]);
  const both = { base: { tests: 1 }, head: { tests: 1 } };
  const cases = [
    [
      "only two of the three flags",
      {
        ...both,
        baseDoc: ok,
        headDoc: ok,
        args: (p) => ["verdict", p("base.json"), p("head.json"), "--per-test", "tests", "--base-tests", p("base-tests.json")],
      },
      "usage-error",
    ],
    [
      "a flag with no value",
      {
        ...both,
        baseDoc: ok,
        headDoc: ok,
        args: (p) => [
          "verdict",
          p("base.json"),
          p("head.json"),
          "--base-tests",
          p("base-tests.json"),
          "--head-tests",
          p("head-tests.json"),
          "--per-test",
        ],
      },
      "usage-error",
    ],
    [
      "a flag whose value is the next flag",
      {
        ...both,
        baseDoc: ok,
        headDoc: ok,
        args: (p) => [
          "verdict",
          p("base.json"),
          p("head.json"),
          "--per-test",
          "--base-tests",
          p("base-tests.json"),
          "--head-tests",
          p("head-tests.json"),
        ],
      },
      "usage-error",
    ],
    ["the gate is in neither map", { base: { validate: 1 }, head: { validate: 1 }, baseDoc: ok, headDoc: ok }, "usage-error"],
    ["a base record that is absent", { ...both, baseDoc: null, headDoc: ok }, "per-test-record-refused"],
    ["a head record that is not JSON", { ...both, baseDoc: ok, headDoc: "{not json" }, "per-test-record-refused"],
    [
      "a record of another schema",
      { ...both, baseDoc: ok, headDoc: { schema: "x/1", suite_errors: 0, tests: [] } },
      "per-test-record-refused",
    ],
    [
      "a failed test under exit 0 (the builder's exit cross-check)",
      { base: { tests: 0 }, head: { tests: 1 }, baseDoc: ok, headDoc: ok },
      "per-test-record-refused",
    ],
    [
      "a test with a status outside the closed set (an anomaly)",
      { ...both, baseDoc: ok, headDoc: doc([SLOW_RED, ["t/b.test.mjs", "b1", "flaky"]]) },
      "per-test-record-refused",
    ],
    ["★ L34: a red gate whose record accounts for no failure", { ...both, baseDoc: ok, headDoc: doc([B1_OK]) }, "per-test-unaccounted-red"],
    ["★ L34: the same on the base side, an EMPTY record", { ...both, baseDoc: doc([]), headDoc: ok }, "per-test-unaccounted-red"],
  ];
  for (const [label, opts, code] of cases) {
    const r = perTest(opts);
    assert.equal(r.status, 2, `${label}: ${r.stdout}`);
    const o = json(r);
    assert.equal(o.verdict, "inconclusive", label);
    assert.equal(o.reason_code, code, `${label}: ${o.reason}`);
  }
});

test("★ per-test is REFUSED on the stamp path — /pharn-regress's wiring is a named follow-up, not a silent no-op", () => {
  const dir = mkdtempSync(join(tmpdir(), "regress-pt-stamp-"));
  try {
    const r = run([
      "verdict",
      "--base-stamp",
      join(dir, "b"),
      "--head-stamp",
      join(dir, "h"),
      "--base",
      SHA,
      "--per-test",
      "test",
      "--base-tests",
      join(dir, "x"),
      "--head-tests",
      join(dir, "y"),
    ]);
    assert.equal(r.status, 2);
    assert.equal(json(r).reason_code, "usage-error");
    assert.match(json(r).reason, /regress-per-test-product/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("✧ L60 NEGATIVE CONTROL — with the new-failure rule removed, the masked case reads no-regressions again", () => {
  // The fixture is a scratch copy of check-regress.mjs and its import closure, never a write to the repo.
  const dir = mkdtempSync(join(tmpdir(), "regress-pt-mut-"));
  try {
    const seen = new Set();
    const queue = ["check-regress.mjs"];
    while (queue.length) {
      const m = queue.shift();
      if (seen.has(m)) continue;
      seen.add(m);
      for (const [, from, bare] of readFileSync(join(here, m), "utf8").matchAll(
        /from "\.\/([a-z0-9-]+\.mjs)"|import "\.\/([a-z0-9-]+\.mjs)"/g
      ))
        queue.push(from ?? bare);
    }
    for (const m of seen) writeFileSync(join(dir, m), readFileSync(join(here, m)));
    const src = readFileSync(join(here, "check-regress.mjs"), "utf8");
    const anchor = "(perTestCmp.new_failures.length || perTestCmp.suite_errors_added)";
    assert.ok(src.includes(anchor), "mutation anchor not found");
    writeFileSync(join(dir, "check-regress.mjs"), src.replace(anchor, "(perTestCmp.suite_errors_added)"));
    const tmp = mkdtempSync(join(tmpdir(), "regress-pt-mutin-"));
    try {
      const p = (n) => join(tmp, n);
      writeFileSync(p("b.json"), JSON.stringify({ tests: 1 }));
      writeFileSync(p("h.json"), JSON.stringify({ tests: 1 }));
      writeFileSync(p("bt.json"), JSON.stringify(doc([SLOW_RED, B1_OK])));
      writeFileSync(p("ht.json"), JSON.stringify(doc([SLOW_RED, B1_RED])));
      const argv = ["verdict", p("b.json"), p("h.json"), "--per-test", "tests", "--base-tests", p("bt.json"), "--head-tests", p("ht.json")];
      const mutant = spawnSync(process.execPath, [join(dir, "check-regress.mjs"), ...argv], { encoding: "utf8" });
      assert.equal(JSON.parse(mutant.stdout).verdict, "no-regressions", "the mutant masks the new failure");
      assert.equal(json(run(argv)).verdict, "regressions", "the real checker does not");
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an unknown subcommand is inconclusive exit 2, and its usage text names the --per-test flags", () => {
  const r = run(["nope"]);
  assert.equal(r.status, 2);
  const o = json(r);
  assert.equal(o.verdict, "inconclusive");
  assert.match(o.reason, /--per-test <gate-id> --base-tests <file> --head-tests <file>/);
});

// ===================================================================================================
// THE PER-TEST COMPARISON ON THE STAMP PATH (7.17.0, regress-per-test-product). When pharn.config.json declares
// `testResults.test` and `test` is red at both sides, the stamp path reads each stamp's own results file (bound by
// `results_sha256`) and compares the files the HEAD `test` run was given, test by test. Every case runs the CLI with
// cwd = a scratch project, so the config it reads is the fixture's own.
// ===================================================================================================

const { resultsFileName } = await import("./gate-run-core.mjs");
const { namePrefix, tempRoot } = await import("./base-worktree.mjs");
const { createHash } = await import("node:crypto");
const { mkdirSync, realpathSync } = await import("node:fs");
const sha256Hex = (b) => createHash("sha256").update(b).digest("hex");

const DOMAIN = ["t/a.test.mjs", "t/b.test.mjs"];
const PT_CONFIG = JSON.stringify({ testResults: { test: "pharn-json" } });

/** A stamp for one side whose `test` run (seq 0) carries `files` = DOMAIN and, when `docBytes` is a string, a results
 *  file under `<dir>/<side>/` bound by its sha256. `over(stamp)` may edit the stamp after the binding. */
function writeSide(dir, side, exits, docBytes, over = null) {
  const sideDir = join(dir, side);
  mkdirSync(sideDir, { recursive: true });
  const s = mkRegressStamp(exits, side);
  const t = s.runs.find((r) => r.id === "test");
  if (t) {
    t.files = [...DOMAIN];
    t.results_sha256 = null;
    if (typeof docBytes === "string") {
      writeFileSync(join(sideDir, resultsFileName(t.seq, t.id)), docBytes);
      t.results_sha256 = sha256Hex(docBytes);
    }
  }
  if (over) over(s, sideDir);
  const p = join(sideDir, "stamp.json");
  writeFileSync(p, JSON.stringify(s, null, 2));
  return p;
}

/** One stamp-path run over a scratch project. `config` null = no pharn.config.json. Docs are objects (JSON), raw
 *  strings, or null (no results file). */
function stampPT({
  base = { test: 1 },
  head = { test: 1 },
  baseDoc,
  headDoc,
  config = PT_CONFIG,
  overBase = null,
  overHead = null,
  before = null,
}) {
  const dir = mkdtempSync(join(tmpdir(), "cr-stamp-pt-"));
  try {
    if (config !== null) writeFileSync(join(dir, "pharn.config.json"), config);
    const enc = (d) => (d === null || d === undefined ? null : typeof d === "string" ? d : JSON.stringify(d));
    const bp = writeSide(dir, "base", base, enc(baseDoc), overBase);
    const hp = writeSide(dir, "head", head, enc(headDoc), overHead);
    if (before) before(dir);
    return spawnSync(process.execPath, [CR, "verdict", "--base-stamp", bp, "--head-stamp", hp, "--base", SHA], {
      cwd: dir,
      encoding: "utf8",
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const A_OK = ["t/a.test.mjs", "a1", "passed"];
const A_RED = ["t/a.test.mjs", "a1", "failed"];
const PT_B_OK = ["t/b.test.mjs", "b1", "passed"];
const PT_B_RED = ["t/b.test.mjs", "b1", "failed"];

test("★ stamp per-test (AC 1): a compared test red at head and passed at base makes `test` a REGRESSION, exit 1", () => {
  const r = stampPT({ baseDoc: doc([A_RED, PT_B_OK]), headDoc: doc([A_RED, PT_B_RED]) });
  assert.equal(r.status, 1, r.stdout);
  const o = json(r);
  assert.equal(o.verdict, "regressions");
  assert.deepEqual(o.regressions, ["test"]);
  assert.deepEqual(o.pre_existing, []);
  assert.deepEqual(o.per_test.new_failures, [{ id: "t/b.test.mjs::b1", base: "passed" }]);
  assert.equal(o.per_test.still_failing, 1);
  assert.equal(o.per_test.gate, "test");
  assert.deepEqual(o.per_test.ignored, { base: 0, head: 0 });
  assert.ok(o.gate_run, "the provenance block stays");
});

test("stamp per-test (AC 1): the same failing set on both sides stays pre_existing, exit 0, the block reported", () => {
  const r = stampPT({ baseDoc: doc([A_RED, PT_B_OK]), headDoc: doc([A_RED, PT_B_OK]) });
  assert.equal(r.status, 0, r.stdout);
  const o = json(r);
  assert.equal(o.verdict, "no-regressions");
  assert.deepEqual(o.pre_existing, ["test"]);
  assert.deepEqual(o.per_test.new_failures, []);
  assert.deepEqual(o.per_test.head, { passed: 1, failed: 1, skipped: 0, suite_errors: 0 });
});

test("stamp per-test (AC 1): a head failure ABSENT or SKIPPED at base is new; more head suite errors are a regression", () => {
  let o = json(stampPT({ baseDoc: doc([A_RED]), headDoc: doc([A_RED, PT_B_RED]) }));
  assert.deepEqual(o.per_test.new_failures, [{ id: "t/b.test.mjs::b1", base: "absent" }]);
  assert.deepEqual(o.regressions, ["test"]);
  o = json(stampPT({ baseDoc: doc([A_RED, ["t/b.test.mjs", "b1", "skipped"]]), headDoc: doc([A_RED, PT_B_RED]) }));
  assert.deepEqual(o.per_test.new_failures, [{ id: "t/b.test.mjs::b1", base: "skipped" }]);
  o = json(stampPT({ baseDoc: doc([A_RED], 0), headDoc: doc([A_RED], 1) }));
  assert.deepEqual(o.regressions, ["test"], "suite errors added");
  o = json(stampPT({ baseDoc: doc([A_RED], 1), headDoc: doc([A_RED], 1) }));
  assert.deepEqual(o.pre_existing, ["test"], "the same suite-error count is not");
});

test("stamp per-test (AC 1): base green / head red is a regression WITHOUT reading any record (none exists here)", () => {
  const r = stampPT({ base: { test: 0 }, head: { test: 1 }, baseDoc: null, headDoc: null });
  assert.equal(r.status, 1, r.stdout);
  const o = json(r);
  assert.deepEqual(o.regressions, ["test"]);
  assert.equal(Object.hasOwn(o, "per_test"), false, "no per-test step outside the both-red row");
});

test("★ stamp per-test (AC 2): a test in a file the gate was NOT given is ignored by file membership, never by name", () => {
  // The inside file holds a test whose TITLE equals a compared test's (`b1`): a name match would make it count.
  const inside = ["src/feature.test.mjs", "b1", "failed"];
  const r = stampPT({ baseDoc: doc([A_RED, PT_B_OK]), headDoc: doc([A_RED, PT_B_OK, inside]) });
  assert.equal(r.status, 0, r.stdout);
  const o = json(r);
  assert.deepEqual(o.pre_existing, ["test"]);
  assert.deepEqual(o.per_test.new_failures, []);
  assert.deepEqual(o.per_test.ignored, { base: 0, head: 1 });
  assert.deepEqual(o.per_test.head, { passed: 1, failed: 1, skipped: 0, suite_errors: 0 }, "counts range over the compared files");
  // CONTROL: the same failure in a compared file IS new — so the membership, not the status, decided above.
  const c = json(stampPT({ baseDoc: doc([A_RED, PT_B_OK]), headDoc: doc([A_RED, PT_B_RED]) }));
  assert.deepEqual(c.regressions, ["test"]);
});

test("★ stamp per-test (AC 3): without testResults.test the output is byte-identical to the plain table, records ignored", () => {
  const docs = { baseDoc: doc([A_RED, PT_B_OK]), headDoc: doc([A_RED, PT_B_RED]) };
  const none = stampPT({ ...docs, config: null });
  const noKey = stampPT({ ...docs, config: JSON.stringify({ gates: { exclude: [] } }) });
  const e2eOnly = stampPT({ ...docs, config: JSON.stringify({ testResults: { e2e: "pharn-json" } }) });
  assert.equal(none.status, 0, none.stdout);
  const o = json(none);
  assert.deepEqual(o.pre_existing, ["test"]);
  assert.equal(Object.hasOwn(o, "per_test"), false);
  assert.equal(noKey.stdout, none.stdout, "a config with no testResults key: byte-identical");
  assert.equal(e2eOnly.stdout, none.stdout, "a testResults that does not name test: byte-identical");
  // And the plain table is the one the positional maps give (gate_run aside) — today's report.
  const dir = mkdtempSync(join(tmpdir(), "cr-pt-plain-"));
  try {
    writeFileSync(join(dir, "b.json"), JSON.stringify({ test: 1 }));
    writeFileSync(join(dir, "h.json"), JSON.stringify({ test: 1 }));
    const plain = json(run(["verdict", join(dir, "b.json"), join(dir, "h.json"), "--base", SHA]));
    delete o.gate_run;
    assert.deepEqual(o, plain);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("★ stamp per-test (AC 5): a missing, unbound or changed results file is a REFUSAL, never pre_existing", () => {
  const good = { baseDoc: doc([A_RED, PT_B_OK]), headDoc: doc([A_RED, PT_B_OK]) };
  const cases = [
    ["no base results file", { ...good, baseDoc: null }],
    ["no head results file", { ...good, headDoc: null }],
    [
      "the base file deleted after the runner hashed it",
      { ...good, before: (dir) => rmSync(join(dir, "base", resultsFileName(0, "test"))) },
    ],
    [
      "the head file changed after the runner hashed it",
      { ...good, before: (dir) => writeFileSync(join(dir, "head", resultsFileName(0, "test")), JSON.stringify(doc([A_RED]))) },
    ],
    ["the head run timed out over a measured-red base", { ...good, overHead: (s) => (s.runs[0].timed_out = true) }],
    ["an unreadable config", { ...good, config: "{not json" }],
    ["an invalid testResults block", { ...good, config: JSON.stringify({ testResults: { test: "junit" } }) }],
    ["a malformed results document", { ...good, headDoc: "{oops" }],
    ["an anomaly in a compared file", { ...good, headDoc: doc([A_RED, PT_B_OK, PT_B_RED]) }],
  ];
  for (const [name, c] of cases) {
    const r = stampPT(c);
    assert.equal(r.status, 2, `${name}: ${r.stdout}`);
    const o = json(r);
    assert.equal(o.verdict, "inconclusive", name);
    assert.equal(o.reason_code, "per-test-record-refused", name);
    assert.deepEqual(o.pre_existing, ["test"], `${name}: the table is reported, never read`);
    assert.doesNotMatch(o.reason, /cr-stamp-pt-/, `${name}: the reason names no scratch path (REGRESSION.md is committed)`);
  }
});

test("stamp per-test (L34): a red side whose record holds no failure and no suite error is per-test-unaccounted-red", () => {
  const r = stampPT({ baseDoc: doc([A_OK, PT_B_OK]), headDoc: doc([A_RED]) });
  assert.equal(r.status, 2, r.stdout);
  assert.equal(json(r).reason_code, "per-test-unaccounted-red");
  // A red owned only by tests OUTSIDE the compared files would compare zero failed tests — refused too (review F2), never
  // a free `pre_existing`. That covers a reporter whose paths never match the gate's files.
  const inside = ["src/feature.test.mjs", "f1", "failed"];
  const unmatched = stampPT({ baseDoc: doc([A_RED]), headDoc: doc([inside, A_OK]) });
  assert.equal(unmatched.status, 2, unmatched.stdout);
  assert.equal(json(unmatched).reason_code, "per-test-unaccounted-red");
  assert.match(json(unmatched).reason, /on the head side/);
  // CONTROL: one failed test in a compared file accounts for the red (and here it failed at base too).
  const ok = stampPT({ baseDoc: doc([A_RED]), headDoc: doc([inside, A_RED]) });
  assert.equal(ok.status, 0, ok.stdout);
  assert.deepEqual(json(ok).pre_existing, ["test"]);
});

test("stamp per-test: a record the builder refuses (an id over the cap) is per-test-record-refused", () => {
  const longTitle = ["t/b.test.mjs", "x".repeat(4100), "failed"];
  const r = stampPT({ baseDoc: doc([A_RED]), headDoc: doc([A_RED, longTitle]) });
  assert.equal(r.status, 2, r.stdout);
  const o = json(r);
  assert.equal(o.reason_code, "per-test-record-refused");
  assert.match(o.reason, /the head record of "test" is refused \(over-cap\)/);
});

test("stamp per-test: an anomaly OUTSIDE the compared files is ignored, not a refusal", () => {
  const dup = ["src/feature.test.mjs", "x", "failed"];
  const r = stampPT({ baseDoc: doc([A_RED, dup, dup]), headDoc: doc([A_RED, dup, dup]) });
  assert.equal(r.status, 0, r.stdout);
  assert.deepEqual(json(r).pre_existing, ["test"]);
});

test("★ stamp per-test: a BASE checkout's absolute report paths map back to repo-relative ids (base-worktree.mjs)", () => {
  let baseRootFor = null;
  const r = stampPT({
    baseDoc: null,
    headDoc: doc([A_RED, PT_B_OK]),
    before: (dir) => {
      // The base checkout name this project's base-worktree.mjs would make (the 6 chars are arbitrary, the shape is not).
      baseRootFor = join(tempRoot(), `${namePrefix(realpathSync(dir))}Ab3dE9`);
      const bytes = JSON.stringify({
        schema: "pharn-test-results/1",
        suite_errors: 0,
        tests: [
          { file: join(baseRootFor, "t/a.test.mjs"), path: ["a1"], status: "failed" },
          { file: join(baseRootFor, "t/b.test.mjs"), path: ["b1"], status: "passed" },
        ],
      });
      writeFileSync(join(dir, "base", resultsFileName(0, "test")), bytes);
      const sp = join(dir, "base", "stamp.json");
      const s = JSON.parse(readFileSync(sp, "utf8"));
      s.runs[0].results_sha256 = sha256Hex(bytes);
      writeFileSync(sp, JSON.stringify(s, null, 2));
    },
  });
  assert.ok(baseRootFor, "the fixture ran");
  assert.equal(r.status, 0, r.stdout);
  const o = json(r);
  assert.deepEqual(o.per_test.new_failures, [], "a1 failed at base too, b1 passed on both — once the ids agree");
  assert.equal(o.per_test.still_failing, 1);
  assert.deepEqual(o.per_test.ignored, { base: 0, head: 0 });
});

test("stamp per-test: the timed-out rules still decide first — a timed-out base under a red head keeps base-timed-out", () => {
  const r = stampPT({ baseDoc: doc([A_RED]), headDoc: doc([A_RED, PT_B_RED]), overBase: (s) => (s.runs[0].timed_out = true) });
  assert.equal(r.status, 2, r.stdout);
  assert.equal(json(r).reason_code, "base-timed-out");
});

test("★ L60 NEGATIVE CONTROL — without the stamp-path reclassification the masked case reads no-regressions again", () => {
  const dir = mkdtempSync(join(tmpdir(), "regress-spt-mut-"));
  try {
    const seen = new Set();
    const queue = ["check-regress.mjs"];
    while (queue.length) {
      const m = queue.shift();
      if (seen.has(m)) continue;
      seen.add(m);
      for (const [, from, bare] of readFileSync(join(here, m), "utf8").matchAll(
        /from "\.\/([a-z0-9-]+\.mjs)"|import "\.\/([a-z0-9-]+\.mjs)"/g
      ))
        queue.push(from ?? bare);
    }
    for (const m of seen) writeFileSync(join(dir, m), readFileSync(join(here, m)));
    const src = readFileSync(join(here, "check-regress.mjs"), "utf8");
    // 7.18.0: the reclassification is one decision, `isRegression`; the mutant makes it never fire.
    const anchor = "const isRegression = pt.cmp.new_failures.length > 0 || pt.cmp.suite_errors_added;";
    assert.ok(src.includes(anchor), "mutation anchors not found");
    writeFileSync(join(dir, "check-regress.mjs"), src.replace(anchor, "const isRegression = false;"));
    const fx = mkdtempSync(join(tmpdir(), "cr-stamp-pt-mut-"));
    try {
      writeFileSync(join(fx, "pharn.config.json"), PT_CONFIG);
      const bp = writeSide(fx, "base", { test: 1 }, JSON.stringify(doc([A_RED, PT_B_OK])));
      const hp = writeSide(fx, "head", { test: 1 }, JSON.stringify(doc([A_RED, PT_B_RED])));
      const argv = ["verdict", "--base-stamp", bp, "--head-stamp", hp, "--base", SHA];
      const mutant = spawnSync(process.execPath, [join(dir, "check-regress.mjs"), ...argv], { cwd: fx, encoding: "utf8" });
      assert.equal(JSON.parse(mutant.stdout).verdict, "no-regressions", "the mutant masks the new failure");
      const real = spawnSync(process.execPath, [CR, ...argv], { cwd: fx, encoding: "utf8" });
      assert.equal(JSON.parse(real.stdout).verdict, "regressions", "the real checker does not");
    } finally {
      rmSync(fx, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("comparePerTest: with no domain the result is the positional shape (no `ignored`); with one, only its files count", async () => {
  const { comparePerTest } = await import("./check-regress.mjs");
  const rec = (tests) => ({
    tests: tests.map(([file, title, status]) => ({ id: `${file}::${title}`, file, title, status })),
    counts: { passed: 0, failed: 0, skipped: 0 },
    suite_errors: 0,
  });
  const b = rec([A_RED, PT_B_OK]);
  const h = rec([A_RED, PT_B_RED, ["x/in.test.mjs", "z", "failed"]]);
  const plain = comparePerTest(b, h);
  assert.equal(Object.hasOwn(plain, "ignored"), false);
  assert.equal(plain.new_failures.length, 2);
  const scoped = comparePerTest(b, h, new Set(DOMAIN));
  assert.deepEqual(scoped.new_failures, [{ id: "t/b.test.mjs::b1", base: "passed" }]);
  assert.deepEqual(scoped.ignored, { base: 0, head: 1 });
  assert.deepEqual(scoped.head, { passed: 0, failed: 2, skipped: 0, suite_errors: 0 });
  assert.deepEqual(comparePerTest(b, h, new Set()).new_failures, [], "an empty domain compares nothing");
});

// ── THE WHOLE-SUITE MODE (7.18.0, head-test-single-run — CORE-89) ──────────────────────────────────────────────────────
// With testResults.test declared, /pharn-regress runs `test` at HEAD as the WHOLE suite (files [], the outside tests in
// compare_files) so /pharn-verify can reuse that one execution. Its exit then counts inside tests too.
const IN_RED = ["t/new.test.mjs", "n1", "failed"]; // a test in a file INSIDE the feature (not in compare_files)
const IN_RED_SAME_TITLE = ["t/new.test.mjs", "b1", "failed"]; // the same title as an outside test, in an inside file
const IN_OK = ["t/new.test.mjs", "n1", "passed"];
/** overHead: make the HEAD `test` run a whole-suite execution comparing `cmp`. */
const wholeSuite =
  (cmp = DOMAIN) =>
  (s) => {
    const t = s.runs.find((r) => r.id === "test");
    t.files = [];
    t.compare_files = [...cmp];
  };
/** overBase: the BASE `test` run ran nothing (an empty comparison set), as run-gates.mjs records it. */
const baseNoFiles = (s) => {
  const t = s.runs.find((r) => r.id === "test");
  Object.assign(t, { exit: 0, ran: false, reason: "no-files", files: [], results_sha256: null });
};

test("★ whole-suite (Q3): a HEAD red owned ONLY by inside tests over a green base is NOT a regression — no BASE record read", () => {
  const r = stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([A_OK, PT_B_OK, IN_RED]), overHead: wholeSuite() });
  assert.equal(r.status, 0, r.stdout);
  const o = json(r);
  assert.equal(o.verdict, "no-regressions");
  assert.deepEqual(o.regressions, []);
  assert.deepEqual(o.pre_existing, [], "green at base, so not pre_existing either");
  assert.deepEqual(o.outside_gates.test, { base: 0, head: 1 }, "the raw exits stay reported");
  assert.equal(o.per_test.head_run, "whole-suite");
  assert.equal(o.per_test.base, null, "the BASE record was not read (none exists here)");
  assert.deepEqual(o.per_test.new_failures, []);
  assert.deepEqual(o.per_test.ignored, { base: 0, head: 1 }, "the inside failure is counted as ignored");
  assert.deepEqual(o.per_test.head, { passed: 2, failed: 0, skipped: 0, suite_errors: 0 });
});

test("★ whole-suite (Q3): a HEAD red with ZERO failed tests in ANY file and no suite error is refused (L34 over the whole record)", () => {
  const r = stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([A_OK, PT_B_OK, IN_OK]), overHead: wholeSuite() });
  assert.equal(r.status, 2, r.stdout);
  const o = json(r);
  assert.equal(o.verdict, "inconclusive");
  assert.equal(o.reason_code, "per-test-unaccounted-red");
  assert.match(o.reason, /ran the whole suite/);
  assert.match(o.reason, /no failed test in any file/);
});

test("whole-suite (AC 4): an OUTSIDE test red at head and passed at base is a regression, the BASE record read", () => {
  const r = stampPT({ base: { test: 0 }, baseDoc: doc([A_OK, PT_B_OK]), headDoc: doc([A_OK, PT_B_RED, IN_RED]), overHead: wholeSuite() });
  assert.equal(r.status, 1, r.stdout);
  const o = json(r);
  assert.deepEqual(o.regressions, ["test"]);
  assert.deepEqual(o.per_test.new_failures, [{ id: "t/b.test.mjs::b1", base: "passed" }]);
  assert.deepEqual(o.per_test.base, { passed: 2, failed: 0, skipped: 0, suite_errors: 0 });
  assert.deepEqual(o.per_test.ignored, { base: 0, head: 1 });
});

test("whole-suite (AC 4): an outside test failing at BOTH sides stays pre_existing; the inside failure is ignored", () => {
  const r = stampPT({ base: { test: 1 }, baseDoc: doc([A_OK, PT_B_RED]), headDoc: doc([A_OK, PT_B_RED, IN_RED]), overHead: wholeSuite() });
  assert.equal(r.status, 0, r.stdout);
  const o = json(r);
  assert.deepEqual(o.pre_existing, ["test"]);
  assert.deepEqual(o.regressions, []);
  assert.equal(o.per_test.still_failing, 1);
});

test("whole-suite (AC 4): inside tests are ignored by FILE, never by name — an inside test titled like an outside one", () => {
  const r = stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([A_OK, PT_B_OK, IN_RED_SAME_TITLE]), overHead: wholeSuite() });
  assert.equal(json(r).verdict, "no-regressions", r.stdout);
  // Control: the same title in an OUTSIDE file is a regression.
  const c = stampPT({ base: { test: 0 }, baseDoc: doc([A_OK, PT_B_OK]), headDoc: doc([A_OK, PT_B_RED]), overHead: wholeSuite() });
  assert.equal(json(c).verdict, "regressions", c.stdout);
});

test("whole-suite (Q2): an outside failure over a base with NO record is refused, never guessed", () => {
  const r = stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([A_OK, PT_B_RED]), overHead: wholeSuite() });
  assert.equal(r.status, 2, r.stdout);
  assert.equal(json(r).reason_code, "per-test-record-refused");
  assert.match(json(r).reason, /the base record of "test" is refused/);
});

test("whole-suite (grill L107): an EMPTY comparison set — the BASE `test` ran nothing — reads its record as empty", () => {
  // Inside-only red: no regression, nothing read at base.
  let r = stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([IN_RED]), overHead: wholeSuite([]), overBase: baseNoFiles });
  assert.equal(r.status, 0, r.stdout);
  assert.deepEqual(json(r).per_test.ignored, { base: 0, head: 1 });
  // A suite error at head: no file to attribute it to, the no-files BASE reads as empty, so it is a regression (the stated
  // false RED), never a refusal for the record the BASE side never wrote.
  r = stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([IN_RED], 1), overHead: wholeSuite([]), overBase: baseNoFiles });
  assert.equal(r.status, 1, r.stdout);
  const o = json(r);
  assert.deepEqual(o.regressions, ["test"]);
  assert.deepEqual(o.per_test.base, { passed: 0, failed: 0, skipped: 0, suite_errors: 0 });
});

test("whole-suite (grill L93): a whole-suite HEAD red whose project no longer declares testResults.test is refused, never the exit table", () => {
  for (const config of [null, JSON.stringify({}), "{not json"]) {
    const r = stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([IN_RED]), config, overHead: wholeSuite() });
    assert.equal(r.status, 2, `${config}: ${r.stdout}`);
    assert.equal(json(r).reason_code, "per-test-record-refused", config);
  }
  const off = json(stampPT({ base: { test: 0 }, baseDoc: null, headDoc: doc([IN_RED]), config: null, overHead: wholeSuite() }));
  assert.match(off.reason, /no longer declares testResults\.test/);
});

test("whole-suite: a GREEN whole-suite HEAD reads no record at all (base red stays pre_existing; no per_test block)", () => {
  for (const base of [0, 1]) {
    const r = stampPT({ base: { test: base }, head: { test: 0 }, baseDoc: null, headDoc: null, overHead: wholeSuite() });
    assert.equal(r.status, 0, r.stdout);
    const o = json(r);
    assert.deepEqual(o.pre_existing, base ? ["test"] : []);
    assert.equal(Object.hasOwn(o, "per_test"), false);
  }
});

test("★ L60 NEGATIVE CONTROL (7.18.0) — with the domain taken from the run's `files` instead of compare_files, the outside regression is lost", () => {
  const dir = mkdtempSync(join(tmpdir(), "regress-ws-mut-"));
  try {
    const seen = new Set();
    const queue = ["check-regress.mjs"];
    while (queue.length) {
      const m = queue.shift();
      if (seen.has(m)) continue;
      seen.add(m);
      for (const [, from, bare] of readFileSync(join(here, m), "utf8").matchAll(
        /from "\.\/([a-z0-9-]+\.mjs)"|import "\.\/([a-z0-9-]+\.mjs)"/g
      ))
        queue.push(from ?? bare);
    }
    for (const m of seen) writeFileSync(join(dir, m), readFileSync(join(here, m)));
    const src = readFileSync(join(here, "check-regress.mjs"), "utf8");
    const anchor = "const domain = new Set(headRun.compare_files);";
    assert.ok(src.includes(anchor), "mutation anchor not found");
    writeFileSync(join(dir, "check-regress.mjs"), src.replace(anchor, "const domain = new Set(headRun.files);"));
    const fx = mkdtempSync(join(tmpdir(), "cr-ws-mut-"));
    try {
      writeFileSync(join(fx, "pharn.config.json"), PT_CONFIG);
      const bp = writeSide(fx, "base", { test: 0 }, JSON.stringify(doc([A_OK, PT_B_OK])));
      const hp = writeSide(fx, "head", { test: 1 }, JSON.stringify(doc([A_OK, PT_B_RED])), wholeSuite());
      const argv = ["verdict", "--base-stamp", bp, "--head-stamp", hp, "--base", SHA];
      const mutant = spawnSync(process.execPath, [join(dir, "check-regress.mjs"), ...argv], { cwd: fx, encoding: "utf8" });
      assert.equal(JSON.parse(mutant.stdout).verdict, "no-regressions", "the mutant compares nothing and loses the regression");
      const real = spawnSync(process.execPath, [CR, ...argv], { cwd: fx, encoding: "utf8" });
      assert.equal(JSON.parse(real.stdout).verdict, "regressions", "the real checker does not");
    } finally {
      rmSync(fx, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("per-test classification keeps pre_existing SORTED when `test` stays there beside a gate that sorts after it (7.17.0 bytes)", () => {
  // Both-red `test` with no new failure plus a red `typecheck`: the reclassification removes and re-adds `test`, so the
  // list is re-sorted — without the sort it would read ["typecheck", "test"].
  let o = json(stampPT({ base: { test: 1, typecheck: 1 }, head: { test: 1, typecheck: 1 }, baseDoc: doc([A_RED]), headDoc: doc([A_RED]) }));
  assert.deepEqual(o.pre_existing, ["test", "typecheck"], JSON.stringify(o));
  // The same in the whole-suite mode, and `regressions` stays sorted when `test` joins a red `typecheck` there.
  o = json(
    stampPT({
      base: { test: 1, typecheck: 1 },
      head: { test: 1, typecheck: 1 },
      baseDoc: doc([PT_B_RED]),
      headDoc: doc([PT_B_RED, IN_RED]),
      overHead: wholeSuite(),
    })
  );
  assert.deepEqual(o.pre_existing, ["test", "typecheck"], JSON.stringify(o));
  o = json(
    stampPT({
      base: { test: 0, typecheck: 0 },
      head: { test: 1, typecheck: 1 },
      baseDoc: doc([A_OK, PT_B_OK]),
      headDoc: doc([A_OK, PT_B_RED]),
      overHead: wholeSuite(),
    })
  );
  assert.deepEqual(o.regressions, ["test", "typecheck"], JSON.stringify(o));
});
