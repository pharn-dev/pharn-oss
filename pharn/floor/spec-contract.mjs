#!/usr/bin/env node
// pharn/floor/spec-contract.mjs — write and check `pharn/features/<name>/spec-contract.json`, the small tool-neutral
// file a CI reader (pharn-ci) compares a pull request against. Contract: pharn/pharn-contracts/spec-contract.md; the
// schema's tool-neutral half: pharn/floor/spec-contract.v1.schema.json (draft-07).
//
// The contract RESTATES facts two other files hold (L35, deliberately: a reader outside PHARN gets one small file, not
// our lock). So it is never a second authority: every value is DERIVED here from the pinned SPEC and the validated
// AC-TESTS lock, and `--check` re-derives and compares. No PHARN gate reads the contract.
//
//   --start <name>     /pharn-spec, after the SPEC is pinned: writes the APPROVED part — schema, spec {id,
//                      content_hash, path}, approval {by}, criteria [{id}] — replacing any earlier contract.
//   --complete <name>  /pharn-test, after its red run is recorded: re-derives the approved part and REFUSES if the one
//                      on disk differs (`approved-part-changed`, nothing written); then adds the COMPLETED part — tests
//                      [{criterion, test}] from the lock's red_run.acs and pinned [{path, sha256}] = the lock's files.
//                      No contract on disk (a SPEC pinned before 7.36.0) → the approved part is written too, with a NOTE.
//   --check <name>     re-derives both parts and compares; the bytes must be the canonical ones.
//
// CANONICAL BYTES: keys sorted at every level, JSON.stringify(v, null, 2), one trailing LF; arrays in the writer's
// fixed order (criteria and tests by AC number, a criterion's tests in the lock's order, pinned by path). Two runs over
// the same inputs write the same bytes.
//
// `approval.by` is `model` when the SPEC's frontmatter `approved_by` reads `model` (`/pharn-spec --model-approve`), else
// `unstated` — the file does not say who approved. It never names a person (LIMITS §1d).
//
// Exit: --start     0 WROTE · 1 RED (spec-not-approved, spec-id-mismatch, criteria-unusable) · 2 UNUSABLE (usage,
//                     slug, unreadable SPEC, approval check crashed) · 3 NOT-APPLICABLE (a legacy SPEC: no criteria ids)
//       --complete  0 WROTE · 1 RED (the --start kinds, approved-part-changed, lock-red, lock-spec-mismatch,
//                     criteria-mismatch) · 2 UNUSABLE (also: no lock, a lock or contract that is not the closed shape)
//                     · 3 NOT-APPLICABLE (a legacy SPEC, or a bootstrap lock — no test was pinned, the contract keeps
//                     its approved part only)
//       --check     0 GREEN · 1 RED (not-canonical, spec-id-mismatch, spec-path-mismatch, hash-mismatch,
//                     criteria-mismatch, approval-mismatch, spec-not-approved, criteria-unusable, tests-mismatch,
//                     pinned-mismatch, lock-spec-mismatch, lock-red) · 2 UNUSABLE (contract-malformed, an unusable
//                     lock beside a completed contract, approval check crashed) · 3 NOT-APPLICABLE (no contract)
//
// FLOOR: the contract equals what the SPEC pin (content-hash, re-verified by check-spec-approved.mjs, shelled) and the
// lock (checkLock, its own content-hash check) yield, by equality over closed shapes (enum/regex). NOT GUARANTEED (P0):
// who approved, or that the tests ran — the SPEC, the lock and the contract are all files in the writable tree, so a
// self-consistent rewrite of the three passes (agreement, not provenance; LIMITS §9). A Bash write reaches the file
// (LIMITS §6).
//
// TRUST (P2): from the SPEC only frontmatter scalars (frontmatter-core.mjs readField) and criteria ids
// (spec-template-core.mjs specAcceptanceCriteria) are read; test ids are copied from the shape-checked lock as data and
// never printed; every parsed value quoted in a refusal goes through the total `shown()`.
//
// Usage:
//   node pharn/floor/spec-contract.mjs (--start | --complete | --check) <name> [--base <features-dir>]
//     <features-dir> defaults to `pharn/features`; paths resolve against the current directory (the project root).

