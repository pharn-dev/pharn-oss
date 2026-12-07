// pharn/floor/spec-contract.test.mjs — the spec-contract writer/checker's suite. Every world is REAL: the shipped SPEC
// template filled and pinned by `check-spec.mjs --hash`, a mapping, and a lock written by `ac-tests-lock.mjs --write`
// (or `--write-bootstrap`) with a recorded red run. Each RED kind is one mutation of a complete world (L34/L52). The
// module is called in-process (coverage); one spawn checks the CLI entry.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APPROVED_KEYS,
  CONTRACT_NAME,
  SCHEMA,
  approvedPart,
  canonicalBytes,
  checkContract,
  cleanString,
  completeContract,
  main,
  shapeError,
  shown,
  specApproval,
  startContract,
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

/** A complete test-first world: SPEC, mapping, the test file, and a lock with a recorded red run. `pinAs` writes the
 *  mapping (and so the lock) against another spec pin. No contract yet. */
function world(opts = {}) {
  const root = mkdtempSync(join(tmpdir(), "scw-"));
  mkdirSync(fd(root), { recursive: true });
  const spec = specText(opts);
  writeFileSync(join(fd(root), "SPEC.md"), spec);
  writeFileSync(join(fd(root), "AC-TESTS.md"), acTests(opts.pinAs ?? pinOf(spec)));
  mkdirSync(join(root, "tests", "ac"), { recursive: true });
  writeFileSync(join(root, UNIT), 'test("AC-1: resets", async () => { await import("../../src/demo.js"); });\n');
  assert.equal(lockCli(root, ["--write", NAME]).status, 0, "fixture: --write");
  recordRedRun(root);
  return root;
}
/** A bootstrap world: a `spec_kind: test-infra` SPEC and its bootstrap lock. */
function bootstrapWorld() {
  const root = mkdtempSync(join(tmpdir(), "scw-boot-"));
  mkdirSync(fd(root), { recursive: true });
  writeFileSync(join(fd(root), "SPEC.md"), specText({ kind: "test-infra" }));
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
    assert.match(r.lines.at(-1), /^WROTE — .*: 1 criteria, 1 test\(s\), 1 pinned file\(s\)$/);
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

test("--complete over a BOOTSTRAP lock is NOT-APPLICABLE (exit 3): the contract keeps its approved part only", () => {
  withWorld(bootstrapWorld, (root) => {
    assert.equal(start(root).code, 0);
    const before = readFileSync(contractPath(root), "utf8");
    const r = complete(root);
    assert.equal(r.code, 3, JSON.stringify(r));
    assert.match(r.lines[0], /BOOTSTRAP lock/);
    assert.equal(readFileSync(contractPath(root), "utf8"), before);
    assert.equal(check(root).code, 0, "an approved-only contract over a bootstrap lock checks GREEN");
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
    assert.match(r.lines[0], /^GREEN — .*1 test\(s\) and 1 pinned file\(s\) match the lock\. NOTE \(P0\)/);
  });
  withWorld(specOnly, (root) => {
    assert.equal(check(root).code, 3);
    assert.match(check(root).lines[0], /^NOT-APPLICABLE — no-contract: /);
    assert.equal(start(root).code, 0);
    assert.match(check(root).lines[0], /the approved part only/);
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
    [(c) => (c.scope.forbidden = ["a", "a"]), /scope\.forbidden is not an array of unique clean globs/],
    [(c) => (c.scope.allowed = [""]), /scope\.allowed is not an array/],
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
});
