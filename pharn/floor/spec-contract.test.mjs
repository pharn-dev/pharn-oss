// pharn/floor/spec-contract.test.mjs — the spec-contract writer/checker's suite. Every world is REAL: the shipped SPEC
// template filled and pinned by `check-spec.mjs --hash`, a mapping, and a lock written by `ac-tests-lock.mjs --write`
// (or `--write-bootstrap`) with a recorded red run. Each RED kind is one mutation of a complete world (L34/L52). The
// module is called in-process (coverage); one spawn checks the CLI entry.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APPROVED_KEYS,
  CONTRACT_NAME,
  GLOB_RE,
  MAX_GLOB,
  SCHEMA,
  SCOPE_REDS,
  SETTER,
  approvedPart,
  canonicalBytes,
  checkContract,
  checkScopeContract,
  cleanString,
  completeContract,
  exclusionsOf,
  globError,
  main,
  runSetter,
  scopeContract,
  scopeDiff,
  scopePart,
  shapeError,
  shown,
  specApproval,
  startContract,
  toGlob,
} from "./spec-contract.mjs";
import { filesDigest } from "./ac-tests-lock.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..");
const CLI = join(HERE, "spec-contract.mjs");
const CHECK_SPEC = join(HERE, "check-spec.mjs");
const LOCK = join(HERE, "ac-tests-lock.mjs");
const TEMPLATE = readFileSync(join(HERE, "..", "pharn-contracts", "templates", "spec-template.md"), "utf8");
const REF = spawnSync(process.execPath, [CHECK_SPEC, "--template-ref", "pharn-default"], { encoding: "utf8" }).stdout.trim();
const NAME = "demo";
const BASE = "pharn/features";
const UNIT = "tests/ac/demo.unit.test.js";
const TEST_ID = `${UNIT}::AC-1: resets`;