import "./runtime-floor.mjs";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { matchFrontmatter, readField } from "./frontmatter-core.mjs";
import { specAcceptanceCriteria } from "./spec-template-core.mjs";
import { DEFAULT_BASE, LOCK_NAME, SPEC_NAME, checkLock, lockShapeError, modeOf } from "./ac-tests-lock.mjs";
import { childCrashedLine, crashedDetail, shelledVerdict } from "./shelled-verdict-core.mjs";
import { FEATURE_SLUG_RE } from "./gate-run-core.mjs";

export const SCHEMA = "spec-contract/1";
export const CONTRACT_NAME = "spec-contract.json";
/** The approved part's keys (written by --start), the completed part's (added by --complete, both or neither), and the
 *  optional scope (D4; nothing writes it in 7.36.0). */
export const APPROVED_KEYS = Object.freeze(["approval", "criteria", "schema", "spec"]);
export const COMPLETED_KEYS = Object.freeze(["pinned", "tests"]);
export const OPTIONAL_KEYS = Object.freeze(["scope"]);
export const SPEC_KEYS = Object.freeze(["content_hash", "id", "path"]);
export const APPROVAL_KEYS = Object.freeze(["by"]);
export const APPROVAL_BY = Object.freeze(["model", "unstated"]);
export const CRITERION_KEYS = Object.freeze(["id"]);
export const TEST_KEYS = Object.freeze(["criterion", "test"]);
export const PINNED_KEYS = Object.freeze(["path", "sha256"]);
export const SCOPE_KEYS = Object.freeze(["allowed", "forbidden"]);
export const AC_ID_RE = /^AC-[1-9][0-9]*$/;
export const HEX64_RE = /^[0-9a-f]{64}$/;
export const SLUG_RE = FEATURE_SLUG_RE;
/** The longest string value (a test id, a path, a glob) — the lock's own bound on a test id. */
export const MAX_STRING = 4096;
const CHECK_SPEC_APPROVED = join(dirname(fileURLToPath(import.meta.url)), "check-spec-approved.mjs");

/** A value quoted into a refusal — TOTAL: a value JSON cannot render, or whose rendering throws, prints as its tag. */
export function shown(v) {
  try {
    const s = JSON.stringify(v);
    const out = s === undefined ? String(v) : s;
    return out.length > 200 ? `${out.slice(0, 200)}…` : out;
  } catch {
    return Object.prototype.toString.call(v);
  }
}

const isObject = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
const exactKeys = (o, keys) => isObject(o) && Object.keys(o).sort().join(",") === [...keys].sort().join(",");
const acNum = (id) => Number(id.slice(3));
const isUnique = (xs) => new Set(xs).size === xs.length;
const isSorted = (xs) => xs.join("\n") === [...xs].sort().join("\n");

/** A non-empty string of at most MAX_STRING characters with no control character. */
export function cleanString(v) {
  if (typeof v !== "string" || v.length === 0 || v.length > MAX_STRING) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return false;
  }
  return true;
}

/** Sort every object's keys, recursively; arrays keep their order. */
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (isObject(v))
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, sortKeys(v[k])])
    );
  return v;
}

/** The canonical bytes of a contract value. */
export function canonicalBytes(v) {
  return `${JSON.stringify(sortKeys(v), null, 2)}\n`;
}

