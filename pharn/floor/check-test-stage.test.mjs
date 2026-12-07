// pharn/floor/check-test-stage.test.mjs — the test-stage gate's suite. Every world is REAL: the shipped SPEC template
// filled and pinned by `check-spec.mjs --hash`, a mapping `check-ac-tests.mjs` accepts, and a lock written by
// `ac-tests-lock.mjs --write` / `--write-bootstrap`. Each RED reason is one mutation of a READY world (L34/L52); the
// last tests close TEST_STAGE_REASONS both ways (L36).

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { READY_TOKENS, TEST_STAGE_REASONS, evaluateTestStage, fromScopeCheck } from "./check-test-stage.mjs";
import { filesDigest } from "./ac-tests-lock.mjs";
import { buildStageList } from "./loop-closeout.mjs";
import { commandFamilyText } from "../../.dev/floor/command-family.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, "check-test-stage.mjs");
const CHECK_SPEC = join(HERE, "check-spec.mjs");
const LOCK = join(HERE, "ac-tests-lock.mjs");
const TEMPLATE = readFileSync(join(HERE, "..", "pharn-contracts", "templates", "spec-template.md"), "utf8");
const REF = spawnSync(process.execPath, [CHECK_SPEC, "--template-ref", "pharn-default"], { encoding: "utf8" }).stdout.trim();
const NAME = "demo";
const UNIT = "tests/ac/demo.unit.test.js";
const REACHED = new Set();

