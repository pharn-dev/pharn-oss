// .dev/floor/spec-contract-schema.test.mjs — the spec contract's tool-neutral schema (pharn/floor/spec-contract.v1.schema.json)
// against the floor writer and validator (pharn/floor/spec-contract.mjs). Dev-only: it never ships.
//
// Three things, kept apart:
//   1. a REAL JSON-Schema validator (ajv 6, draft-07; a devDependency) accepts the contracts the floor writes for a full
//      and a quick world, and rejects the mutants the floor validator rejects. These tests SKIP only when `ajv` cannot be
//      resolved — the stdlib-only `floor` CI workflow runs `npm test` with no `npm ci`. The `ci.yml` job runs `npm ci`
//      first, so there they run (orchestrator requirement, CORE-538 GATE 1: a skip there is a RED for the PR).
//   2. a stdlib BINDING of the schema's key sets, enums, patterns and bounds to the floor constants, both ways (L36),
//      which needs no ajv and runs everywhere. Agreement between two stores, never that either is right (L43).
//   3. the install manifest lists both new floor files (the archive the installer unpacks).

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AC_ID_RE,
  APPROVAL_BY,
  APPROVAL_KEYS,
  APPROVED_KEYS,
  COMPLETED_KEYS,
  CONTRACT_NAME,
  CRITERION_KEYS,
  GLOB_RE,
  HEX64_RE,
  MAX_GLOB,
  MAX_STRING,
  OPTIONAL_KEYS,
  PINNED_KEYS,
  SCHEMA,
  SCOPE_KEYS,
  SETTER,
  SLUG_RE,
  SPEC_KEYS,
  TEST_KEYS,
  completeContract,
  globError,
  shapeError,
  startContract,
} from "../../pharn/floor/spec-contract.mjs";
import { filesDigest } from "../../pharn/floor/ac-tests-lock.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..");
const FLOOR = join(REPO, "pharn", "floor");
const SCHEMA_PATH = join(FLOOR, "spec-contract.v1.schema.json");
const SCHEMA_JSON = JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));

/** ajv, or the reason it is absent. Only an unresolvable module skips; any other load failure is a test failure. */
function loadAjv() {
  try {
    return { Ajv: createRequire(import.meta.url)("ajv") };
  } catch (e) {
    if (e && e.code === "MODULE_NOT_FOUND") return { skip: "dev toolchain not installed (ajv cannot be resolved) — run `npm ci`" };
    throw e;
  }
}
const AJV = loadAjv();

// ── worlds the floor writes (the shipped template, check-spec --hash, ac-tests-lock --write, a recorded red run) ───────

const CHECK_SPEC = join(FLOOR, "check-spec.mjs");
const LOCK = join(FLOOR, "ac-tests-lock.mjs");
const TEMPLATE = readFileSync(join(REPO, "pharn", "pharn-contracts", "templates", "spec-template.md"), "utf8");
const NAME = "demo";
const UNIT = "tests/ac/demo.unit.test.js";