/** The contract's shape, closed at every level (L36). A reason string, or null when well-formed. */
export function shapeError(c) {
  if (!isObject(c)) return "the contract is not a JSON object";
  const keys = Object.keys(c);
  const allowed = new Set([...APPROVED_KEYS, ...COMPLETED_KEYS, ...OPTIONAL_KEYS]);
  const extra = keys.filter((k) => !allowed.has(k));
  if (extra.length) return `the contract has key(s) the schema does not define: ${extra.map(shown).join(", ")}`;
  const missing = APPROVED_KEYS.filter((k) => !keys.includes(k));
  if (missing.length) return `the contract lacks ${missing.join(", ")}`;
  if (Object.hasOwn(c, "tests") !== Object.hasOwn(c, "pinned")) return "tests and pinned are written together, never one alone";
  if (c.schema !== SCHEMA) return `schema is ${shown(c.schema)}, not ${shown(SCHEMA)}`;
  const s = c.spec;
  if (!exactKeys(s, SPEC_KEYS) || typeof s.id !== "string" || !SLUG_RE.test(s.id))
    return `spec is not exactly {${SPEC_KEYS.join(", ")}} with a slug id`;
  if (typeof s.content_hash !== "string" || !HEX64_RE.test(s.content_hash)) return "spec.content_hash is not a sha256";
  if (!cleanString(s.path)) return "spec.path is not a clean path";
  if (!exactKeys(c.approval, APPROVAL_KEYS) || !APPROVAL_BY.includes(c.approval.by))
    return `approval is not exactly {by: ${APPROVAL_BY.join(" | ")}}`;
  if (!Array.isArray(c.criteria) || c.criteria.length === 0) return "criteria is not a non-empty array";
  for (const k of c.criteria) {
    if (!exactKeys(k, CRITERION_KEYS) || typeof k.id !== "string" || !AC_ID_RE.test(k.id))
      return "a criteria entry is not exactly {id: AC-<n>}";
  }
  const ids = c.criteria.map((k) => k.id);
  const nums = ids.map(acNum);
  if (!isUnique(ids) || nums.join(",") !== [...nums].sort((a, b) => a - b).join(","))
    return "criteria is not unique and sorted by AC number";
  if (Object.hasOwn(c, "tests")) {
    if (!Array.isArray(c.tests) || c.tests.length === 0) return "tests is not a non-empty array";
    for (const t of c.tests) {
      if (!exactKeys(t, TEST_KEYS) || typeof t.criterion !== "string" || !AC_ID_RE.test(t.criterion) || !cleanString(t.test))
        return "a tests entry is not exactly {criterion: AC-<n>, test: a clean test id}";
    }
    // The one order the writer produces: criteria order, each criterion's tests unique and sorted, at least one each.
    const order = ids.flatMap((id) => {
      const mine = c.tests.filter((t) => t.criterion === id).map((t) => t.test);
      return mine.length > 0 && isUnique(mine) && isSorted(mine) ? mine.map((test) => `${id}\0${test}`) : [`${id}\0`];
    });
    if (order.join("\n") !== c.tests.map((t) => `${t.criterion}\0${t.test}`).join("\n"))
      return "tests is not grouped by criterion in criteria order, each criterion's tests unique and sorted, with at least one per criterion";
    if (!Array.isArray(c.pinned) || c.pinned.length === 0) return "pinned is not a non-empty array";
    for (const p of c.pinned) {
      if (!exactKeys(p, PINNED_KEYS) || !cleanString(p.path) || typeof p.sha256 !== "string" || !HEX64_RE.test(p.sha256))
        return "a pinned entry is not exactly {path, sha256}";
    }
    const paths = c.pinned.map((p) => p.path);
    if (!isUnique(paths) || !isSorted(paths)) return "pinned is not unique and sorted by path";
  }
  if (Object.hasOwn(c, "scope")) {
    if (!exactKeys(c.scope, SCOPE_KEYS)) return `scope is not exactly {${SCOPE_KEYS.join(", ")}}`;
    for (const k of SCOPE_KEYS) {
      const xs = c.scope[k];
      if (!Array.isArray(xs) || !xs.every(cleanString) || !isUnique(xs)) return `scope.${k} is not an array of unique clean globs`;
    }
  }
  return null;
}

/** Is the SPEC Approved and un-drifted? Shelled to check-spec-approved.mjs (the one implementation of that verdict),
 *  read through shelled-verdict-core.mjs: `{red, crash}`, both null when it is. `script` exists for the tests, which
 *  reach the crash branch through a script that exits 2. */
export function specApproval(specPath, root, script = CHECK_SPEC_APPROVED) {
  const r = spawnSync(process.execPath, [script, resolve(root, specPath)], { encoding: "utf8" });
  const verdict = shelledVerdict(r);
  if (verdict === "green") return { red: null, crash: null };
  if (verdict === "red") return { red: `${specPath} is not an Approved, un-drifted SPEC (check-spec-approved.mjs exit 1)`, crash: null };
  return { red: null, crash: crashedDetail("check-spec-approved.mjs", r, "the SPEC's approval was not checked") };
}

const specPathOf = (name, base) => [base, name, SPEC_NAME].join("/");
const contractPathOf = (name, base) => [base, name, CONTRACT_NAME].join("/");

/** The APPROVED part, derived from the pinned SPEC: `{ok: true, part}` or `{ok: false, code, lines}` — code 1 RED, 2
 *  UNUSABLE, 3 NOT-APPLICABLE (a legacy SPEC). `approve` is the approval verdict (the shelled check; a test passes a
 *  stub to reach the crash branch). */