/** A templated (or legacy) SPEC from the shipped template, pinned by check-spec --hash; Approved unless `draft`. */
function specText({ kind = null, legacy = false, model = false, twoAcs = false, draft = false, id = NAME } = {}) {
  let t = TEMPLATE.replace(/<!--\s*pharn:guidance[\s\S]*?-->\n?/g, "")
    .replace("spec_id: <name>", `spec_id: ${id}`)
    .replace("<the line check-spec.mjs --resolve-template-ref prints>", REF);
  if (twoAcs)
    t = t.replace(
      "  - verify: <unit | integration | e2e>\n",
      "  - verify: unit\n- **AC-2** Given filled When filled Then filled\n  - verify: unit\n"
    );
  t = t.replace("<unit | integration | e2e>", "unit").replace(/<[^>\n]+>/g, "filled");
  if (legacy) t = t.replace(/^spec_template:.*\n/m, "");
  if (kind !== null) t = t.replace(/^(spec_id: .*\n)/m, `$1spec_kind: ${kind}\n`);
  const tmp = mkdtempSync(join(tmpdir(), "scw-spec-"));
  try {
    writeFileSync(join(tmp, "SPEC.md"), t);
    const hash = spawnSync(process.execPath, [CHECK_SPEC, "--hash", join(tmp, "SPEC.md")], { encoding: "utf8" }).stdout.trim();
    const pinned = t.replace('spec_content_hash: ""', `spec_content_hash: ${hash}`);
    if (draft) return pinned;
    const approved = pinned.replace("state: Draft", "state: Approved");
    return model ? approved.replace(/^(state: Approved\n)/m, "$1approved_by: model\n") : approved;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
const pinOf = (spec) => spec.match(/^spec_content_hash: ([0-9a-f]{64})$/m)[1];

const acTests = (hash, id = NAME) =>
  [
    "---",
    `spec_id: ${id}`,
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

const fd = (root, base = BASE) => join(root, base, NAME);
const contractPath = (root, base = BASE) => join(fd(root, base), CONTRACT_NAME);
const lockPath = (root) => join(fd(root), "AC-TESTS.lock.json");
const lockCli = (root, args) => spawnSync(process.execPath, [LOCK, ...args], { cwd: root, encoding: "utf8" });
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

/** Record a red run by hand on the lock `--write` wrote: bound to its files, one test for AC-1. */
function recordRedRun(root) {
  const lock = readJson(lockPath(root));
  lock.red_run = {
    stamp_sha256: "a".repeat(64),
    files_sha256: filesDigest(lock.files),
    gates: [{ gate: "test", results_sha256: "b".repeat(64) }],
    acs: [{ id: "AC-1", tests: [TEST_ID] }],
  };
  writeFileSync(lockPath(root), JSON.stringify(lock, null, 2));
}

/** The PLAN: its `## Files` and, unless `excluded` is null, a `### Explicitly not touched` subsection. */
const planText = (files = ["src/demo.js", "app/[slug]/page.tsx"], excluded = ["docs/**", "vendor/"]) =>
  [
    "---",
    `spec_id: ${NAME}`,
    "applied_lessons: none",
    "---",
    "",
    "## Files",
    "",
    ...files.map((f) => `- \`${f}\` — x`),
    "",
    ...(excluded === null ? [] : ["### Explicitly not touched", "", ...excluded.map((f) => `- \`${f}\` — kept`), ""]),
    "## Contracts satisfied",
    "",
    "- none",
    "",
  ].join("\n");
const planPath = (root) => join(fd(root), "PLAN.md");
const writePlan = (root, text) => writeFileSync(planPath(root), text);

/** The writes-scope setter, copied under the root as an install places it (the scope shells it from there). */
function withSetter(root) {
  mkdirSync(join(root, ".claude", "hooks"), { recursive: true });
  cpSync(join(REPO, SETTER), join(root, SETTER));
}

/** A complete test-first world: SPEC, PLAN, mapping, the test file, the setter, and a lock with a recorded red run.
 *  `pinAs` writes the mapping (and so the lock) against another spec pin. No contract yet. */
function world(opts = {}) {
  const root = mkdtempSync(join(tmpdir(), "scw-"));
  mkdirSync(fd(root), { recursive: true });
  const spec = specText(opts);
  writeFileSync(join(fd(root), "SPEC.md"), spec);
  writePlan(root, planText());
  withSetter(root);
  writeFileSync(join(fd(root), "AC-TESTS.md"), acTests(opts.pinAs ?? pinOf(spec)));
  mkdirSync(join(root, "tests", "ac"), { recursive: true });
  writeFileSync(join(root, UNIT), 'test("AC-1: resets", async () => { await import("../../src/demo.js"); });\n');
  assert.equal(lockCli(root, ["--write", NAME]).status, 0, "fixture: --write");
  recordRedRun(root);
  return root;
}
/** A bootstrap world: a `spec_kind: test-infra` SPEC, its PLAN, the setter, and its bootstrap lock (no AC-TESTS.md). */
function bootstrapWorld() {
  const root = mkdtempSync(join(tmpdir(), "scw-boot-"));
  mkdirSync(fd(root), { recursive: true });
  writeFileSync(join(fd(root), "SPEC.md"), specText({ kind: "test-infra" }));
  writePlan(root, planText(["test/setup.js"], null));
  withSetter(root);
  assert.equal(lockCli(root, ["--write-bootstrap", NAME]).status, 0, "fixture: --write-bootstrap");
  return root;
}
/** A world with only a SPEC (no mapping, no lock). */
function specOnly(opts = {}) {
  const root = mkdtempSync(join(tmpdir(), "scw-spec-only-"));
  mkdirSync(fd(root, opts.base), { recursive: true });
  writeFileSync(join(fd(root, opts.base), "SPEC.md"), specText(opts));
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
const start = (root, base = BASE) => startContract(NAME, base, root);
const complete = (root) => completeContract(NAME, BASE, root);
const check = (root) => checkContract(NAME, BASE, root);
function expectRed(r, kind) {
  assert.equal(r.code, 1, JSON.stringify(r));
  assert.ok(
    r.lines.some((l) => l.startsWith(`RED — ${kind}: `)),
    `${kind} expected: ${JSON.stringify(r.lines)}`
  );
}
/** Rewrite the contract on disk through `edit`, in canonical bytes. */
function editContract(root, edit) {
  const c = readJson(contractPath(root));
  edit(c);
  writeFileSync(contractPath(root), canonicalBytes(c));
}

// ── --start: the approved part ────────────────────────────────────────────────────────────────────────────────────

test("--start writes the approved part in canonical bytes: schema, spec {id, content_hash, path}, approval.by unstated, criteria", () => {
  withWorld(specOnly, (root) => {
    const r = start(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.match(
      r.lines[0],
      /^WROTE — pharn\/features\/demo\/spec-contract\.json: the approved part \(1 criteria, approval\.by unstated\)$/
    );
    const raw = readFileSync(contractPath(root), "utf8");
    const c = JSON.parse(raw);
    assert.equal(raw, canonicalBytes(c));
    assert.deepEqual(c, {
      approval: { by: "unstated" },
      criteria: [{ id: "AC-1" }],
      schema: SCHEMA,
      spec: { content_hash: pinOf(readFileSync(join(fd(root), "SPEC.md"), "utf8")), id: NAME, path: "pharn/features/demo/SPEC.md" },
    });
    assert.deepEqual(Object.keys(c), [...APPROVED_KEYS]);
    assert.equal(shapeError(c), null);
  });
});

test("--start: `approved_by: model` yields approval.by model; two criteria are listed in AC order", () => {
  withWorld(
    () => specOnly({ model: true, twoAcs: true }),
    (root) => {
      assert.equal(start(root).code, 0);
      const c = readJson(contractPath(root));
      assert.deepEqual(c.approval, { by: "model" });
      assert.deepEqual(c.criteria, [{ id: "AC-1" }, { id: "AC-2" }]);
    }
  );
});

test("--start twice on unchanged inputs writes byte-identical files, and replaces an earlier contract", () => {
  withWorld(specOnly, (root) => {
    assert.equal(start(root).code, 0);
    const first = readFileSync(contractPath(root), "utf8");
    writeFileSync(contractPath(root), "{}\n");
    assert.equal(start(root).code, 0);
    assert.equal(readFileSync(contractPath(root), "utf8"), first);
  });
});

test("--start --base: the contract and spec.path follow the features dir", () => {
  withWorld(
    () => specOnly({ base: "custom/feats" }),
    (root) => {
      assert.equal(start(root, "custom/feats").code, 0);
      assert.equal(readJson(contractPath(root, "custom/feats")).spec.path, "custom/feats/demo/SPEC.md");
    }
  );
});

test("--start RED spec-not-approved (a Draft) and spec-id-mismatch (spec_id is not the feature's name); nothing written", () => {
  withWorld(
    () => specOnly({ draft: true }),
    (root) => {
      expectRed(start(root), "spec-not-approved");
      assert.throws(() => readFileSync(contractPath(root)), /ENOENT/);
    }
  );
  withWorld(
    () => specOnly({ id: "other" }),
    (root) => {
      expectRed(start(root), "spec-id-mismatch");
      assert.throws(() => readFileSync(contractPath(root)), /ENOENT/);
    }
  );
});

test("--start RED criteria-unusable: a templated SPEC without a single Acceptance Criteria section", () => {
  withWorld(specOnly, (root) => {
    const p = join(fd(root), "SPEC.md");
    writeFileSync(p, readFileSync(p, "utf8").replace("## Acceptance Criteria", "## Acceptance Notes"));
    expectRed(start(root), "criteria-unusable");
  });
});

test("--start: a legacy SPEC is NOT-APPLICABLE (exit 3, nothing written); an unreadable SPEC is UNUSABLE (exit 2)", () => {
  withWorld(
    () => specOnly({ legacy: true }),
    (root) => {
      const r = start(root);
      assert.equal(r.code, 3, JSON.stringify(r));
      assert.match(r.lines[0], /^NOT-APPLICABLE — .*legacy SPEC/);
      assert.throws(() => readFileSync(contractPath(root)), /ENOENT/);
    }
  );
  withWorld(specOnly, (root) => {
    unlinkSync(join(fd(root), "SPEC.md"));
    const r = start(root);
    assert.equal(r.code, 2);
    assert.match(r.lines[0], /^UNUSABLE — pharn\/features\/demo\/SPEC\.md is not readable: ENOENT$/);
  });
});

test("approvedPart: a crashed approval check is no verdict — UNUSABLE child-crashed, exit 2", () => {
  withWorld(specOnly, (root) => {
    const r = approvedPart(NAME, BASE, root, () => ({ red: null, crash: "check-spec-approved.mjs was killed" }));
    assert.equal(r.ok, false);
    assert.equal(r.code, 2);
    assert.match(r.lines[0], /^UNUSABLE child-crashed — check-spec-approved\.mjs was killed$/);
  });
});

test("specApproval: a check that exits 2 is a crash, never a RED; the real check's RED and GREEN read as such", () => {
  withWorld(specOnly, (root) => {
    const crashing = join(root, "exits-2.mjs");
    writeFileSync(crashing, "process.exit(2);\n");
    const crashed = specApproval(`${BASE}/${NAME}/SPEC.md`, root, crashing);
    assert.equal(crashed.red, null);
    assert.match(crashed.crash, /^check-spec-approved\.mjs exited 2, which its contract \(0 GREEN, 1 RED\) does not have/);
    const missing = specApproval(`${BASE}/${NAME}/MISSING.md`, root);
    assert.equal(missing.crash, null);
    assert.match(missing.red, /MISSING\.md is not an Approved, un-drifted SPEC \(check-spec-approved\.mjs exit 1\)$/);
  });
});

// ── --complete: the completed part, and the refusal ───────────────────────────────────────────────────────────────

test("--complete adds tests and pinned from the lock; its approved subset byte-equals --start's; twice is byte-identical", () => {
  withWorld(world, (root) => {
    assert.equal(start(root).code, 0);
    const started = readJson(contractPath(root));
    const r = complete(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.match(r.lines.at(-1), /^WROTE — .*: 1 criteria, 1 test\(s\), 1 pinned file\(s\), scope 4 allowed, 2 forbidden$/);
    const raw = readFileSync(contractPath(root), "utf8");
    const c = JSON.parse(raw);
    assert.equal(raw, canonicalBytes(c));
    assert.deepEqual(c.tests, [{ criterion: "AC-1", test: TEST_ID }]);
    assert.deepEqual(c.pinned, readJson(lockPath(root)).files);
    assert.equal(canonicalBytes(Object.fromEntries(APPROVED_KEYS.map((k) => [k, c[k]]))), canonicalBytes(started));
    assert.equal(complete(root).code, 0);
    assert.equal(readFileSync(contractPath(root), "utf8"), raw);
    assert.equal(check(root).code, 0);
  });
});

test("--complete RED approved-part-changed when the approved part on disk differs — the bytes stay untouched", () => {
  withWorld(world, (root) => {
    assert.equal(start(root).code, 0);
    editContract(root, (c) => (c.approval.by = "model"));
    const before = readFileSync(contractPath(root), "utf8");
    const r = complete(root);
    expectRed(r, "approved-part-changed");
    assert.match(r.lines[0], /re-run `node pharn\/floor\/spec-contract\.mjs --start demo`/);
    assert.equal(readFileSync(contractPath(root), "utf8"), before);
  });
});

test("--complete with no contract on disk (a SPEC pinned before 7.36.0) writes the whole contract, with a NOTE", () => {
  withWorld(world, (root) => {
    const r = complete(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.match(r.lines[0], /^NOTE — .* did not exist \(a SPEC pinned before 7\.36\.0\)/);
    assert.equal(check(root).code, 0);
  });
});

test("--complete: a malformed contract on disk is UNUSABLE contract-malformed, exit 2", () => {
  withWorld(world, (root) => {
    writeFileSync(contractPath(root), "{}\n");
    const r = complete(root);
    assert.equal(r.code, 2);
    assert.match(r.lines[0], /^UNUSABLE — contract-malformed: .*lacks approval, criteria, schema, spec$/);
  });
});

test("--complete over a BOOTSTRAP lock (changed in 7.37.0, was exit 3 and nothing written): the approved part and the scope, exit 0", () => {
  withWorld(bootstrapWorld, (root) => {
    assert.equal(start(root).code, 0);
    const started = readJson(contractPath(root));
    assert.equal(check(root).code, 0, "an approved-only contract over a bootstrap lock checks GREEN");
    const r = complete(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.match(r.lines[0], /^NOTE — .*BOOTSTRAP lock: no test was pinned/);
    assert.match(r.lines.at(-1), /^WROTE — .*: 1 criteria, no tests \(bootstrap\), scope 2 allowed, 0 forbidden$/);
    const c = readJson(contractPath(root));
    assert.deepEqual(c, { ...started, scope: { allowed: ["pharn/features/demo/**", "test/setup.js"], forbidden: [] } });
    assert.equal(shapeError(c), null);
    assert.equal(check(root).code, 0, "the bootstrap contract with its scope checks GREEN");
  });
});

test("--complete: no lock, or a lock that is not the closed shape, is UNUSABLE (exit 2)", () => {
  withWorld(specOnly, (root) => {
    const r = complete(root);
    assert.equal(r.code, 2);
    assert.match(r.lines.at(-1), /^UNUSABLE — .*AC-TESTS\.lock\.json is missing or not JSON: ENOENT$/);
  });
  withWorld(world, (root) => {
    writeFileSync(lockPath(root), "{}\n");
    const r = complete(root);
    assert.equal(r.code, 2);
    assert.match(r.lines.at(-1), /^UNUSABLE — .*AC-TESTS\.lock\.json: /);
  });
});

test("--complete RED lock-red: a pinned test changed, or no red run is recorded", () => {
  withWorld(world, (root) => {
    writeFileSync(join(root, UNIT), "// changed\n");
    expectRed(complete(root), "lock-red");
  });
  withWorld(world, (root) => {
    const lock = readJson(lockPath(root));
    lock.red_run = null;
    writeFileSync(lockPath(root), JSON.stringify(lock, null, 2));
    expectRed(complete(root), "lock-red");
  });
});

test("--complete RED lock-spec-mismatch: the lock pins another spec_content_hash than the SPEC's", () => {
  withWorld(
    () => world({ pinAs: "c".repeat(64) }),
    (root) => {
      const r = complete(root);
      expectRed(r, "lock-spec-mismatch");
    }
  );
});

test("--complete RED criteria-mismatch: the red run covers other criteria than the SPEC's", () => {
  withWorld(
    () => world({ twoAcs: true }),
    (root) => expectRed(complete(root), "criteria-mismatch")
  );
});

test("--complete over a legacy SPEC is NOT-APPLICABLE (exit 3)", () => {
  withWorld(
    () => specOnly({ legacy: true }),
    (root) => assert.equal(complete(root).code, 3)
  );
});

// ── --check: every RED kind is one mutation of a complete contract ─────────────────────────────────────────────────

const completed = () => {
  const root = world();
  assert.equal(start(root).code, 0);
  assert.equal(complete(root).code, 0);
  return root;
};

test("--check GREEN over a completed contract and over an approved-only one; no contract is NOT-APPLICABLE (exit 3)", () => {
  withWorld(completed, (root) => {
    const r = check(root);
    assert.equal(r.code, 0, JSON.stringify(r));
    assert.match(
      r.lines[0],
      /^GREEN — .*1 test\(s\) and 1 pinned file\(s\) match the lock; the scope \(4 allowed, 2 forbidden\) matches the PLAN\. NOTE \(P0\)/
    );
  });
  withWorld(specOnly, (root) => {
    assert.equal(check(root).code, 3);
    assert.match(check(root).lines[0], /^NOT-APPLICABLE — no-contract: /);
    assert.equal(start(root).code, 0);
    assert.match(check(root).lines[0], /the approved part only; no scope \(written before 7\.37\.0\)/);
  });
});

test("--check RED by kind — one mutation each of spec.id, spec.path, spec.content_hash, criteria, approval, tests, pinned", () => {
  const cases = [
    ["spec-id-mismatch", (c) => (c.spec.id = "other")],
    ["spec-path-mismatch", (c) => (c.spec.path = "elsewhere/SPEC.md")],
    ["hash-mismatch", (c) => (c.spec.content_hash = "d".repeat(64))],
    ["criteria-mismatch", (c) => ((c.criteria = [{ id: "AC-2" }]), (c.tests[0].criterion = "AC-2"))],
    ["approval-mismatch", (c) => (c.approval.by = "model")],
    ["tests-mismatch", (c) => (c.tests[0].test = `${UNIT}::AC-1: other`)],
    ["pinned-mismatch", (c) => (c.pinned[0].sha256 = "e".repeat(64))],
  ];
  for (const [kind, edit] of cases) {
    withWorld(completed, (root) => {
      editContract(root, edit);
      const r = check(root);
      expectRed(r, kind);
      assert.match(r.lines.at(-1), /^RED — \d+ spec-contract check\(s\) failed$/);
    });
  }
});

test("--check RED not-canonical: the same values in other bytes (4-space indent)", () => {
  withWorld(completed, (root) => {
    writeFileSync(contractPath(root), JSON.stringify(readJson(contractPath(root)), null, 4));
    expectRed(check(root), "not-canonical");
  });
});

test("--check RED against the SPEC: reverted to Draft (spec-not-approved), made legacy (criteria-mismatch)", () => {
  withWorld(completed, (root) => {
    const p = join(fd(root), "SPEC.md");
    writeFileSync(p, readFileSync(p, "utf8").replace("state: Approved", "state: Draft"));
    expectRed(check(root), "spec-not-approved");
  });
  withWorld(completed, (root) => {
    const p = join(fd(root), "SPEC.md");
    writeFileSync(p, readFileSync(p, "utf8").replace(/^spec_template:.*\n/m, ""));
    expectRed(check(root), "criteria-mismatch");
  });
});

test("--check against the lock: a changed test is lock-red; a bootstrap lock under tests is tests-mismatch; no lock is UNUSABLE", () => {
  withWorld(completed, (root) => {
    writeFileSync(join(root, UNIT), "// changed\n");
    expectRed(check(root), "lock-red");
  });
  withWorld(bootstrapWorld, (root) => {
    assert.equal(start(root).code, 0);
    editContract(root, (c) => {
      c.tests = [{ criterion: "AC-1", test: TEST_ID }];
      c.pinned = [{ path: UNIT, sha256: "f".repeat(64) }];
    });
    expectRed(check(root), "tests-mismatch");
  });
  withWorld(completed, (root) => {
    unlinkSync(lockPath(root));
    const r = check(root);
    assert.equal(r.code, 2);
    assert.match(r.lines[0], /^UNUSABLE — .*AC-TESTS\.lock\.json is missing or not JSON/);
  });
});

test("--check UNUSABLE (exit 2): not JSON, not the closed shape, unreadable, or the SPEC unreadable", () => {
  withWorld(completed, (root) => {
    writeFileSync(contractPath(root), "{");
    assert.match(check(root).lines[0], /^UNUSABLE — contract-malformed: .* is not JSON: /);
    writeFileSync(contractPath(root), '{"schema":"spec-contract/2"}\n');
    assert.equal(check(root).code, 2);
  });
  withWorld(completed, (root) => {
    unlinkSync(contractPath(root));
    mkdirSync(contractPath(root));
    const r = check(root);
    assert.equal(r.code, 2);
    assert.match(r.lines[0], /^UNUSABLE — contract-malformed: .* is not readable: EISDIR$/);
  });
  withWorld(completed, (root) => {
    unlinkSync(join(fd(root), "SPEC.md"));
    const r = check(root);
    assert.equal(r.code, 2);
    assert.match(r.lines[0], /SPEC\.md is not readable/);
  });
});

test("a quick world (`spec_kind: quick`) writes and checks a complete contract through the same two steps", () => {
  withWorld(
    () => world({ kind: "quick" }),
    (root) => {
      assert.equal(start(root).code, 0);
      assert.equal(complete(root).code, 0);
      assert.equal(check(root).code, 0);
    }
  );
});

// ── the scope (7.37.0, CORE-539) ─────────────────────────────────────────────────────────────────────────────────

const ACCEPT_SETTER = () => ({ status: 0, stderr: "", error: null });
const scope = (root, setter) => scopePart(NAME, BASE, root, setter);
/** Every RED result carries a `RED — ` line — what check-test-stage.mjs's crash rule reads (exit 1 without one = crash). */
function expectScopeRed(r, kind) {
  assert.equal(r.ok, false, JSON.stringify(r));
  assert.equal(r.code, 1, JSON.stringify(r));
  assert.ok(
    r.lines.every((l) => l.startsWith("RED — ")),
    JSON.stringify(r.lines)
  );
  assert.ok(
    r.lines.some((l) => l.startsWith(`RED — ${kind}: `)),
    `${kind} expected: ${JSON.stringify(r.lines)}`
  );
  assert.ok(SCOPE_REDS.includes(kind));
}

test("--complete writes the scope: allowed = the plan's files ∪ the AC test file ∪ the feature dir; forbidden = the exclusions (CORE-539 AC 1)", () => {
  withWorld(world, (root) => {
    assert.equal(complete(root).code, 0);
    const c = readJson(contractPath(root));
    assert.deepEqual(c.scope, {
      allowed: ["app/?slug?/page.tsx", "pharn/features/demo/**", "src/demo.js", UNIT],
      forbidden: ["docs/**", "vendor/**"],
    });
    for (const g of [...c.scope.allowed, ...c.scope.forbidden]) assert.equal(globError(g), null, g);
    const raw = readFileSync(contractPath(root), "utf8");
    assert.equal(complete(root).code, 0);
    assert.equal(readFileSync(contractPath(root), "utf8"), raw, "two runs over the same inputs write the same bytes");
  });
});

test("CORE-539 AC 4 — a quick world carries the lists the same way", () => {
  withWorld(
    () => world({ kind: "quick" }),
    (root) => {
      assert.equal(complete(root).code, 0);
      assert.deepEqual(readJson(contractPath(root)).scope.forbidden, ["docs/**", "vendor/**"]);
      assert.equal(check(root).code, 0);
    }
  );
});

test("--check RED scope-changed: the PLAN's lists moved after /pharn-test, or the contract's scope was edited", () => {
  withWorld(completed, (root) => {
    writePlan(root, planText(["src/demo.js", "src/new.js"]));
    const r = check(root);
    expectRed(r, "scope-changed");
    assert.ok(
      r.lines.some((l) =>
        /scope\.allowed — the PLAN now yields "src\/new\.js", which the contract lacks; the contract lists "app\/\?slug\?\/page\.tsx"/.test(
          l
        )
      )
    );
  });
  withWorld(completed, (root) => {
    editContract(root, (c) => (c.scope.forbidden = ["docs/**"]));
    const r = check(root);
    expectRed(r, "scope-changed");
    assert.ok(r.lines.some((l) => /scope\.forbidden — the PLAN now yields "vendor\/\*\*", which the contract lacks$/.test(l)));
  });
  withWorld(completed, (root) => {
    // the PLAN no longer derives a scope at all: that RED is reported under its own kind
    writePlan(root, planText(["src/demo.js"], ["docs/<x>"]));
    expectRed(check(root), "exclusions-unusable");
  });
  withWorld(completed, (root) => {
    unlinkSync(join(root, SETTER));
    const r = check(root);
    assert.equal(r.code, 2);
    assert.match(r.lines[0], /^UNUSABLE — no-setter: /);
  });
});

test("--check-scope: NOT-APPLICABLE without a contract or a scope; GREEN when equal; RED naming the difference; UNUSABLE on a malformed contract", () => {
  withWorld(world, (root) => {
    const none = checkScopeContract(NAME, BASE, root);
    assert.equal(none.code, 3);
    assert.match(none.lines[0], /^NOT-APPLICABLE — no-contract: /);
    assert.equal(start(root).code, 0);
    const unscoped = checkScopeContract(NAME, BASE, root);
    assert.equal(unscoped.code, 3);
    assert.match(unscoped.lines[0], /^NOT-APPLICABLE — no-scope: .*written before 7\.37\.0/);
    assert.equal(complete(root).code, 0);
    const ok = checkScopeContract(NAME, BASE, root);
    assert.equal(ok.code, 0, JSON.stringify(ok));
    assert.match(ok.lines[0], /^GREEN — .*the scope \(4 allowed, 2 forbidden\) matches the PLAN and AC-TESTS\.md$/);
    writePlan(root, planText(["src/demo.js"]));
    const moved = checkScopeContract(NAME, BASE, root);
    assert.equal(moved.code, 1);
    assert.match(
      moved.lines[0],
      /^RED — scope-changed: scope\.allowed — the contract lists "app\/\?slug\?\/page\.tsx", which the PLAN no longer yields$/
    );
    assert.match(
      moved.lines.at(-1),
      /^RED — the PLAN's lists differ from, or no longer derive, the scope .* re-run \/pharn-test after a deliberate re-plan$/
    );
    writePlan(root, planText(["src/demo.js"], ["a\\b"]));
    const underived = checkScopeContract(NAME, BASE, root);
    assert.equal(underived.code, 1);
    assert.match(underived.lines[0], /^RED — exclusions-unusable: /);
    unlinkSync(join(root, SETTER));
    assert.equal(checkScopeContract(NAME, BASE, root).code, 2, "a scope that cannot be re-derived is UNUSABLE");
    writeFileSync(contractPath(root), "{");
    const bad = checkScopeContract(NAME, BASE, root);
    assert.equal(bad.code, 2);
    assert.match(bad.lines[0], /^UNUSABLE — contract-malformed: /);
  });
});

test("--scope (/pharn-plan Step 4b): counts on a clean PLAN, RED on a split exclusion list, 3 on a legacy SPEC, 2 when unreadable", () => {
  withWorld(world, (root) => {
    const ok = scopeContract(NAME, BASE, root);
    assert.equal(ok.code, 0, JSON.stringify(ok));
    assert.match(
      ok.lines[0],
      /^SCOPE — pharn\/features\/demo: 4 allowed, 2 forbidden glob\(s\); \/pharn-test writes them into spec-contract\.json$/
    );
    assert.throws(() => readFileSync(contractPath(root)), /ENOENT/, "--scope writes nothing");
    writePlan(
      root,
      `${planText(["src/demo.js"], ["docs/**"])}`.replace("- `docs/**` — kept", "- `docs/**` — kept\nAnd also:\n- `vendor/**` — kept")
    );
    const split = scopeContract(NAME, BASE, root);
    assert.equal(split.code, 1);
    assert.ok(
      split.lines.some((l) => /exclusions-unusable: .*interrupts the path list/.test(l)),
      JSON.stringify(split.lines)
    );
    assert.ok(
      split.lines.some((l) => /line \d+ reads "And also:"/.test(l)),
      "the refusal quotes the offending line"
    );
    unlinkSync(planPath(root));
    assert.equal(scopeContract(NAME, BASE, root).code, 2);
  });
  withWorld(
    () => specOnly({ legacy: true }),
    (root) => {
      const r = scopeContract(NAME, BASE, root);
      assert.equal(r.code, 3);
      assert.match(r.lines[0], /^NOT-APPLICABLE — .*legacy SPEC/);
    }
  );
  withWorld(specOnly, (root) => {
    unlinkSync(join(fd(root), "SPEC.md"));
    assert.equal(scopeContract(NAME, BASE, root).code, 2);
  });
});

test("scope RED plan-scope-refused: the setter's own --check refuses the PLAN (its message quoted) or AC-TESTS.md", () => {
  withWorld(world, (root) => {
    writePlan(root, planText(["src/demo.js", "../escape.js"]));
    const r = scope(root);
    expectScopeRed(r, "plan-scope-refused");
    assert.match(
      r.lines[0],
      /PLAN\.md: the writes-scope setter's --check refuses it \(exit 1\): "set-writes-scope: .*" — fix its `## Files` until `node \.claude\/hooks\/set-writes-scope\.cjs --check --from-plan pharn\/features\/demo\/PLAN\.md` exits 0$/
    );
    // a refusal with nothing on stderr, and AC-TESTS.md refused while the PLAN passes
    writePlan(root, planText());
    const quiet = scope(root, (_root, file) => (file.endsWith("AC-TESTS.md") ? { status: 1, stderr: "", error: null } : ACCEPT_SETTER()));
    expectScopeRed(quiet, "plan-scope-refused");
    assert.match(quiet.lines[0], /AC-TESTS\.md: the writes-scope setter's --check refuses it \(exit 1\) — fix/);
  });
});

test("scope: the readers behind the setter fail closed when the setter (stubbed) accepts what they refuse", () => {
  withWorld(world, (root) => {
    writePlan(root, "## Files\n\n- `a.js`\nprose\n- `b.js`\n");
    expectScopeRed(scope(root, ACCEPT_SETTER), "plan-scope-refused");
    writePlan(root, planText(["src/*.js"]));
    assert.match(scope(root, ACCEPT_SETTER).lines[0], /a placeholder or a glob$/);
    writePlan(root, planText());
    writeFileSync(join(fd(root), "AC-TESTS.md"), "## Files\n\n- `tests/<x>.js`\n");
    assert.match(scope(root, ACCEPT_SETTER).lines[0], /AC-TESTS\.md has a `## Files` entry .* placeholder or glob/);
  });
});

test("scope RED scope-unexpressible (an allowed path, or the feature dir, pharn-ci cannot say) and scope-symlink (a link, dangling too)", () => {
  withWorld(world, (root) => {
    writePlan(root, planText(["src/./demo.js"]));
    const r = scope(root, ACCEPT_SETTER);
    expectScopeRed(r, "scope-unexpressible");
    assert.match(r.lines[0], /"src\/\.\/demo\.js" cannot be written as a pharn-ci glob: it has a `\.` or `\.\.` segment$/);
  });
  withWorld(
    () => {
      const root = specOnly({ base: "feats/./x" });
      writeFileSync(join(fd(root, "feats/./x"), "PLAN.md"), planText(["src/demo.js"], null));
      withSetter(root);
      return root;
    },
    (root) => {
      const r = scopePart(NAME, "feats/./x", root, ACCEPT_SETTER);
      expectScopeRed(r, "scope-unexpressible");
      assert.match(r.lines[0], /the feature directory "feats\/\.\/x\/demo" cannot be written/);
    }
  );
  withWorld(world, (root) => {
    mkdirSync(join(root, "real"));
    symlinkSync(join(root, "real"), join(root, "src"));
    symlinkSync(join(root, "nowhere"), join(root, "gone"));
    writePlan(root, planText(["src/demo.js", "gone/x.js"]));
    const r = scope(root, ACCEPT_SETTER);
    expectScopeRed(r, "scope-symlink");
    assert.ok(
      r.lines.some((l) => /"src\/demo\.js" passes through the symlink "src"/.test(l)),
      JSON.stringify(r.lines)
    );
    assert.ok(
      r.lines.some((l) => /"gone\/x\.js" passes through the symlink "gone"/.test(l)),
      "a dangling link is a link (L54)"
    );
  });
});

test("scope UNUSABLE (code 2): no PLAN, an unreadable AC-TESTS.md, no setter, a setter that cannot run, a component that cannot be inspected", () => {
  withWorld(world, (root) => {
    const cases = [
      [() => unlinkSync(planPath(root)), /PLAN\.md is not readable: ENOENT/],
      [() => (unlinkSync(join(fd(root), "AC-TESTS.md")), mkdirSync(join(fd(root), "AC-TESTS.md"))), /AC-TESTS\.md is not readable: EISDIR/],
    ];
    for (const [mutate, want] of cases) {
      mutate();
      const r = scope(root);
      assert.equal(r.code, 2, JSON.stringify(r));
      assert.match(r.lines[0], want);
      writePlan(root, planText());
    }
  });
  withWorld(world, (root) => {
    const err = scope(root, () => ({ status: null, stderr: "", error: "ENOENT" }));
    assert.equal(err.code, 2);
    assert.match(err.lines[0], /^UNUSABLE — the writes-scope setter could not be run on .*PLAN\.md \(ENOENT\)$/);
    mkdirSync(join(root, "src")); // an existing parent, so the walk reaches the over-long component
    writePlan(root, planText([`src/${"n".repeat(300)}/x.js`]));
    const deep = scope(root, ACCEPT_SETTER);
    assert.equal(deep.code, 2, JSON.stringify(deep));
    assert.match(deep.lines[0], /^UNUSABLE — a component of .* cannot be inspected \(src\/n+: ENAMETOOLONG\)$/);
    unlinkSync(join(root, SETTER));
    assert.match(scope(root).lines[0], /^UNUSABLE — no-setter: /);
  });
});

test("runSetter reads the spawn: exit code and stderr; a spawn error or a kill is `error`", () => {
  assert.deepEqual(
    runSetter("/r", "p", () => ({ status: 1, stderr: "x", signal: null })),
    { status: 1, stderr: "x", error: null }
  );
  assert.deepEqual(
    runSetter("/r", "p", () => ({ status: 0, signal: null })),
    { status: 0, stderr: "", error: null }
  );
  assert.equal(runSetter("/r", "p", () => ({ error: { code: "ENOENT" } })).error, "ENOENT");
  assert.equal(runSetter("/r", "p", () => ({ error: { message: "boom" } })).error, "boom");
  assert.equal(runSetter("/r", "p", () => ({ status: null, signal: "SIGTERM" })).error, "SIGTERM");
  assert.equal(runSetter("/r", "p", () => ({ status: null, signal: null })).error, "killed");
});

test("exclusionsOf: absent → []; the heading in any case; line numbers are the PLAN's; each refusal names the item or line", () => {
  assert.deepEqual(exclusionsOf("## Files\n\n- `a`\n"), { ok: true, value: [] });
  assert.deepEqual(exclusionsOf("## Files\n\n- `a`\n\n### explicitly NOT touched (and why)\n\n- `./b/` — x\n- `!c` — y\n- `b/**`\n"), {
    ok: true,
    value: ["?c", "b/**"],
  });
  const two = exclusionsOf("### Explicitly not touched\n\n- `a`\n\n### Explicitly not touched\n\n- `b`\n");
  assert.equal(two.ok, false);
  assert.match(two.reasons[0], /more than one `### Explicitly not touched` heading \(lines 1 and 5\)/);
  const split = exclusionsOf("# T\n\n## Files\n\n- `x`\n\n### Explicitly not touched\n\n- `a`\nprose here\n- `b`\n");
  assert.equal(split.ok, false);
  assert.match(split.reasons[0], /line 10 under `### Explicitly not touched` interrupts the path list .* \(line 11\)/);
  assert.deepEqual(split.reasons.slice(1), ['line 10 reads "prose here"', 'line 11 reads "- `b`"']);
  const bad = exclusionsOf("### Explicitly not touched\n\n- `<path>`\n- `a\\b`\n- `x/**y`\n");
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.reasons, [
    'the excluded item "<path>" is a placeholder — name the path, or a glob (`*`, `**`, `?`)',
    'the excluded item "a\\\\b" cannot be written as a pharn-ci glob: it holds a backslash, which pharn-ci\'s glob syntax cannot say',
    'the excluded item "x/**y" cannot be written as a pharn-ci glob: it uses `**` inside a segment (pharn-ci allows it only as a whole segment)',
  ]);
  // a fence indented four or more columns before the heading: the two readings disagree, so it refuses
  const fenced = exclusionsOf("- item\n\n    ```\n### Explicitly not touched\n    ```\n\n- `a`\n");
  assert.equal(fenced.ok, false);
  assert.match(fenced.reasons[0], /reads differently depending on whether a code fence sits inside a list item/);
  // a heading inside a fence or a comment is not the subsection
  assert.deepEqual(exclusionsOf("```\n### Explicitly not touched\n- `a`\n```\n<!--\n### Explicitly not touched\n-->\n"), {
    ok: true,
    value: [],
  });
});

// The glob production list (L67): each rule of pharn-ci's subset (e1c0cf4d, `parseExcludePattern`) as a rejected case,
// and accepted forms beside them. globError and GLOB_RE (the schema's pattern) must agree on every one.
const GLOB_REJECTED = [
  ["", /empty/],
  ["/abs/x", /starts with `\/`/],
  ["!neg", /starts with `!`/],
  ["dir/", /ends with `\/`/],
  ["a//b", /`\/\/`/],
  ["a/../b", /`\.` or `\.\.` segment/],
  ["..", /`\.` or `\.\.` segment/],
  ["./a", /`\.` or `\.\.` segment/],
  ["a\\b", /backslash/],
  ["a/{b,c}", /bracket or a brace/],
  ["a/[ab]", /bracket or a brace/],
  ["a/**b", /`\*\*` inside a segment/],
  ["***", /`\*\*` inside a segment/],
  ["a\u0007b", /control character/],
  ["a\u007fb", /control character/],
];
const GLOB_ACCEPTED = ["src/**", "**", "*", "**/x.js", "a/*/b?.ts", ".github/x", "a/.b", "a/..b", "é/ü.js", "x".repeat(MAX_GLOB)];

test("globError ↔ GLOB_RE over pharn-ci's production list; toGlob turns the unsayable characters into `?`", () => {
  for (const [g, why] of GLOB_REJECTED) {
    assert.match(String(globError(g)), why, JSON.stringify(g));
    assert.equal(GLOB_RE.test(g), false, `GLOB_RE accepted ${JSON.stringify(g)}`);
  }
  for (const g of GLOB_ACCEPTED) {
    assert.equal(globError(g), null, g);
    assert.equal(GLOB_RE.test(g), true, g);
  }
  assert.match(globError("x".repeat(MAX_GLOB + 1)), /longer than 1024/);
  assert.match(globError(7), /empty/);
  assert.equal(toGlob("./app/[slug]/{a}.tsx"), "app/?slug?/?a?.tsx");
  assert.equal(toGlob("././a//b///c/"), "a/b/c/**");
  assert.equal(toGlob("!x"), "?x");
  assert.equal(toGlob("plain/path.js"), "plain/path.js");
});

test("scopeDiff names each side per list, bounded to 20 paths with a count", () => {
  const have = { allowed: ["a"], forbidden: ["f"] };
  assert.deepEqual(scopeDiff(have, have), []);
  const many = Array.from({ length: 25 }, (_, i) => `p${String(i).padStart(2, "0")}`);
  const [line] = scopeDiff(have, { allowed: ["a", ...many], forbidden: ["f"] });
  assert.match(line, /^scope-changed: scope\.allowed — the PLAN now yields "p00", .*"p19" and 5 more, which the contract lacks$/);
  assert.deepEqual(scopeDiff(have, { allowed: ["a"], forbidden: [] }), [
    'scope-changed: scope.forbidden — the contract lists "f", which the PLAN no longer yields',
  ]);
});

// ── the closed shape, canonical bytes, shown() ───────────────────────────────────────────────────────────────────

const GOOD = () => ({
  schema: SCHEMA,
  spec: { id: NAME, content_hash: "a".repeat(64), path: "pharn/features/demo/SPEC.md" },
  approval: { by: "unstated" },
  criteria: [{ id: "AC-1" }, { id: "AC-2" }],
  tests: [
    { criterion: "AC-1", test: "t::AC-1: a" },
    { criterion: "AC-1", test: "t::AC-1: b" },
    { criterion: "AC-2", test: "t::AC-2: a" },
  ],
  pinned: [
    { path: "a.js", sha256: "b".repeat(64) },
    { path: "b.js", sha256: "c".repeat(64) },
  ],
  scope: { allowed: ["src/**"], forbidden: [] },
});

test("shapeError: the well-formed contract (with the optional scope) passes; every mutant names its rule", () => {
  assert.equal(shapeError(GOOD()), null);
  const mutants = [
    [() => ({ whole: [] }), /not a JSON object/],
    [(c) => (c.extra = 1), /does not define: "extra"/],
    [(c) => delete c.criteria, /lacks criteria/],
    [(c) => delete c.pinned, /written together/],
    [(c) => (c.schema = "spec-contract/2"), /schema is "spec-contract\/2"/],
    [(c) => (c.spec.id = "Bad Id"), /slug id/],
    [(c) => (c.spec.extra = 1), /spec is not exactly/],
    [(c) => (c.spec.content_hash = "x"), /content_hash is not a sha256/],
    [(c) => (c.spec.path = "a\tb"), /spec\.path is not a clean path/],
    [(c) => (c.approval.by = "alice"), /approval is not exactly/],
    [(c) => (c.criteria = []), /criteria is not a non-empty array/],
    [(c) => (c.criteria[0] = { id: "AC-01" }), /a criteria entry is not exactly/],
    [(c) => c.criteria.reverse(), /criteria is not unique and sorted/],
    [(c) => (c.criteria[1] = { id: "AC-1" }), /criteria is not unique and sorted/],
    [(c) => (c.tests = []), /tests is not a non-empty array/],
    [(c) => (c.tests[0].test = "x".repeat(4097)), /a tests entry is not exactly/],
    [(c) => (c.tests[0].criterion = "AC-3"), /tests is not grouped by criterion/],
    [(c) => c.tests.reverse(), /tests is not grouped by criterion/],
    [(c) => c.tests.pop(), /with at least one per criterion/],
    [(c) => (c.tests[1].test = c.tests[0].test), /tests is not grouped by criterion/],
    [(c) => (c.pinned = []), /pinned is not a non-empty array/],
    [(c) => (c.pinned[0].sha256 = "B".repeat(64)), /a pinned entry is not exactly/],
    [(c) => c.pinned.reverse(), /pinned is not unique and sorted/],
    [(c) => (c.scope = { allowed: [] }), /scope is not exactly/],
    [(c) => (c.scope.forbidden = ["a", "a"]), /scope\.forbidden is not a sorted array of unique pharn-ci globs/],
    [(c) => (c.scope.allowed = [""]), /scope\.allowed is not a sorted array/],
    [(c) => (c.scope.allowed = ["src/**", "a/**"]), /scope\.allowed is not a sorted array/],
    [(c) => (c.scope.allowed = ["app/[slug]/x"]), /scope\.allowed is not a sorted array of unique pharn-ci globs/],
    [(c) => (c.scope.forbidden = "docs/**"), /scope\.forbidden is not a sorted array/],
  ];
  for (const [mutate, want] of mutants) {
    const c = GOOD();
    const out = mutate(c);
    assert.match(
      String(shapeError(out !== null && typeof out === "object" && Object.hasOwn(out, "whole") ? out.whole : c)),
      want,
      mutate.toString()
    );
  }
});

test("canonicalBytes: independent of input key order; 2-space indent, one trailing LF; cleanString's bounds", () => {
  const a = GOOD();
  const reversed = (v) =>
    Array.isArray(v)
      ? v.map(reversed)
      : v !== null && typeof v === "object"
        ? Object.fromEntries(
            Object.keys(v)
              .reverse()
              .map((k) => [k, reversed(v[k])])
          )
        : v;
  const b = reversed(a);
  assert.notEqual(JSON.stringify(a), JSON.stringify(b), "the control: the two inputs differ in key order");
  assert.equal(canonicalBytes(a), canonicalBytes(b));
  assert.match(canonicalBytes(a), /^\{\n {2}"approval": \{\n {4}"by": "unstated"\n {2}\},\n/);
  assert.ok(canonicalBytes(a).endsWith("}\n") && !canonicalBytes(a).endsWith("\n\n"));
  assert.equal(cleanString("x".repeat(4096)), true);
  assert.equal(cleanString("x".repeat(4097)), false);
  assert.equal(cleanString("a\u007fb"), false);
  assert.equal(cleanString(""), false);
  assert.equal(cleanString(1), false);
});

test("shown() is total: a {toString:1} object, a throwing toJSON, a BigInt, undefined and a long string (with its control)", () => {
  assert.equal(shown({ toString: 1 }), '{"toString":1}');
  assert.equal(shown("plain"), '"plain"'); // the control: an ordinary string renders as JSON
  assert.equal(
    shown({
      toJSON() {
        throw new Error("boom");
      },
    }),
    "[object Object]"
  );
  assert.equal(shown(1n), "[object BigInt]");
  assert.equal(shown(undefined), "undefined");
  assert.equal(shown("y".repeat(300)).length, 201);
});

// ── the CLI ──────────────────────────────────────────────────────────────────────────────────────────────────────

test("main: usage refusals (exit 2) and a --base run that prints its lines", (t) => {
  const printed = [];
  t.mock.method(console, "log", (l) => printed.push(l));
  for (const argv of [
    [],
    ["--write", NAME],
    ["--start"],
    ["--start", "Bad"],
    ["--start", NAME, "--base"],
    ["--start", NAME, "--base", "--x"],
    ["--start", NAME, "x", "y"],
  ]) {
    assert.equal(main(["node", "spec-contract.mjs", ...argv], tmpdir()), 2, JSON.stringify(argv));
  }
  assert.ok(printed.every((l) => l.startsWith("usage: spec-contract.mjs")));
  printed.length = 0;
  withWorld(
    () => specOnly({ base: "custom/feats" }),
    (root) => {
      assert.equal(main(["node", "spec-contract.mjs", "--start", NAME, "--base", "custom/feats"], root), 0);
      assert.match(printed[0], /^WROTE — custom\/feats\/demo\/spec-contract\.json/);
    }
  );
});

test("the CLI entry runs main and exits with its code", () => {
  withWorld(specOnly, (root) => {
    const r = spawnSync(process.execPath, [CLI, "--start", NAME], { cwd: root, encoding: "utf8" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const c = spawnSync(process.execPath, [CLI, "--check", NAME], { cwd: root, encoding: "utf8" });
    assert.equal(c.status, 0, c.stdout + c.stderr);
    assert.match(c.stdout, /^GREEN — /);
  });
});

// ── the two commands' wiring (presence and order, never that a run executes them) ───────────────────────────────────

test("/pharn-spec runs --start after re-scoping to the contract; /pharn-test runs --complete then --check, never --start", () => {
  const spec = readFileSync(join(REPO, ".claude", "commands", "pharn-spec.md"), "utf8");
  const setter =
    "node .claude/hooks/set-writes-scope.cjs --from-frontmatter .claude/commands/pharn-spec.md --target pharn/features/<name>/spec-contract.json";
  const startLine = "node pharn/floor/spec-contract.mjs --start <name>";
  assert.ok(spec.includes(setter) && spec.includes(startLine), "pharn-spec.md names the setter and --start lines");
  assert.ok(spec.indexOf(setter) < spec.indexOf(startLine), "the setter comes before --start");
  assert.match(spec, /^writes: \[.*"pharn\/features\/<name>\/spec-contract\.json".*\]$/m);
  const tst = readFileSync(join(REPO, ".claude", "commands", "pharn-test.md"), "utf8");
  const tSetter =
    "node .claude/hooks/set-writes-scope.cjs --from-frontmatter .claude/commands/pharn-test.md --target pharn/features/<name>/spec-contract.json";
  const completeLine = "node pharn/floor/spec-contract.mjs --complete <name>";
  const checkLine = "node pharn/floor/spec-contract.mjs --check <name>";
  assert.ok(tst.indexOf(tSetter) !== -1 && tst.indexOf(tSetter) < tst.indexOf(completeLine), "pharn-test.md re-scopes before --complete");
  assert.ok(tst.indexOf(completeLine) < tst.indexOf(checkLine), "--check follows --complete");
  assert.ok(!tst.includes("spec-contract.mjs --start"), "/pharn-test never writes the approved part");
  assert.ok(
    tst.indexOf("node pharn/floor/ac-tests-lock.mjs --check <name> --require-red-run") < tst.indexOf(completeLine),
    "after the red-run check"
  );
  // 7.37.0: Step B (bootstrap) completes the contract too — the same three lines, after its bootstrap lock check
  const stepB = tst.slice(tst.indexOf("## Step B"), tst.indexOf("## What you may claim"));
  const bootCheck = stepB.indexOf("node pharn/floor/ac-tests-lock.mjs --check <name> --require-red-run --allow-bootstrap");
  assert.ok(bootCheck !== -1, "Step B checks its bootstrap lock");
  assert.ok(bootCheck < stepB.indexOf(tSetter), "Step B re-scopes to the contract after the lock check");
  assert.ok(
    stepB.indexOf(tSetter) < stepB.indexOf(completeLine) && stepB.indexOf(completeLine) < stepB.indexOf(checkLine),
    "Step B: --complete, then --check"
  );
  assert.ok(!stepB.includes("No contract step"), "the pre-7.37.0 sentence is gone");
});

test("/pharn-plan Step 4b runs --scope after the setter's --check, and states the exclusion-list rule", () => {
  const plan = readFileSync(join(REPO, ".claude", "commands", "pharn-plan.md"), "utf8");
  const step = plan.slice(plan.indexOf("## Step 4b"), plan.indexOf("## Step 4c"));
  const setterCheck = "node .claude/hooks/set-writes-scope.cjs --check --from-plan pharn/features/<name>/PLAN.md";
  const scopeLine = "node pharn/floor/spec-contract.mjs --scope <name>";
  assert.ok(step.includes(setterCheck) && step.indexOf(setterCheck) < step.indexOf(scopeLine), "--scope follows the setter's --check");
  assert.match(plan, /The `### Explicitly not touched` list is read with the same grammar/);
  assert.match(plan, /^ {4}"pharn\/floor\/spec-contract\.mjs",$/m, "reads: names the module");
});