function specText(kind) {
  const ref = spawnSync(process.execPath, [CHECK_SPEC, "--template-ref", "pharn-default"], { encoding: "utf8" }).stdout.trim();
  let t = TEMPLATE.replace(/<!--\s*pharn:guidance[\s\S]*?-->\n?/g, "")
    .replace("spec_id: <name>", `spec_id: ${NAME}`)
    .replace("<the line check-spec.mjs --resolve-template-ref prints>", ref)
    .replace("<unit | integration | e2e>", "unit")
    .replace(/<[^>\n]+>/g, "filled");
  if (kind) t = t.replace(/^(spec_id: .*\n)/m, `$1spec_kind: ${kind}\n`);
  const tmp = mkdtempSync(join(tmpdir(), "scs-spec-"));
  try {
    writeFileSync(join(tmp, "SPEC.md"), t);
    const hash = spawnSync(process.execPath, [CHECK_SPEC, "--hash", join(tmp, "SPEC.md")], { encoding: "utf8" }).stdout.trim();
    return t.replace("state: Draft", "state: Approved\napproved_by: model").replace('spec_content_hash: ""', `spec_content_hash: ${hash}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** Run the two floor steps over a fresh world and return the contract they wrote. */
function writtenContract(kind = null) {
  const root = mkdtempSync(join(tmpdir(), "scs-"));
  try {
    const fd = join(root, "pharn", "features", NAME);
    mkdirSync(fd, { recursive: true });
    const spec = specText(kind);
    writeFileSync(join(fd, "SPEC.md"), spec);
    const hash = spec.match(/^spec_content_hash: ([0-9a-f]{64})$/m)[1];
    writeFileSync(
      join(fd, "AC-TESTS.md"),
      `---\nspec_id: ${NAME}\nspec_content_hash: ${hash}\n---\n\n## Files\n\n- \`${UNIT}\` — x\n\n## Mapping\n\n- AC-1 | unit | \`${UNIT}\` | src/demo.js#reset(): void\n`
    );
    mkdirSync(join(root, "tests", "ac"), { recursive: true });
    writeFileSync(join(root, UNIT), 'test("AC-1: resets", async () => { await import("../../src/demo.js"); });\n');
    // 7.37.0: the scope's PLAN (with an exclusion list) and the setter the scope shells, as an install places it
    writeFileSync(
      join(fd, "PLAN.md"),
      "## Files\n\n- `src/demo.js` — x\n- `app/[slug]/page.tsx` — x\n\n### Explicitly not touched\n\n- `docs/**` — x\n"
    );
    mkdirSync(join(root, ".claude", "hooks"), { recursive: true });
    copyFileSync(join(REPO, SETTER), join(root, SETTER));
    assert.equal(startContract(NAME, "pharn/features", root).code, 0, "fixture: --start");
    assert.equal(spawnSync(process.execPath, [LOCK, "--write", NAME], { cwd: root, encoding: "utf8" }).status, 0, "fixture: --write");
    const lockPath = join(fd, "AC-TESTS.lock.json");
    const lock = JSON.parse(readFileSync(lockPath, "utf8"));
    lock.red_run = {
      stamp_sha256: "a".repeat(64),
      files_sha256: filesDigest(lock.files),
      gates: [{ gate: "test", results_sha256: "b".repeat(64) }],
      acs: [{ id: "AC-1", tests: [`${UNIT}::AC-1: resets`] }],
    };
    writeFileSync(lockPath, JSON.stringify(lock, null, 2));
    const r = completeContract(NAME, "pharn/features", root);
    assert.equal(r.code, 0, JSON.stringify(r));
    return JSON.parse(readFileSync(join(fd, CONTRACT_NAME), "utf8"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// ── 1. a real validator agrees with the floor ───────────────────────────────────────────────────────────────────────

test(
  "ajv (draft-07) accepts the contract the floor writes for a full and for a quick world (CORE-538 AC 1)",
  { skip: AJV.skip ?? false },
  () => {
    const validate = new AJV.Ajv({ allErrors: true }).compile(SCHEMA_JSON);
    for (const kind of [null, "quick"]) {
      const c = writtenContract(kind);
      assert.deepEqual(
        Object.keys(c).sort(),
        [...APPROVED_KEYS, ...COMPLETED_KEYS, ...OPTIONAL_KEYS].sort(),
        `${kind ?? "full"}: a completed contract with its scope (CORE-539 AC 4 for the quick world)`
      );
      assert.deepEqual(c.scope.forbidden, ["docs/**"]);
      assert.ok(c.scope.allowed.includes("app/?slug?/page.tsx"), JSON.stringify(c.scope));
      assert.equal(validate(c), true, `${kind ?? "full"}: ${JSON.stringify(validate.errors)}`);
      assert.equal(shapeError(c), null);
      // the approved part alone (what --start writes) is valid too, and so is a contract without its scope (7.36.0)
      const approved = Object.fromEntries(APPROVED_KEYS.map((k) => [k, c[k]]));
      assert.equal(validate(approved), true, JSON.stringify(validate.errors));
      const unscoped = { ...c };
      delete unscoped.scope;
      assert.equal(validate(unscoped), true, JSON.stringify(validate.errors));
    }
  }
);

test("ajv and the floor validator both reject each mutant", { skip: AJV.skip ?? false }, () => {
  const validate = new AJV.Ajv({ allErrors: true }).compile(SCHEMA_JSON);
  const base = writtenContract();
  const mutants = {
    "an extra top-level key": (c) => (c.extra = 1),
    "no criteria": (c) => delete c.criteria,
    "tests without pinned": (c) => delete c.pinned,
    "another schema": (c) => (c.schema = "spec-contract/2"),
    "a spec.id that is no slug": (c) => (c.spec.id = "Not A Slug"),
    "an extra spec key": (c) => (c.spec.extra = 1),
    "a short content_hash": (c) => (c.spec.content_hash = "abc"),
    "a control character in spec.path": (c) => (c.spec.path = "a\u007fb"),
    "approval.by a person": (c) => (c.approval.by = "human"),
    "empty criteria": (c) => (c.criteria = []),
    "a malformed AC id": (c) => (c.criteria[0].id = "AC-0"),
    "an empty tests array": (c) => (c.tests = []),
    "a test id over the bound": (c) => (c.tests[0].test = "x".repeat(MAX_STRING + 1)),
    "an uppercase sha256": (c) => (c.pinned[0].sha256 = "A".repeat(64)),
    "a scope without forbidden": (c) => (c.scope = { allowed: [] }),
    "an empty glob": (c) => (c.scope = { allowed: [""], forbidden: [] }),
    "a glob pharn-ci rejects (brackets)": (c) => (c.scope.allowed = ["app/[slug]/page.tsx"]),
    "a glob with a leading slash": (c) => (c.scope.forbidden = ["/etc/x"]),
    "a glob with ** inside a segment": (c) => (c.scope.forbidden = ["a/**b"]),
    "a glob over 1024 characters": (c) => (c.scope.forbidden = ["x".repeat(MAX_GLOB + 1)]),
  };
  for (const [what, mutate] of Object.entries(mutants)) {
    const c = JSON.parse(JSON.stringify(base));
    mutate(c);
    assert.equal(validate(c), false, `ajv accepted ${what}`);
    assert.notEqual(shapeError(c), null, `the floor accepted ${what}`);
  }
});

// ── 2. the schema's sets, enums and patterns are the floor's ────────────────────────────────────────────────────────

const props = (node) => Object.keys(node.properties).sort();
const deref = (node) => (node.$ref ? SCHEMA_JSON.definitions[node.$ref.replace("#/definitions/", "")] : node);

test("schema ↔ floor: every object is closed, and its property and required sets are the floor's key sets, both ways", () => {
  const s = SCHEMA_JSON;
  assert.equal(s.$schema, "http://json-schema.org/draft-07/schema#");
  assert.deepEqual(props(s), [...APPROVED_KEYS, ...COMPLETED_KEYS, ...OPTIONAL_KEYS].sort());
  assert.deepEqual([...s.required].sort(), [...APPROVED_KEYS].sort());
  assert.deepEqual(s.dependencies, { pinned: ["tests"], tests: ["pinned"] });
  const objects = {
    "": [s, null],
    spec: [s.properties.spec, SPEC_KEYS],
    approval: [s.properties.approval, APPROVAL_KEYS],
    "criteria[]": [s.properties.criteria.items, CRITERION_KEYS],
    "tests[]": [s.properties.tests.items, TEST_KEYS],
    "pinned[]": [s.properties.pinned.items, PINNED_KEYS],
    scope: [s.properties.scope, SCOPE_KEYS],
  };
  for (const [at, [node, keys]] of Object.entries(objects)) {
    assert.equal(node.type, "object", at);
    assert.equal(node.additionalProperties, false, `${at} is closed`);
    if (keys) {
      assert.deepEqual(props(node), [...keys].sort(), `${at} properties`);
      assert.deepEqual([...node.required].sort(), [...keys].sort(), `${at} required`);
    }
  }
  for (const k of ["criteria", "tests", "pinned"]) assert.equal(s.properties[k].minItems, 1, `${k} is non-empty`);
});

test("schema ↔ floor: the const, the enum, the patterns and the string bound are the floor's", () => {
  const s = SCHEMA_JSON;
  assert.equal(s.properties.schema.const, SCHEMA);
  assert.deepEqual(s.properties.approval.properties.by.enum, [...APPROVAL_BY]);
  assert.equal(SCHEMA_JSON.definitions.acId.pattern, AC_ID_RE.source);
  assert.equal(SCHEMA_JSON.definitions.sha256.pattern, HEX64_RE.source);
  assert.equal(s.properties.spec.properties.id.pattern, SLUG_RE.source);
  for (const node of [
    s.properties.spec.properties.path,
    s.properties.tests.items.properties.test,
    s.properties.pinned.items.properties.path,
  ]) {
    const d = deref(node);
    assert.equal(d.maxLength, MAX_STRING);
    assert.equal(d.minLength, 1);
    const re = new RegExp(d.pattern);
    assert.equal(re.test("a\u0000b") || re.test("a\u001fb") || re.test("a\u007fb"), false, "no control character");
    assert.equal(re.test("tests/a b.js::AC-1: é"), true, "the control: an ordinary id passes");
  }
  // 7.37.0: scope entries are pharn-ci globs — the schema's `glob` is the floor's GLOB_RE and MAX_GLOB, and agrees with
  // globError on a sample of each rule (the full production list is pharn/floor/spec-contract.test.mjs's)
  for (const node of [s.properties.scope.properties.allowed.items, s.properties.scope.properties.forbidden.items]) {
    assert.equal(deref(node), SCHEMA_JSON.definitions.glob);
  }
  const glob = SCHEMA_JSON.definitions.glob;
  assert.equal(glob.pattern, GLOB_RE.source);
  assert.equal(glob.maxLength, MAX_GLOB);
  assert.equal(glob.minLength, 1);
  const re = new RegExp(glob.pattern);
  for (const g of ["src/**", "app/?slug?/page.tsx", "/a", "!a", "a/", "a//b", "a/../b", "a\\b", "a/[b]", "a/**b", "a\u0001b"]) {
    assert.equal(re.test(g), globError(g) === null, g);
  }
  assert.equal(deref(s.properties.criteria.items.properties.id), SCHEMA_JSON.definitions.acId);
  assert.equal(deref(s.properties.tests.items.properties.criterion), SCHEMA_JSON.definitions.acId);
  assert.equal(deref(s.properties.spec.properties.content_hash), SCHEMA_JSON.definitions.sha256);
  assert.equal(deref(s.properties.pinned.items.properties.sha256), SCHEMA_JSON.definitions.sha256);
});

// ── 3. the installer receives both files ────────────────────────────────────────────────────────────────────────────

test("pharn-install.json lists the writer and the schema as managed floor files (CORE-538 AC 7)", () => {
  const manifest = JSON.parse(readFileSync(join(REPO, "pharn-install.json"), "utf8"));
  for (const path of ["pharn/floor/spec-contract.mjs", "pharn/floor/spec-contract.v1.schema.json"]) {
    const entry = manifest.files.find((f) => f.path === path);
    assert.ok(entry, `${path} is not in pharn-install.json — run npm run docs:generate`);
    assert.equal(entry.dest, path);
    assert.equal(entry.surface, "floor");
  }
  assert.equal(
    manifest.files.some((f) => f.path === "pharn/floor/spec-contract.test.mjs"),
    false,
    "the control: the floor's test never ships"
  );
});