export function approvedPart(name, base, root, approve = specApproval) {
  const specPath = specPathOf(name, base);
  let text;
  try {
    text = readFileSync(resolve(root, specPath), "utf8");
  } catch (e) {
    return { ok: false, code: 2, lines: [`UNUSABLE — ${specPath} is not readable: ${e.code ?? e.message}`] };
  }
  const ac = specAcceptanceCriteria(text);
  if (!ac.templated)
    return {
      ok: false,
      code: 3,
      lines: [`NOT-APPLICABLE — ${specPath} is a legacy SPEC (no spec_template): it has no criteria ids, so no contract`],
    };
  // The reads that need no spawn first: the criteria ids, then the slug the file is filed under.
  const ids = ac.sections === 1 ? ac.items.map((i) => i.id) : [];
  if (ids.length === 0 || !isUnique(ids))
    return {
      ok: false,
      code: 1,
      lines: [`RED — criteria-unusable: ${specPath} has no single \`## Acceptance Criteria\` section with unique AC ids`],
    };
  const fm = matchFrontmatter(text)[1];
  const id = readField(fm, "spec_id");
  if (id !== name)
    return { ok: false, code: 1, lines: [`RED — spec-id-mismatch: ${specPath} has spec_id ${shown(id)}, not ${shown(name)}`] };
  const approval = approve(specPath, root);
  if (approval.crash) return { ok: false, code: 2, lines: [childCrashedLine(approval.crash)] };
  if (approval.red) return { ok: false, code: 1, lines: [`RED — spec-not-approved: ${approval.red}`] };
  return {
    ok: true,
    part: {
      schema: SCHEMA,
      spec: { id, content_hash: readField(fm, "spec_content_hash"), path: specPath },
      approval: { by: readField(fm, "approved_by") === "model" ? "model" : "unstated" },
      criteria: [...ids].sort((a, b) => acNum(a) - acNum(b)).map((x) => ({ id: x })),
    },
  };
}

/** The COMPLETED part, read from the validated lock against an approved part: `{ok: true, tests, pinned}` or `{ok:
 *  false, code, lines}` — code 1 RED, 2 UNUSABLE (no lock, not the closed shape), 3 NOT-APPLICABLE (a bootstrap lock). */
export function completedPart(name, base, root, part) {
  const lockPath = [base, name, LOCK_NAME].join("/");
  let lock;
  try {
    lock = JSON.parse(readFileSync(resolve(root, lockPath), "utf8"));
  } catch (e) {
    return { ok: false, code: 2, lines: [`UNUSABLE — ${lockPath} is missing or not JSON: ${e.code ?? e.message}`] };
  }
  const shape = lockShapeError(lock, name);
  if (shape) return { ok: false, code: 2, lines: [`UNUSABLE — ${lockPath}: ${shape}`] };
  if (modeOf(lock) === "bootstrap")
    return {
      ok: false,
      code: 3,
      lines: [`NOT-APPLICABLE — ${lockPath} is a BOOTSTRAP lock: no test was pinned, so the contract keeps its approved part only`],
    };
  // A test-first lock's check spawns nothing, so it has no crash to report (checkLock returns `crash: null` for it).
  const { reds } = checkLock(lock, name, base, { requireRedRun: true, root });
  if (reds.length) return { ok: false, code: 1, lines: reds.map((r) => `RED — lock-red: ${r}`) };
  const lines = [];
  if (lock.spec.spec_id !== part.spec.id || lock.spec.spec_content_hash !== part.spec.content_hash)
    lines.push(`RED — lock-spec-mismatch: ${lockPath} pins spec ${shown(lock.spec.spec_id)} at another spec_content_hash than the SPEC's`);
  const lockIds = lock.red_run.acs.map((a) => a.id);
  const specIds = part.criteria.map((k) => k.id);
  if (lockIds.join(",") !== specIds.join(","))
    lines.push(`RED — criteria-mismatch: ${lockPath} red_run covers ${lockIds.join(", ")}; the SPEC's criteria are ${specIds.join(", ")}`);
  if (lines.length) return { ok: false, code: 1, lines };
  return {
    ok: true,
    tests: lock.red_run.acs.flatMap((a) => a.tests.map((test) => ({ criterion: a.id, test }))),
    pinned: lock.files.map((f) => ({ path: f.path, sha256: f.sha256 })),
  };
}