/** A templated (or legacy) SPEC from the shipped template, Approved and pinned by check-spec --hash. */
function specText({ kind = null, legacy = false, incident = null } = {}) {
  let t = TEMPLATE.replace(/<!--\s*pharn:guidance[\s\S]*?-->\n?/g, "")
    .replace("spec_id: <name>", `spec_id: ${NAME}`)
    .replace("<the line check-spec.mjs --resolve-template-ref prints>", REF)
    .replace("<unit | integration | e2e>", "unit")
    .replace(/<[^>\n]+>/g, "filled");
  if (legacy) t = t.replace(/^spec_template:.*\n/m, "");
  if (kind !== null) t = t.replace(/^(spec_id: .*\n)/m, `$1spec_kind: ${kind}\n`);
  if (incident !== null) t = t.replace(/^(spec_id: .*\n)/m, `$1incident: ${incident}\n`); // 7.29.0: pinned like spec_kind
  const tmp = mkdtempSync(join(tmpdir(), "cts-spec-"));
  try {
    writeFileSync(join(tmp, "SPEC.md"), t);
    const hash = spawnSync(process.execPath, [CHECK_SPEC, "--hash", join(tmp, "SPEC.md")], { encoding: "utf8" }).stdout.trim();
    return t.replace("state: Draft", "state: Approved").replace('spec_content_hash: ""', `spec_content_hash: ${hash}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
const pinOf = (spec) => spec.match(/^spec_content_hash: ([0-9a-f]{64})$/m)[1];

const acTests = (hash) =>
  [
    "---",
    `spec_id: ${NAME}`,
    `spec_content_hash: ${hash}`,
    "---",
    "",
    "## Files",
    "",
    `- \`${UNIT}\` — the test for AC-1`,
    "",
    "## Mapping",
    "",
    `- AC-1 | unit | \`${UNIT}\` | src/demo.js#reset(): void`,
    "",
  ].join("\n");
const planText = (hash, files = ["src/demo.js"]) =>
  [
    "---",
    `spec_id: ${NAME}`,
    `spec_content_hash: ${hash}`,
    "applied_lessons: none",
    "---",
    "",
    "## Files",
    "",
    ...files.map((f) => `- \`${f}\` — x`),
    "",
  ].join("\n");

const fd = (root) => join(root, "pharn", "features", NAME);
const lockPath = (root) => join(fd(root), "AC-TESTS.lock.json");
const lockCli = (root, args) => spawnSync(process.execPath, [LOCK, ...args], { cwd: root, encoding: "utf8" });

/** A READY test-first world: SPEC, PLAN, mapping, the test file, and a lock carrying a red_run bound to its files. */
function testFirst({ incident = null } = {}) {
  const root = mkdtempSync(join(tmpdir(), "cts-"));
  mkdirSync(fd(root), { recursive: true });
  const spec = specText({ incident });
  writeFileSync(join(fd(root), "SPEC.md"), spec);
  writeFileSync(join(fd(root), "PLAN.md"), planText(pinOf(spec)));
  writeFileSync(join(fd(root), "AC-TESTS.md"), acTests(pinOf(spec)));
  mkdirSync(join(root, "tests", "ac"), { recursive: true });
  writeFileSync(join(root, UNIT), 'test("AC-1: resets", async () => { await import("../../src/demo.js"); });\n');
  assert.equal(lockCli(root, ["--write", NAME]).status, 0, "fixture: --write");
  const lock = JSON.parse(readFileSync(lockPath(root), "utf8"));
  lock.red_run = {
    stamp_sha256: "a".repeat(64),
    files_sha256: filesDigest(lock.files),
    gates: [{ gate: "test", results_sha256: "b".repeat(64) }],
    acs: [{ id: "AC-1", tests: [`${UNIT}::AC-1: resets`] }],
  };
  writeFileSync(lockPath(root), JSON.stringify(lock, null, 2));
  return root;
}
function withWorld(make, fn) {
  const root = make();
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
const gate = (root, base) => evaluateTestStage({ name: NAME, cwd: root, ...(base ? { base } : {}) });
function expectRed(r, reason) {
  assert.equal(r.code, 1, JSON.stringify(r));
  assert.equal(r.reason, reason, JSON.stringify(r));
  assert.equal(r.token, `RED ${reason}`);
  REACHED.add(reason);
}

// ── test-first ───────────────────────────────────────────────────────────────────────────────────────────

test("READY test-first — the mapping holds against the current SPEC and PLAN, and the lock records a red run", () => {
  withWorld(testFirst, (root) => {
    const r = gate(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.equal(r.token, "READY test-first");
  });
});

// ── 7.29.0 (CORE-534a): a SPEC carrying `incident:` — its lock must carry the fix evidence ─────────────────────────────

test("✧ 7.29.0 an incident SPEC's lock without red_run.fix is lock-red (the gate holds the fix rule); with fix naming the id, READY", () => {
  withWorld(
    () => testFirst({ incident: "inc_1" }),
    (root) => {
      const r = gate(root);
      expectRed(r, "lock-red");
      assert.ok(
        r.child.some((l) => /records no fix-reason match/.test(l)),
        JSON.stringify(r.child)
      );
      const lock = JSON.parse(readFileSync(lockPath(root), "utf8"));
      lock.red_run.fix = { ac: "AC-1", incident: "inc_1", task_sha256: "c".repeat(64), messages_sha256: "d".repeat(64) };
      writeFileSync(lockPath(root), JSON.stringify(lock, null, 2));
      const ready = gate(root);
      assert.equal(ready.code, 0, JSON.stringify(ready));
      assert.equal(ready.token, "READY test-first");
    }
  );
});

// ── quick (6.25.0): a spec_kind: quick SPEC reads test-first, EXACTLY like a feature SPEC ───────────────

/** The same READY test-first world, over a `spec_kind: quick` SPEC (1 AC at `unit`, already within the
 *  quick bounds — no fixture change needed beyond the kind line). */
function testFirstQuick() {
  const root = mkdtempSync(join(tmpdir(), "cts-quick-"));
  mkdirSync(fd(root), { recursive: true });
  const spec = specText({ kind: "quick" });
  writeFileSync(join(fd(root), "SPEC.md"), spec);
  writeFileSync(join(fd(root), "PLAN.md"), planText(pinOf(spec)));
  writeFileSync(join(fd(root), "AC-TESTS.md"), acTests(pinOf(spec)));
  mkdirSync(join(root, "tests", "ac"), { recursive: true });
  writeFileSync(join(root, UNIT), 'test("AC-1: resets", async () => { await import("../../src/demo.js"); });\n');
  assert.equal(lockCli(root, ["--write", NAME]).status, 0, "fixture: --write");
  const lock = JSON.parse(readFileSync(lockPath(root), "utf8"));
  lock.red_run = {
    stamp_sha256: "a".repeat(64),
    files_sha256: filesDigest(lock.files),
    gates: [{ gate: "test", results_sha256: "b".repeat(64) }],
    acs: [{ id: "AC-1", tests: [`${UNIT}::AC-1: resets`] }],
  };
  writeFileSync(lockPath(root), JSON.stringify(lock, null, 2));
  return root;
}

test("READY test-first — a quick world (spec_kind: quick) reads test-first, exactly as a feature SPEC does", () => {
  withWorld(testFirstQuick, (root) => {
    const r = gate(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.equal(r.token, "READY test-first");
  });
});

test("READY test-first — a quick world ALSO satisfies --require-test-first (the loop's policy)", () => {
  withWorld(testFirstQuick, (root) => {
    const cli = spawnSync(process.execPath, [CLI, NAME, "--require-test-first"], { cwd: root, encoding: "utf8" });
    assert.equal(cli.status, 0, cli.stdout + cli.stderr);
    assert.match(cli.stdout.split("\n")[0], /^READY test-first — /);
  });
});

test("mapping-red — a PLAN edited after /pharn-test that scopes the build to the test file (item 03's bound, closed)", () => {
  withWorld(testFirst, (root) => {
    const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8");
    writeFileSync(join(fd(root), "PLAN.md"), planText(pinOf(spec), ["src/demo.js", UNIT]));
    const r = gate(root);
    expectRed(r, "mapping-red");
    assert.ok(
      r.child.some((l) => /in-plan-files/.test(l)),
      "the child's own RED line is carried as diagnosis"
    );
  });
});

test("mapping-red — the SPEC re-approved over other intent (the mapping's pin is stale)", () => {
  withWorld(testFirst, (root) => {
    const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8").replace("## Intent\n", "## Intent\n\nChanged after mapping.\n");
    writeFileSync(join(fd(root), "SPEC.md"), spec);
    expectRed(gate(root), "mapping-red");
  });
});

test("no-mapping — a templated SPEC with no AC-TESTS.md (never read as 'nothing to test' — L34)", () => {
  withWorld(testFirst, (root) => {
    rmSync(join(fd(root), "AC-TESTS.md"));
    expectRed(gate(root), "no-mapping");
  });
});

test("no-lock — /pharn-test did not run", () => {
  withWorld(testFirst, (root) => {
    rmSync(lockPath(root));
    expectRed(gate(root), "no-lock");
  });
});

test("lock-red — a lock with no red run, and a test edited after the lock (L58: the part that may not change)", () => {
  withWorld(testFirst, (root) => {
    assert.equal(lockCli(root, ["--write", NAME]).status, 0);
    const r = gate(root);
    expectRed(r, "lock-red");
    assert.ok(
      r.child.some((l) => /no red_run is recorded/.test(l)),
      JSON.stringify(r.child)
    );
  });
  withWorld(testFirst, (root) => {
    writeFileSync(join(root, UNIT), 'test("AC-1: resets", () => {}); // weakened after the red run\n');
    expectRed(gate(root), "lock-red");
  });
});

test("lock-red is NOT tripped by the build's own writes: implementation files outside the lock change freely", () => {
  withWorld(testFirst, (root) => {
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(join(root, "src", "demo.js"), "export function reset() {}\n");
    assert.equal(gate(root).token, "READY test-first", "a later loop iteration's rebuild must still pass the gate");
  });
});

test("lock-unusable — a lock that is not JSON, or not the closed shape", () => {
  withWorld(testFirst, (root) => {
    writeFileSync(lockPath(root), "{not json");
    expectRed(gate(root), "lock-unusable");
  });
});

// ── bootstrap ────────────────────────────────────────────────────────────────────────────────────────────

function bootstrap() {
  const root = mkdtempSync(join(tmpdir(), "cts-b-"));
  mkdirSync(fd(root), { recursive: true });
  writeFileSync(join(fd(root), "SPEC.md"), specText({ kind: "test-infra" }));
  assert.equal(lockCli(root, ["--write-bootstrap", NAME]).status, 0, "fixture: --write-bootstrap");
  return root;
}

test("READY bootstrap — a test-infra SPEC with a bootstrap lock (accepted here, and labelled weaker)", () => {
  withWorld(bootstrap, (root) => {
    const r = gate(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.equal(r.token, "READY bootstrap");
    assert.match(r.detail, /weaker/);
  });
});

test("6.20.0 (grill G3, REVIEW 8) — a /2 bootstrap lock still passes by its mode; a /2 test-first lock is refused for its missing pin", () => {
  withWorld(bootstrap, (root) => {
    const l = JSON.parse(readFileSync(lockPath(root), "utf8"));
    writeFileSync(lockPath(root), JSON.stringify({ ...l, schema: "ac-tests-lock/2" }));
    const r = gate(root);
    assert.equal(r.token, "READY bootstrap", JSON.stringify(r));
  });
  // a /2 TEST-FIRST lock has a red run but no pin: refused BEFORE the build (REVIEW finding 8), where re-running
  // /pharn-test is cheap — verify would otherwise fail it as test-infra-unpinned after one
  withWorld(testFirst, (root) => {
    const l = JSON.parse(readFileSync(lockPath(root), "utf8"));
    writeFileSync(lockPath(root), JSON.stringify({ ...l, schema: "ac-tests-lock/2", test_infra: null }));
    const r = gate(root);
    expectRed(r, "lock-red");
    assert.match(r.detail, /no test-infrastructure pin .* re-run \/pharn-test before the build/);
  });
});

test("bootstrap: no-lock, and lock-red when a mapping appeared", () => {
  withWorld(bootstrap, (root) => {
    rmSync(lockPath(root));
    expectRed(gate(root), "no-lock");
  });
  withWorld(bootstrap, (root) => {
    writeFileSync(join(fd(root), "AC-TESTS.md"), acTests("a".repeat(64)));
    expectRed(gate(root), "lock-red");
  });
});

test("lock-mode-mismatch (grill G1) — a test-infra SPEC beside an old test-first lock, and a feature SPEC with a bootstrap lock", () => {
  withWorld(testFirst, (root) => {
    // re-specified as test-infra and re-approved; the old test-first lock (and its red run) is still there
    const spec = specText({ kind: "test-infra" });
    writeFileSync(join(fd(root), "SPEC.md"), spec);
    const r = gate(root);
    expectRed(r, "lock-mode-mismatch");
    assert.match(r.detail, /test-first lock/);
  });
  withWorld(bootstrap, (root) => {
    const spec = specText();
    writeFileSync(join(fd(root), "SPEC.md"), spec);
    writeFileSync(join(fd(root), "PLAN.md"), planText(pinOf(spec)));
    writeFileSync(join(fd(root), "AC-TESTS.md"), acTests(pinOf(spec)));
    mkdirSync(join(root, "tests", "ac"), { recursive: true });
    writeFileSync(join(root, UNIT), "x\n");
    expectRed(gate(root), "lock-mode-mismatch");
  });
});

test("a 6.17.0 (ac-tests-lock/1) lock counts as test-first, and fails the red-run requirement (lock-red)", () => {
  withWorld(testFirst, (root) => {
    const { mode, bootstrap: b, red_run, ...rest } = JSON.parse(readFileSync(lockPath(root), "utf8"));
    assert.equal(mode, "test-first");
    assert.equal(b, null);
    assert.ok(red_run);
    // a 6.17.0 lock carried neither a red run nor the test-infrastructure pin
    writeFileSync(lockPath(root), JSON.stringify({ ...rest, schema: "ac-tests-lock/1", red_run: null, test_infra: null }));
    const r = gate(root);
    expectRed(r, "lock-red");
    assert.ok(
      r.child.some((l) => /ac-tests-lock\/1, which has no red run/.test(l)),
      JSON.stringify(r.child)
    );
  });
});

// ── the contract's scope (7.37.0, CORE-539): a PLAN edited after /pharn-test stops the build ───────────────────────────

const SETTER_SRC = join(HERE, "..", "..", ".claude", "hooks", "set-writes-scope.cjs");
const CONTRACT_CLI = join(HERE, "spec-contract.mjs");
const contractPath = (root) => join(fd(root), "spec-contract.json");
const exclusions = (items) => ["### Explicitly not touched", "", ...items.map((i) => `- \`${i}\` — kept`), ""].join("\n");
const replan = (root, files, excluded = ["docs/**"]) => {
  const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8");
  writeFileSync(join(fd(root), "PLAN.md"), `${planText(pinOf(spec), files)}\n${exclusions(excluded)}`);
};

/** A world whose contract carries a scope: the setter copied under the root, the plan's files and exclusions given, then
 *  `spec-contract.mjs --complete` run exactly as /pharn-test Step 6b (or Step B) runs it. */
function scoped(make, { files = ["src/demo.js", "src/b.js"], excluded = ["docs/**"] } = {}) {
  return () => {
    const root = make();
    mkdirSync(join(root, ".claude", "hooks"), { recursive: true });
    cpSync(SETTER_SRC, join(root, ".claude", "hooks", "set-writes-scope.cjs"));
    replan(root, files, excluded);
    const r = spawnSync(process.execPath, [CONTRACT_CLI, "--complete", NAME], { cwd: root, encoding: "utf8" });
    assert.equal(r.status, 0, `fixture: --complete: ${r.stdout}`);
    assert.ok(JSON.parse(readFileSync(contractPath(root), "utf8")).scope, "fixture: the contract carries a scope");
    return root;
  };
}

test("READY test-first with a scoped contract — the scope check runs and its GREEN line joins the diagnosis", () => {
  withWorld(scoped(testFirst), (root) => {
    const r = gate(root);
    assert.equal(r.token, "READY test-first", JSON.stringify(r));
    assert.ok(
      r.child.some((l) => /^GREEN — .*spec-contract\.json: the scope \(\d+ allowed, 1 forbidden\) matches/.test(l)),
      r.child.join("\n")
    );
  });
});

test("contract-scope-changed — `## Files` edited after /pharn-test (one path added, one removed): the build stops, naming both (CORE-539 AC 2)", () => {
  withWorld(scoped(testFirst), (root) => {
    replan(root, ["src/demo.js", "src/c.js"]);
    const r = gate(root);
    expectRed(r, "contract-scope-changed");
    assert.match(r.detail, /differ from, or no longer derive/);
    assert.match(
      r.child.join("\n"),
      /RED — scope-changed: scope\.allowed — the PLAN now yields "src\/c\.js", which the contract lacks; the contract lists "src\/b\.js", which the PLAN no longer yields/
    );
    const cli = spawnSync(process.execPath, [CLI, NAME], { cwd: root, encoding: "utf8" });
    assert.equal(cli.status, 1, cli.stdout);
    assert.match(cli.stdout, /^RED contract-scope-changed — /);
  });
});

test("contract-scope-changed — the exclusion list edited, or made unreadable, after /pharn-test", () => {
  withWorld(scoped(testFirst), (root) => {
    replan(root, ["src/demo.js", "src/b.js"], ["docs/**", "vendor/**"]);
    const r = gate(root);
    expectRed(r, "contract-scope-changed");
    assert.match(r.child.join("\n"), /scope\.forbidden — the PLAN now yields "vendor\/\*\*"/);
  });
  withWorld(scoped(testFirst), (root) => {
    // prose between two excluded items: the derivation itself refuses — still the scope's RED, never a READY
    const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8");
    writeFileSync(
      join(fd(root), "PLAN.md"),
      `${planText(pinOf(spec), ["src/demo.js", "src/b.js"])}\n### Explicitly not touched\n\n- \`docs/**\` — kept\nAlso:\n- \`vendor/**\` — kept\n`
    );
    const r = gate(root);
    expectRed(r, "contract-scope-changed");
    assert.match(r.child.join("\n"), /RED — exclusions-unusable: .*line \d+ reads "Also:"/);
  });
});

test("READY bootstrap with a scoped contract; a PLAN edit then stops it too", () => {
  withWorld(scoped(bootstrap, { files: ["test/setup.js"] }), (root) => {
    const c = JSON.parse(readFileSync(contractPath(root), "utf8"));
    assert.equal(Object.hasOwn(c, "tests"), false, "a bootstrap contract carries no tests");
    assert.equal(gate(root).token, "READY bootstrap");
    replan(root, ["test/setup.js", "test/other.js"]);
    expectRed(gate(root), "contract-scope-changed");
  });
});

test("CORE-539 AC 3 — a lock and no contract, or a 7.36.0 contract without a scope, still read READY", () => {
  withWorld(testFirst, (root) => {
    assert.equal(gate(root).token, "READY test-first", "no contract at all");
  });
  withWorld(scoped(testFirst), (root) => {
    const c = JSON.parse(readFileSync(contractPath(root), "utf8"));
    delete c.scope;
    writeFileSync(contractPath(root), `${JSON.stringify(c, null, 2)}\n`);
    replan(root, ["src/demo.js", "src/c.js"]);
    const r = gate(root);
    assert.equal(r.token, "READY test-first", JSON.stringify(r));
    assert.ok(
      r.child.some((l) => /NOT-APPLICABLE — no-scope/.test(l)),
      r.child.join("\n")
    );
  });
});

test("contract-unusable — a contract that is not JSON, or a scope the root cannot re-derive (no setter)", () => {
  withWorld(scoped(testFirst), (root) => {
    writeFileSync(contractPath(root), "{");
    expectRed(gate(root), "contract-unusable");
  });
  withWorld(scoped(testFirst), (root) => {
    rmSync(join(root, ".claude"), { recursive: true });
    const r = gate(root);
    expectRed(r, "contract-unusable");
    assert.match(r.child.join("\n"), /no-setter/);
  });
});

// ── legacy, and an unusable SPEC ─────────────────────────────────────────────────────────────────────────

function legacy() {
  const root = mkdtempSync(join(tmpdir(), "cts-l-"));
  mkdirSync(fd(root), { recursive: true });
  writeFileSync(join(fd(root), "SPEC.md"), specText({ legacy: true }));
  return root;
}

test("NOT-APPLICABLE legacy-spec — no spec_template, no AC ids, nothing to test first", () => {
  withWorld(legacy, (root) => {
    const r = gate(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.equal(r.token, "NOT-APPLICABLE legacy-spec");
  });
});

test("legacy-with-mapping — a legacy SPEC beside an AC-TESTS.md or a lock (the key was removed after mapping)", () => {
  for (const file of ["AC-TESTS.md", "AC-TESTS.lock.json"]) {
    withWorld(legacy, (root) => {
      writeFileSync(join(fd(root), file), "x");
      const r = gate(root);
      expectRed(r, "legacy-with-mapping");
      assert.match(r.detail, new RegExp(file.replaceAll(".", "\\.")));
    });
  }
});

test("spec-unusable — no SPEC.md, or an invalid spec_kind", () => {
  withWorld(testFirst, (root) => {
    rmSync(join(fd(root), "SPEC.md"));
    expectRed(gate(root), "spec-unusable");
  });
  withWorld(testFirst, (root) => {
    const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8").replace(/^(spec_id: .*\n)/m, "$1spec_kind: library\n");
    writeFileSync(join(fd(root), "SPEC.md"), spec);
    expectRed(gate(root), "spec-unusable");
  });
});

// ── --require-test-first (the loop's policy, REVIEW finding 2) and an absolute --base (finding 1) ─────────────

test("--require-test-first: READY test-first still passes; READY bootstrap and NOT-APPLICABLE become RED mode-not-allowed", () => {
  withWorld(testFirst, (root) => {
    assert.equal(evaluateTestStage({ name: NAME, cwd: root, requireTestFirst: true }).token, "READY test-first");
  });
  for (const make of [bootstrap, legacy]) {
    withWorld(make, (root) => {
      assert.equal(evaluateTestStage({ name: NAME, cwd: root }).code, 0, "control: a pass without the flag");
      const r = evaluateTestStage({ name: NAME, cwd: root, requireTestFirst: true });
      expectRed(r, "mode-not-allowed");
      assert.match(r.detail, /the gate read (READY bootstrap|NOT-APPLICABLE legacy-spec)/);
    });
  }
  withWorld(legacy, (root) => {
    const cli = spawnSync(process.execPath, [CLI, NAME, "--require-test-first"], { cwd: root, encoding: "utf8" });
    assert.equal(cli.status, 1, cli.stdout);
    assert.match(cli.stdout, /^RED mode-not-allowed — /);
  });
});

test("an ABSOLUTE --base resolves as itself, never re-rooted under cwd (a stray lock beside a legacy SPEC is still RED)", () => {
  withWorld(legacy, (root) => {
    writeFileSync(lockPath(root), "x");
    const abs = join(root, "pharn", "features");
    expectRed(evaluateTestStage({ name: NAME, base: abs, cwd: root }), "legacy-with-mapping");
    const cli = spawnSync(process.execPath, [CLI, NAME, "--base", abs], { cwd: root, encoding: "utf8" });
    assert.equal(cli.status, 1, cli.stdout);
  });
});

// ── the CLI, --base, cwd ─────────────────────────────────────────────────────────────────────────────────

test("CLI: the first line is the closed token, the child's lines follow indented; exit codes 0 / 1 / 2", () => {
  withWorld(testFirst, (root) => {
    const ok = spawnSync(process.execPath, [CLI, NAME], { cwd: root, encoding: "utf8" });
    assert.equal(ok.status, 0, ok.stdout);
    assert.match(ok.stdout.split("\n")[0], /^READY test-first — /);
    rmSync(lockPath(root));
    const red = spawnSync(process.execPath, [CLI, NAME], { cwd: root, encoding: "utf8" });
    assert.equal(red.status, 1);
    assert.match(red.stdout.split("\n")[0], /^RED no-lock — /);
    for (const args of [
      [],
      ["Bad Name"],
      [NAME, "extra"],
      [NAME, "--base"],
      ["--base", "x"],
      [NAME, "--base", "--x"],
      [NAME, "--require-test-first", "x"],
    ]) {
      assert.equal(spawnSync(process.execPath, [CLI, ...args], { cwd: root, encoding: "utf8" }).status, 2, JSON.stringify(args));
    }
  });
});

test("--base is passed through to the lock script, and children run in `cwd` (test paths resolve there)", () => {
  withWorld(testFirst, (root) => {
    // move the feature under another base; the lock records its mapping path, so rewrite it through --write
    const other = join(root, "specs");
    mkdirSync(other, { recursive: true });
    spawnSync("mv", [fd(root), join(other, NAME)]);
    const lock = JSON.parse(readFileSync(join(other, NAME, "AC-TESTS.lock.json"), "utf8"));
    assert.equal(lockCli(root, ["--write", NAME, "--base", "specs"]).status, 0);
    const fresh = JSON.parse(readFileSync(join(other, NAME, "AC-TESTS.lock.json"), "utf8"));
    fresh.red_run = { ...lock.red_run, files_sha256: filesDigest(fresh.files) };
    writeFileSync(join(other, NAME, "AC-TESTS.lock.json"), JSON.stringify(fresh));
    assert.equal(evaluateTestStage({ name: NAME, base: "specs", cwd: root }).token, "READY test-first");
    const cli = spawnSync(process.execPath, [CLI, NAME, "--base", "specs"], { cwd: root, encoding: "utf8" });
    assert.equal(cli.status, 0, cli.stdout);
    // from ANOTHER cwd the same feature is not found — the root is the caller's to name
    assert.notEqual(evaluateTestStage({ name: NAME, base: "specs", cwd: tmpdir() }).code, 0);
  });
});

test("an invalid name is unusable (exit 2), never a verdict", () => {
  assert.equal(evaluateTestStage({ name: "../x", cwd: tmpdir() }).code, 2);
  assert.equal(evaluateTestStage({ name: undefined, cwd: tmpdir() }).code, 2);
});

// ── ★ WIRING (L45): the three commands' pinned lines, EXECUTED ─────────────────────────────────────────

const COMMANDS = join(HERE, "..", "..", ".claude", "commands");
// A command's text is its file plus its parts (6.32.0, `.dev/floor/command-family.mjs`); a command with none reads as its file.
const fenced = (file) =>
  [...commandFamilyText(COMMANDS, file).matchAll(/```bash\n([\s\S]*?)```/g)].flatMap((m) =>
    m[1]
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
  );
const GATE_LINE = /^node pharn\/floor\/check-test-stage\.mjs <name>$/;
const sh = (dir, line) => spawnSync("sh", ["-c", line.replaceAll("<name>", NAME)], { cwd: dir, encoding: "utf8" });

test("★ WIRING — /pharn-build, /pharn-ship and /pharn-loop (with --require-test-first) each pin the gate once; it runs as documented", () => {
  for (const [file, re] of [
    ["pharn-build.md", GATE_LINE],
    ["pharn-ship.md", GATE_LINE],
    ["pharn-loop.md", /^node pharn\/floor\/check-test-stage\.mjs <name> --require-test-first$/],
  ]) {
    const hits = fenced(file).filter((l) => re.test(l));
    assert.equal(hits.length, 1, `${file} must pin its check-test-stage line exactly once, found ${hits.length}`);
    withWorld(testFirst, (root) => {
      execFileSync("cp", ["-R", HERE, join(root, "pharn", "floor")]);
      assert.equal(sh(root, hits[0]).status, 0, `${file}: the pinned line on a READY world`);
      rmSync(lockPath(root));
      const red = sh(root, hits[0]);
      assert.equal(red.status, 1, `${file}: the pinned line on a world without a lock`);
      assert.match(red.stdout, /^RED no-lock — /);
    });
  }
});

test("★ WIRING — /pharn-build runs the gate BEFORE its scope setter and anchor (grill G10)", () => {
  const lines = fenced("pharn-build.md");
  const gateAt = lines.findIndex((l) => GATE_LINE.test(l));
  const setterAt = lines.findIndex((l) => /set-writes-scope\.cjs --from-plan/.test(l));
  const anchorAt = lines.findIndex((l) => /reconcile-baseline\.mjs --anchor/.test(l));
  assert.ok(gateAt >= 0 && setterAt >= 0 && anchorAt >= 0, "non-vacuity: all three lines are pinned");
  assert.ok(
    gateAt < setterAt && gateAt < anchorAt,
    `the gate (${gateAt}) must precede the setter (${setterAt}) and the anchor (${anchorAt})`
  );
});

test("★ WIRING — /pharn-loop's pinned S12 preflight line is the checker's, and it exits 1 with the closed line LAST", () => {
  const hits = fenced("pharn-loop.md").filter((l) => /check-red-run\.mjs --preflight/.test(l));
  assert.equal(hits.length, 1, `pharn-loop.md must pin the preflight exactly once, found ${hits.length}`);
  assert.equal(
    hits[0],
    "node pharn/floor/check-red-run.mjs --preflight --ac-tests pharn/features/<name>/AC-TESTS.md --discover package.json --root ."
  );
  withWorld(testFirst, (root) => {
    execFileSync("cp", ["-R", HERE, join(root, "pharn", "floor")]);
    const r = sh(root, hits[0]); // no package.json: the no-runner case
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout.trim().split("\n").at(-1), /^blocked: no-test-runner — AC-1 \(unit\); suggested: /);
  });
});

// Since 6.44.0 the builder runs inside /pharn-loop's closeout (pharn/floor/loop-closeout.mjs `buildStageList`), so the
// function the closeout calls is what is EXECUTED here; the close part carries no builder block any more.
test("★ WIRING — /pharn-loop's Step 6c staging builder, EXECUTED: stages the lock and its pinned tests, exits 4 on a missing or ignored one", () => {
  assert.doesNotMatch(commandFamilyText(COMMANDS, "pharn-loop.md"), /node -e '\n/, "no inline builder block remains in the command");
  const repo = mkdtempSync(join(tmpdir(), "cts-6c-"));
  try {
    const git = (...a) => execFileSync("git", a, { cwd: repo, stdio: "pipe" });
    git("init", "-q", ".");
    git("config", "user.email", "t@t");
    git("config", "user.name", "t");
    mkdirSync(join(repo, "pharn", ".run"), { recursive: true });
    mkdirSync(join(repo, "pharn", "features", NAME), { recursive: true });
    mkdirSync(join(repo, "tests", "ac"), { recursive: true });
    mkdirSync(join(repo, "src"), { recursive: true });
    writeFileSync(join(repo, ".gitignore"), "pharn/.run/\nsrc/ignored.js\ntests/ac/ignored.test.js\n");
    writeFileSync(join(repo, "src", "a.js"), "a\n");
    writeFileSync(join(repo, "src", "ignored.js"), "i\n");
    writeFileSync(join(repo, UNIT), "t\n");
    writeFileSync(join(repo, "pharn", "features", NAME, "SPEC.md"), "s\n");
    git("add", "-A");
    git("commit", "-qm", "init");
    writeFileSync(
      join(repo, "pharn", ".run", "writes-scope.json"),
      JSON.stringify({ set_by: `pharn/features/${NAME}/PLAN.md`, scope: ["src/a.js", "src/ignored.js"] })
    );
    const lock = (path) =>
      writeFileSync(join(repo, "pharn", "features", NAME, "AC-TESTS.lock.json"), JSON.stringify({ files: [{ path, sha256: "x" }] }));
    const run = () => {
      const prev = process.cwd();
      process.chdir(repo);
      try {
        const r = buildStageList(NAME);
        return { status: r.code, paths: r.paths, stderr: r.detail ?? "" };
      } finally {
        process.chdir(prev);
      }
    };
    lock(UNIT);
    const ok = run();
    assert.equal(ok.status, 0, ok.stderr);
    const staged = ok.paths;
    for (const p of ["src/a.js", `pharn/features/${NAME}/AC-TESTS.lock.json`, UNIT])
      assert.ok(staged.includes(p), `${p} staged: ${staged}`);
    assert.ok(!staged.includes("src/ignored.js"), "an ignored PLAN path is dropped — the filter works without GIT_LITERAL_PATHSPECS");
    lock("tests/ac/missing.test.js");
    assert.equal(run().status, 4, "a pinned test that is not on disk refuses the commit");
    writeFileSync(join(repo, "tests", "ac", "ignored.test.js"), "i\n");
    lock("tests/ac/ignored.test.js");
    assert.equal(run().status, 4, "a pinned test that git ignores refuses the commit (the lock would not verify on a clone)");
    lock(UNIT);
    writeFileSync(join(repo, ".gitignore"), "pharn/.run/\nsrc/ignored.js\ntests/ac/ignored.test.js\npharn/features/*/AC-TESTS.lock.json\n");
    assert.equal(run().status, 4, "an ignored LOCK refuses the commit too (REVIEW finding 7)");
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

// ── a CRASHED child is unusable, never its RED (6.20.6, 2026-09-24 review finding 2) ─────────────────────────────────

/** The product floor (no tests, no fixtures) with pharn-contracts beside it, copied so ONE module can be broken. */
function floorCopy() {
  const dir = mkdtempSync(join(tmpdir(), "cts-floor-"));
  cpSync(HERE, join(dir, "pharn", "floor"), {
    recursive: true,
    filter: (src) => !src.endsWith(".test.mjs") && !src.includes("test-fixtures"),
  });
  cpSync(join(HERE, "..", "pharn-contracts"), join(dir, "pharn", "pharn-contracts"), { recursive: true });
  return dir;
}
/** Replace ONE exact source anchor in a copied module; a missing anchor fails loudly (the source moved on). */
function inject(file, anchor, replacement) {
  const src = readFileSync(file, "utf8");
  assert.equal(src.split(anchor).length, 2, `the anchor must occur exactly once in ${file}`);
  writeFileSync(file, src.replace(anchor, replacement));
}
// The lock cases break a module ONLY the lock child loads (red-run-core.mjs): since 6.21.0 check-ac-tests.mjs imports
// ac-test-infra-core.mjs too, so breaking that one crashes the mapping child's `--spec` call first — the fourth case,
// whose first line names that call instead (still UNUSABLE, exit 2, never a RED). An optional fourth element is the
// expected first line when it is not the crashed-child line.
const CRASHES = [
  [
    "the lock child's dependency throws at load",
    "ac-tests-lock.mjs",
    (f) => appendFileSync(join(f, "red-run-core.mjs"), "\nthrow new Error('simulated module-load failure');\n"),
  ],
  ["the lock child's dependency is missing", "ac-tests-lock.mjs", (f) => unlinkSync(join(f, "red-run-core.mjs"))],
  [
    "the mapping child throws at run time (after its --spec answer)",
    "check-ac-tests.mjs",
    (f) =>
      inject(
        join(f, "check-ac-tests.mjs"),
        "const { findings, notes } = checkMapping(",
        "throw new Error('simulated crash'); const { findings, notes } = checkMapping("
      ),
  ],
  [
    "a dependency BOTH children load throws at load (ac-test-infra-core.mjs, shared since 6.21.0)",
    "check-ac-tests.mjs",
    (f) => appendFileSync(join(f, "ac-test-infra-core.mjs"), "\nthrow new Error('simulated module-load failure');\n"),
    /^UNUSABLE — check-ac-tests\.mjs --spec exited 1/,
  ],
];

test("a CRASHED child (exit 1 with no RED line) is UNUSABLE, exit 2 — never read as its RED (lock AND mapping branch)", () => {
  withWorld(testFirst, (root) => {
    const run = (copy) =>
      spawnSync(process.execPath, [join(copy, "pharn", "floor", "check-test-stage.mjs"), NAME, "--require-test-first"], {
        cwd: root,
        encoding: "utf8",
      });
    const intact = floorCopy();
    try {
      const ok = run(intact);
      assert.equal(ok.status, 0, `control: the intact copy passes the same world: ${ok.stdout}`);
      assert.match(ok.stdout.split("\n")[0], /^READY test-first — /);
    } finally {
      rmSync(intact, { recursive: true, force: true });
    }
    for (const [label, child, breakIt, expected] of CRASHES) {
      const copy = floorCopy();
      try {
        breakIt(join(copy, "pharn", "floor"));
        const r = run(copy);
        assert.equal(r.status, 2, `${label}: ${r.stdout}`);
        const first = r.stdout.split("\n")[0];
        assert.match(
          first,
          expected ?? new RegExp(`^UNUSABLE — ${child.replace(".", "\\.")} exited 1 without its closing RED line`),
          label
        );
        assert.doesNotMatch(first, /^RED /, label);
      } finally {
        rmSync(copy, { recursive: true, force: true });
      }
    }
  });
});

test("7.37.0 — the scope child crashing (exit 1, no RED line) or exiting off its contract is UNUSABLE, exit 2 — never READY", () => {
  withWorld(testFirst, (root) => {
    const anchor = 'export const SCHEMA = "spec-contract/1";';
    const cases = [
      [
        "throws at load",
        (f) => inject(join(f, "spec-contract.mjs"), anchor, `throw new Error("simulated");\n${anchor}`),
        /^UNUSABLE — spec-contract\.mjs exited 1 without its closing RED line/,
      ],
      [
        "exits 5",
        (f) => inject(join(f, "spec-contract.mjs"), anchor, `process.exit(5);\n${anchor}`),
        /^UNUSABLE — spec-contract\.mjs --check-scope exited 5/,
      ],
    ];
    for (const [label, breakIt, want] of cases) {
      const copy = floorCopy();
      try {
        breakIt(join(copy, "pharn", "floor"));
        const r = spawnSync(process.execPath, [join(copy, "pharn", "floor", "check-test-stage.mjs"), NAME], {
          cwd: root,
          encoding: "utf8",
        });
        assert.equal(r.status, 2, `${label}: ${r.stdout}`);
        assert.match(r.stdout.split("\n")[0], want, label);
      } finally {
        rmSync(copy, { recursive: true, force: true });
      }
    }
  });
});

test("fromScopeCheck maps every --check-scope exit, in-process: 0/3 keep the READY, 1 with or without its RED line, 2, other", () => {
  const ready = { code: 0, token: "READY test-first", reason: null, detail: "d", child: ["lock ok"] };
  const sc = (status, redLine = false) => ({ status, redLine, crashReport: false, lines: [`child ${status}`] });
  for (const s of [0, 3]) assert.deepEqual(fromScopeCheck(ready, sc(s)), { ...ready, child: ["lock ok", `child ${s}`] });
  assert.deepEqual(fromScopeCheck({ ...ready, child: null }, sc(0)).child, ["child 0"]);
  assert.equal(fromScopeCheck(ready, sc(1, true)).token, "RED contract-scope-changed");
  assert.match(fromScopeCheck(ready, sc(1)).detail, /^spec-contract\.mjs exited 1 without its closing RED line/);
  assert.equal(fromScopeCheck(ready, sc(2)).token, "RED contract-unusable");
  const off = fromScopeCheck(ready, sc(null));
  assert.equal(off.code, 2);
  assert.match(off.detail, /^spec-contract\.mjs --check-scope exited null$/);
});

test("✧ L29 CLOSURE — every `return 1` in both shelled children prints its `RED — ` line first (what the crash rule rests on)", () => {
  let sites = 0;
  for (const child of ["check-ac-tests.mjs", "ac-tests-lock.mjs"]) {
    const lines = readFileSync(join(HERE, child), "utf8").split("\n");
    assert.doesNotMatch(lines.join("\n"), /process\.exit\(1\)|exitCode\s*=\s*1/, `${child}: an exit-1 route outside \`return 1\``);
    lines.forEach((l, i) => {
      if (!/^\s*return 1;/.test(l)) return;
      sites++;
      const before = lines.slice(Math.max(0, i - 8), i).join("\n");
      assert.match(before, /printReds\(|RED — /, `${child}:${i + 1} returns 1 without printing a RED line first`);
    });
  }
  assert.ok(sites >= 4, `the scan found the exit-1 sites (${sites})`);
});

// ── closure (L36) ───────────────────────────────────────────────────────────────────────────────────────

test("✧ L36 CLOSURE — every red(...) literal in the module is a TEST_STAGE_REASONS member; the sets are sorted", () => {
  const src = readFileSync(CLI, "utf8");
  const used = [...src.matchAll(/\bred\(\s*"([a-z-]+)"/g)].map((m) => m[1]);
  assert.ok(used.length >= TEST_STAGE_REASONS.length, "the scan found the call sites");
  for (const r of used) assert.ok(TEST_STAGE_REASONS.includes(r), r);
  assert.deepEqual([...TEST_STAGE_REASONS], [...TEST_STAGE_REASONS].sort());
  assert.deepEqual([...READY_TOKENS], [...READY_TOKENS].sort());
});

test("✧ L36 REVERSE CLOSURE — every TEST_STAGE_REASONS member was reached by a test above", () => {
  for (const r of TEST_STAGE_REASONS) assert.ok(REACHED.has(r), `${r} was never reached`);
});

// ── 6.21.0 (review finding, group B): the test infrastructure /pharn-test pins, end to end ─────────────────────────
// Its own describe block, appended, so a parallel edit of the tests above rebases trivially. The review's repro: a
// PLAN naming `vite.config.ts` passed every plan-time check, /pharn-test pinned the config, and the build's in-scope
// edit then made this gate `lock-red` (and /pharn-verify `test-infra-changed`, /pharn-loop S13) with no path to green.
import { describe } from "node:test";

describe("6.21.0 — the test-infrastructure pin reaches the gate from both ends", () => {
  test("a PLAN naming a root runner config is RED mapping-red BEFORE any build could edit it (test-infra-in-plan)", () => {
    withWorld(testFirst, (root) => {
      const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8");
      writeFileSync(join(fd(root), "PLAN.md"), planText(pinOf(spec), ["src/demo.js", "vite.config.ts"]));
      const r = gate(root);
      expectRed(r, "mapping-red");
      assert.ok(
        r.child.some((l) => /test-infra-in-plan/.test(l)),
        JSON.stringify(r.child)
      );
    });
  });

  test("a runner config appearing after the lock — lowercase or a case variant — is RED lock-red (the pin holds both)", () => {
    for (const name of ["vite.config.ts", "Vitest.config.ts"]) {
      withWorld(testFirst, (root) => {
        assert.equal(gate(root).token, "READY test-first", "precondition");
        writeFileSync(join(root, name), "export default { test: { passWithNoTests: true } }\n");
        const r = gate(root);
        expectRed(r, "lock-red");
        assert.ok(
          r.child.some((l) => l.includes(`${name}: a runner config was added`)),
          JSON.stringify(r.child)
        );
      });
    }
  });

  test("a PLAN naming package.json keeps READY — the manifest is an advisory NOTE, never a RED", () => {
    withWorld(testFirst, (root) => {
      const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8");
      writeFileSync(join(fd(root), "PLAN.md"), planText(pinOf(spec), ["src/demo.js", "package.json"]));
      const r = gate(root);
      assert.equal(r.code, 0, JSON.stringify(r));
      assert.equal(r.token, "READY test-first");
    });
  });
});

// ── 6.31.0 (H2): the gate the build reads first refuses a PLAN scoped to the lock, and a /3 lock the tree outgrew ─────
describe("6.31.0 — the build can be scoped to neither the lock nor what the gates run; a /3 lock is judged honestly", () => {
  test("a PLAN naming this feature's lock (or AC-TESTS.md) is RED mapping-red BEFORE any build could rewrite it (ac-artifact-in-plan)", () => {
    for (const entry of [`pharn/features/${NAME}/AC-TESTS.lock.json`, `pharn/features/${NAME}/AC-TESTS.md`]) {
      withWorld(testFirst, (root) => {
        const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8");
        writeFileSync(join(fd(root), "PLAN.md"), planText(pinOf(spec), ["src/demo.js", entry]));
        const r = gate(root);
        expectRed(r, "mapping-red");
        assert.ok(
          r.child.some((l) => /ac-artifact-in-plan/.test(l)),
          JSON.stringify(r.child)
        );
      });
    }
  });

  /** Rewrite the world's lock as a /3 lock (its red run kept), then give the `test` gate a script that names a file. */
  const toV3 = (root) => {
    const lock = JSON.parse(readFileSync(lockPath(root), "utf8"));
    const { levels, gates, configs } = lock.test_infra;
    writeFileSync(lockPath(root), JSON.stringify({ ...lock, schema: "ac-tests-lock/3", test_infra: { levels, gates, configs } }, null, 2));
  };

  test("a /3 lock over a tree with nothing only /4 pins stays READY; one whose gate now runs an unpinned file is lock-red", () => {
    withWorld(testFirst, (root) => {
      toV3(root);
      const ok = gate(root);
      assert.equal(ok.token, "READY test-first", JSON.stringify(ok));
    });
    withWorld(testFirst, (root) => {
      // the world has no package.json: add one whose `test` script names a runner file, and re-pin it as /3 would have
      writeFileSync(join(root, "package.json"), JSON.stringify({ scripts: { test: "node tools/run.mjs" } }));
      mkdirSync(join(root, "tools"), { recursive: true });
      writeFileSync(join(root, "tools", "run.mjs"), "// runs the tests\n");
      const lock = JSON.parse(readFileSync(lockPath(root), "utf8"));
      assert.equal(lockCli(root, ["--write", NAME]).status, 0, "fixture: re-pin");
      const fresh = JSON.parse(readFileSync(lockPath(root), "utf8"));
      writeFileSync(lockPath(root), JSON.stringify({ ...fresh, red_run: lock.red_run }, null, 2));
      assert.equal(gate(root).token, "READY test-first", "control: the /4 lock over that tree holds");
      toV3(root);
      const r = gate(root);
      expectRed(r, "lock-red");
      assert.ok(
        r.child.some((l) => l.includes("test infrastructure unpinned — tools/run.mjs: a level gate's script names it")),
        JSON.stringify(r.child)
      );
    });
  });
});

// ── 6.21.1 — a crash one level BELOW a child is UNUSABLE too (the `nested-child-crash` follow-up) ────────────────────
// Appended as one block. Each child reads the checker IT shells as a verdict and reports that checker's crash as exit 2
// with `UNUSABLE child-crashed — …` first; the gate reads that as UNUSABLE, never as `mapping-red` / `lock-red` /
// `lock-unusable`. The L40 controls: the same grandchild exiting 1 WITH its RED line is still the child's RED.

const GRANDCHILD_CRASHES = [
  {
    label: "check-plan-spec-agree.mjs throws only over AC-TESTS.md (the input-dependent case check-loop-fresh cannot pre-empt)",
    world: testFirst,
    breakIt: (f) =>
      inject(
        join(f, "check-plan-spec-agree.mjs"),
        "function main() {",
        'function main() {\n  if (String(process.argv[2]).endsWith("AC-TESTS.md")) throw new Error("simulated crash");'
      ),
    child: "check-ac-tests.mjs",
  },
  {
    label: "check-plan-spec-agree.mjs is missing",
    world: testFirst,
    breakIt: (f) => unlinkSync(join(f, "check-plan-spec-agree.mjs")),
    child: "check-ac-tests.mjs",
  },
  {
    label: "check-spec-approved.mjs throws at load under a bootstrap lock",
    world: bootstrap,
    breakIt: (f) => writeFileSync(join(f, "check-spec-approved.mjs"), 'throw new Error("simulated module-load failure");\n'),
    child: "ac-tests-lock.mjs",
  },
];

test("6.21.1 — a crashed GRANDCHILD is UNUSABLE, exit 2 — never the child's RED (the mapping AND the lock branch)", () => {
  for (const { label, world, breakIt, child } of GRANDCHILD_CRASHES) {
    withWorld(world, (root) => {
      const run = (copy) =>
        spawnSync(process.execPath, [join(copy, "pharn", "floor", "check-test-stage.mjs"), NAME], { cwd: root, encoding: "utf8" });
      const intact = floorCopy();
      try {
        assert.equal(run(intact).status, 0, `${label}: control — the intact copy passes the same world`);
      } finally {
        rmSync(intact, { recursive: true, force: true });
      }
      const copy = floorCopy();
      try {
        breakIt(join(copy, "pharn", "floor"));
        const r = run(copy);
        assert.equal(r.status, 2, `${label}: ${r.stdout}`);
        const [first, ...rest] = r.stdout.split("\n");
        assert.match(first, new RegExp(`^UNUSABLE — ${child.replace(".", "\\.")} reports that a checker it shells crashed`), label);
        assert.ok(
          rest.some((l) => /^ {2}UNUSABLE child-crashed — /.test(l)),
          `${label}: the child's report follows, indented`
        );
        assert.doesNotMatch(first, /^RED /, label);
      } finally {
        rmSync(copy, { recursive: true, force: true });
      }
    });
  }
});

test("6.21.1 control (L40) — the grandchild exiting 1 WITH its RED line is still the child's RED: mapping-red, lock-red", () => {
  withWorld(testFirst, (root) => {
    // a stale pin in AC-TESTS.md: check-plan-spec-agree REDs it with its line
    const text = readFileSync(join(fd(root), "AC-TESTS.md"), "utf8");
    writeFileSync(
      join(fd(root), "AC-TESTS.md"),
      text.replace(/^spec_content_hash: [0-9a-f]{64}$/m, `spec_content_hash: ${"0".repeat(64)}`)
    );
    const r = gate(root);
    expectRed(r, "mapping-red");
    assert.ok(
      r.child.some((l) => /RED — pin: /.test(l)),
      JSON.stringify(r.child)
    );
  });
  withWorld(bootstrap, (root) => {
    // a SPEC edited after approval: check-spec-approved REDs the drift with its line; the lock's recorded pin still agrees
    const spec = readFileSync(join(fd(root), "SPEC.md"), "utf8");
    writeFileSync(join(fd(root), "SPEC.md"), `${spec}\nedited after approval\n`);
    const r = gate(root);
    expectRed(r, "lock-red");
    assert.ok(
      r.child.some((l) => /is not an Approved, un-drifted SPEC/.test(l)),
      JSON.stringify(r.child)
    );
  });
});

test("6.21.1 — only exit 2 WITH the token FIRST is a crash report: every other exit 2 keeps its RED (lock-unusable, mapping-red)", () => {
  withWorld(testFirst, (root) => {
    writeFileSync(lockPath(root), "{ not json");
    expectRed(gate(root), "lock-unusable");
  });
  withWorld(testFirst, (root) => {
    unlinkSync(join(fd(root), "PLAN.md"));
    expectRed(gate(root), "mapping-red");
  });
});