/** The approved part of a parsed contract (its APPROVED_KEYS only). */
const approvedOf = (c) => Object.fromEntries(APPROVED_KEYS.map((k) => [k, c[k]]));

/** Read and shape-check the contract on disk: `{state: "absent"}`, `{state: "ok", value, raw}`, or `{state: "bad",
 *  line}` (UNUSABLE, exit 2). */
function loadContract(path, root) {
  let raw;
  try {
    raw = readFileSync(resolve(root, path), "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return { state: "absent" };
    return { state: "bad", line: `UNUSABLE — contract-malformed: ${path} is not readable: ${e.code ?? e.message}` };
  }
  let value;
  try {
    value = JSON.parse(raw);
  } catch (e) {
    return { state: "bad", line: `UNUSABLE — contract-malformed: ${path} is not JSON: ${e.message}` };
  }
  const shape = shapeError(value);
  if (shape) return { state: "bad", line: `UNUSABLE — contract-malformed: ${path}: ${shape}` };
  return { state: "ok", value, raw };
}

/** Atomic: the canonical bytes to a sibling temp file, then a rename over the contract. */
function writeContract(path, root, value) {
  const abs = resolve(root, path);
  const tmp = `${abs}.tmp-${process.pid}`;
  writeFileSync(tmp, canonicalBytes(value));
  renameSync(tmp, abs);
}

/** `--start`: write the approved part. `{code, lines}`. */
export function startContract(name, base, root) {
  const ap = approvedPart(name, base, root);
  if (!ap.ok) return { code: ap.code, lines: ap.lines };
  const path = contractPathOf(name, base);
  writeContract(path, root, ap.part);
  return {
    code: 0,
    lines: [`WROTE — ${path}: the approved part (${ap.part.criteria.length} criteria, approval.by ${ap.part.approval.by})`],
  };
}

/** `--complete`: refuse a changed approved part, then add the tests and pinned files from the lock. `{code, lines}`. */
export function completeContract(name, base, root) {
  const ap = approvedPart(name, base, root);
  if (!ap.ok) return { code: ap.code, lines: ap.lines };
  const path = contractPathOf(name, base);
  const lines = [];
  const on = loadContract(path, root);
  if (on.state === "bad") return { code: 2, lines: [on.line] };
  if (on.state === "absent") {
    lines.push(`NOTE — ${path} did not exist (a SPEC pinned before 7.36.0): its approved part is written now, from the pinned SPEC`);
  } else if (canonicalBytes(approvedOf(on.value)) !== canonicalBytes(ap.part)) {
    return {
      code: 1,
      lines: [
        `RED — approved-part-changed: ${path}'s approved part is not what the pinned SPEC yields — it was edited after /pharn-spec, ` +
          `or the SPEC was re-pinned without /pharn-spec's --start; re-run \`node pharn/floor/spec-contract.mjs --start ${name}\` ` +
          `from /pharn-spec Step 5 — nothing written`,
      ],
    };
  }
  const cp = completedPart(name, base, root, ap.part);
  if (!cp.ok) return { code: cp.code, lines: [...lines, ...cp.lines] };
  // A lock fact the contract cannot hold (a control character in a pinned path) is written as read; the --check that
  // follows in /pharn-test Step 6b reports it as contract-malformed.
  writeContract(path, root, { ...ap.part, tests: cp.tests, pinned: cp.pinned });
  lines.push(`WROTE — ${path}: ${ap.part.criteria.length} criteria, ${cp.tests.length} test(s), ${cp.pinned.length} pinned file(s)`);
  return { code: 0, lines };
}

/** The completed part's comparison against the lock, for `--check`: RED reasons, or `{unusable}` lines (exit 2). */
function completedReds(c, name, base, root, want) {
  const cp = completedPart(name, base, root, want);
  if (cp.code === 2) return { unusable: cp.lines };
  if (cp.code === 3) return { reds: ["tests-mismatch: the contract carries tests, but the lock is a BOOTSTRAP lock that pins none"] };
  if (!cp.ok) return { reds: cp.lines.map((l) => l.replace(/^RED — /, "")) };
  const reds = [];
  if (canonicalBytes(c.tests) !== canonicalBytes(cp.tests))
    reds.push(`tests-mismatch: the contract's tests (${c.tests.length}) are not the lock's red_run tests (${cp.tests.length})`);
  if (canonicalBytes(c.pinned) !== canonicalBytes(cp.pinned))
    reds.push(`pinned-mismatch: the contract's pinned files (${c.pinned.length}) are not the lock's files (${cp.pinned.length})`);
  return { reds };
}

/** `--check`: re-derive both parts and compare. `{code, lines}`. */
export function checkContract(name, base, root) {
  const path = contractPathOf(name, base);
  const on = loadContract(path, root);
  if (on.state === "absent")
    return { code: 3, lines: [`NOT-APPLICABLE — no-contract: ${path} does not exist (a feature from before 7.36.0)`] };
  if (on.state === "bad") return { code: 2, lines: [on.line] };
  const c = on.value;
  const reds = [];
  if (canonicalBytes(c) !== on.raw)
    reds.push(`not-canonical: ${path} is not in canonical bytes (sorted keys, 2-space indent, one trailing LF)`);
  const ap = approvedPart(name, base, root);
  if (ap.code === 2) return { code: 2, lines: ap.lines };
  if (ap.code === 3) reds.push(`criteria-mismatch: ${specPathOf(name, base)} is no longer templated, so it yields no criteria`);
  else if (!ap.ok) reds.push(...ap.lines.map((l) => l.replace(/^RED — /, "")));
  else {
    const want = ap.part;
    if (c.spec.id !== want.spec.id)
      reds.push(`spec-id-mismatch: the contract's spec.id is ${shown(c.spec.id)}, not ${shown(want.spec.id)}`);
    if (c.spec.path !== want.spec.path)
      reds.push(`spec-path-mismatch: the contract's spec.path is ${shown(c.spec.path)}, not ${shown(want.spec.path)}`);
    if (c.spec.content_hash !== want.spec.content_hash)
      reds.push("hash-mismatch: the contract's spec.content_hash is not the SPEC's spec_content_hash");
    if (canonicalBytes(c.criteria) !== canonicalBytes(want.criteria))
      reds.push(
        `criteria-mismatch: the contract lists ${c.criteria.map((k) => k.id).join(", ")}; the SPEC's criteria are ${want.criteria.map((k) => k.id).join(", ")}`
      );
    if (c.approval.by !== want.approval.by)
      reds.push(`approval-mismatch: the contract's approval.by is ${shown(c.approval.by)}, the SPEC yields ${shown(want.approval.by)}`);
    if (Object.hasOwn(c, "tests")) {
      const done = completedReds(c, name, base, root, want);
      if (done.unusable) return { code: 2, lines: done.unusable };
      reds.push(...done.reds);
    }
  }
  if (reds.length) return { code: 1, lines: [...reds.map((r) => `RED — ${r}`), "", `RED — ${reds.length} spec-contract check(s) failed`] };
  const part = Object.hasOwn(c, "tests")
    ? `${c.tests.length} test(s) and ${c.pinned.length} pinned file(s) match the lock`
    : "the approved part only";
  return {
    code: 0,
    lines: [
      `GREEN — ${path}: the approved part matches the pinned SPEC; ${part}. NOTE (P0): agreement between files, never who approved or that the tests ran.`,
    ],
  };
}

const USAGE = "usage: spec-contract.mjs (--start | --complete | --check) <name> [--base <features-dir>]";
const MODES = Object.freeze({ "--start": startContract, "--complete": completeContract, "--check": checkContract });

/** The CLI: `argv` as process.argv, `cwd` the project root. Prints the lines and returns the exit code. */
export function main(argv, cwd = process.cwd()) {
  const [mode, name, ...rest] = argv.slice(2);
  const based = rest.length === 2 && rest[0] === "--base" && typeof rest[1] === "string" && rest[1] !== "" && !rest[1].startsWith("--");
  if (!Object.hasOwn(MODES, mode ?? "") || typeof name !== "string" || !SLUG_RE.test(name) || (rest.length !== 0 && !based)) {
    console.log(USAGE);
    return 2;
  }
  const r = MODES[mode](name, based ? rest[1] : DEFAULT_BASE, cwd);
  for (const l of r.lines) console.log(l);
  return r.code;
}

if (import.meta.main) process.exit(main(process.argv));
