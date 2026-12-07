#!/usr/bin/env node
// pharn/floor/spec-contract.mjs — write and check `pharn/features/<name>/spec-contract.json`, the small tool-neutral
// file a CI reader (pharn-ci) compares a pull request against. Contract: pharn/pharn-contracts/spec-contract.md; the
// schema's tool-neutral half: pharn/floor/spec-contract.v1.schema.json (draft-07).
//
// The contract RESTATES facts two other files hold (L35, deliberately: a reader outside PHARN gets one small file, not
// our lock). So it is never a second authority: every value is DERIVED here from the pinned SPEC and the validated
// AC-TESTS lock (and, since 7.37.0, the PLAN), and `--check` re-derives and compares. One PHARN gate reads it since
// 7.37.0: check-test-stage.mjs shells `--check-scope`, so a PLAN edited after /pharn-test stops the build.
//
//   --start <name>     /pharn-spec, after the SPEC is pinned: writes the APPROVED part — schema, spec {id,
//                      content_hash, path}, approval {by}, criteria [{id}] — replacing any earlier contract.
//   --complete <name>  /pharn-test, after its red run is recorded: re-derives the approved part and REFUSES if the one
//                      on disk differs (`approved-part-changed`, nothing written); then adds the COMPLETED part — tests
//                      [{criterion, test}] from the lock's red_run.acs and pinned [{path, sha256}] = the lock's files —
//                      and (7.37.0) the SCOPE. A bootstrap lock pins no test: the approved part and the scope only.
//                      No contract on disk (a SPEC pinned before 7.36.0) → the approved part is written too, with a NOTE.
//   --check <name>     re-derives every part present and compares; the bytes must be the canonical ones.
//   --scope <name>     (7.37.0, read-only, /pharn-plan Step 4b) derives the scope and prints its counts, so a refusal
//                      surfaces where the lists are written rather than after the red run (L83).
//   --check-scope <name>  (7.37.0, read-only, shelled by check-test-stage.mjs) re-derives the scope and compares it with
//                      the contract's; no contract, or one without a scope, is NOT-APPLICABLE.
//
// THE SCOPE (7.37.0) — `scope {allowed, forbidden}`, pharn-ci glob syntax, each list sorted and unique:
//   allowed   = the PLAN's `## Files` ∪ AC-TESTS.md's `## Files` (absent → none) ∪ `<features-dir>/<name>/**`. Both
//               files are first put through the writes-scope setter's own `--check` (shelled, never copied — L69), so
//               the contract never lists a path the build's setter refuses; then read by plan-files-core.mjs
//               `pathsFromPlanFiles` + `scopedPath` (AC-TESTS.md: ac-tests-lock.mjs `scopedFilesOf`).
//   forbidden = the items of the PLAN's `### Explicitly not touched` subsection, read with the `## Files` grammar
//               itself (a synthetic copy of the PLAN: every line before the heading blanked, the heading replaced by
//               `## Files`, so a refusal's line numbers ARE the PLAN's). A glob is allowed there; a placeholder is not.
//   To a glob (`toGlob`): a leading `./` stripped, `//` collapsed, a trailing `/` → `/**`, each `[ ] { }` and a
//   leading `!` → `?` (pharn-ci has no escape syntax). `globError` then models pharn-ci's documented rules (pharn-ci
//   e1c0cf4d, `parseExcludePattern` — known so far, L67; the drift check is pharn-ci CORE-476's) plus a `.` segment and
//   the contract's control-character rule. An allowed path with a symlink component (lstat walk from the root) refuses.
//   RED kinds: plan-scope-refused, exclusions-unusable, scope-unexpressible, scope-symlink; at --check and
//   --check-scope also scope-changed. BOUND: the setter's crash and its refusal share exit 1, so a crash reads as
//   plan-scope-refused — fail-closed (the build's own setter call stops the same way).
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
//                     criteria-mismatch, the four scope kinds) · 2 UNUSABLE (also: no lock, a lock or contract that is
//                     not the closed shape, an unreadable PLAN, no setter) · 3 NOT-APPLICABLE (a legacy SPEC). Until
//                     7.37.0 a bootstrap lock exited 3 and wrote nothing; it now writes the approved part and the scope.
//       --check     0 GREEN · 1 RED (not-canonical, spec-id-mismatch, spec-path-mismatch, hash-mismatch,
//                     criteria-mismatch, approval-mismatch, spec-not-approved, criteria-unusable, tests-mismatch,
//                     pinned-mismatch, lock-spec-mismatch, lock-red, scope-changed and the scope kinds) · 2 UNUSABLE
//                     (contract-malformed, an unusable lock beside a completed contract, approval check crashed, a
//                     scope that cannot be re-derived) · 3 NOT-APPLICABLE (no contract)
//       --scope     0 SCOPE · 1 RED (the four scope kinds) · 2 UNUSABLE · 3 NOT-APPLICABLE (a legacy SPEC)
//       --check-scope  0 GREEN · 1 RED (scope-changed, the four scope kinds) · 2 UNUSABLE (contract-malformed, a scope
//                     that cannot be re-derived) · 3 NOT-APPLICABLE (no contract, or a contract without a scope)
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
//   node pharn/floor/spec-contract.mjs (--start | --complete | --check | --scope | --check-scope) <name>
//     [--base <features-dir>]
//     <features-dir> defaults to `pharn/features`; paths resolve against the current directory (the project root).

import "./runtime-floor.mjs";
import { existsSync, lstatSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { matchFrontmatter, readField } from "./frontmatter-core.mjs";
import { specAcceptanceCriteria } from "./spec-template-core.mjs";
import { DEFAULT_BASE, LOCK_NAME, MAPPING_NAME, SPEC_NAME, checkLock, lockShapeError, modeOf, scopedFilesOf } from "./ac-tests-lock.mjs";
import { scopedPath } from "./ac-tests-core.mjs";
import { LINE_SPLIT_RE, clean, pathsFromPlanFiles, scanLines } from "./plan-files-core.mjs";
import { childCrashedLine, crashedDetail, shelledVerdict } from "./shelled-verdict-core.mjs";
import { FEATURE_SLUG_RE } from "./gate-run-core.mjs";

export const SCHEMA = "spec-contract/1";
export const CONTRACT_NAME = "spec-contract.json";
/** The approved part's keys (written by --start), the completed part's (added by --complete, both or neither), and the
 *  optional scope (D4; written by --complete since 7.37.0). */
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
/** The longest glob pharn-ci accepts (pharn-ci e1c0cf4d, `parseExcludePattern`). */
export const MAX_GLOB = 1024;
/** The writes-scope setter, resolved under the project root — check-spec-unscopable.mjs's precedent. */
export const SETTER = ".claude/hooks/set-writes-scope.cjs";
export const PLAN_NAME = "PLAN.md";
/** The scope derivation's RED kinds (each printed as `RED — <kind>: …`), and the comparison's. */
export const SCOPE_REDS = Object.freeze(["exclusions-unusable", "plan-scope-refused", "scope-symlink", "scope-unexpressible"]);
export const SCOPE_CHANGED = "scope-changed";
/** The exclusion subsection's heading: a level-3 heading whose text starts `Explicitly not touched`, any case (L18). */
export const EXCLUSIONS_HEADING_RE = /^ {0,3}###[ \t]+Explicitly not touched\b/i;
/** pharn-ci's glob subset as one pattern — the schema's `glob` definition is bound to it by the dev test, and
 *  `globError` agrees with it over the production list (spec-contract.test.mjs). No leading `/` or `!`, no `//`, no
 *  trailing `/`, no `.` or `..` segment, `**` only as a whole segment, no backslash, `{ } [ ]` or control character. */
// eslint-disable-next-line no-control-regex
export const GLOB_RE = /^(?![/!])(?!.*\/\/)(?!.*\/$)(?!(?:.*\/)?\.\.?(?:\/|$))(?!.*[^/]\*\*)(?!.*\*\*[^/])[^\u0000-\u001f\u007f\\[\]{}]+$/;
const SPAWN_TIMEOUT_MS = 60_000;
const MAX_LISTED = 20;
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

/** Why pharn-ci's glob syntax cannot hold `g`, or null when it can (the rule GLOB_RE states, with a reason per rule). */
export function globError(g) {
  if (typeof g !== "string" || g.length === 0) return "it is empty";
  if (g.length > MAX_GLOB) return `it is longer than ${MAX_GLOB} characters`;
  for (let i = 0; i < g.length; i++) {
    const c = g.charCodeAt(i);
    if (c < 0x20 || c === 0x7f) return "it holds a control character";
  }
  if (g.includes("\\")) return "it holds a backslash, which pharn-ci's glob syntax cannot say";
  if (/[[\]{}]/.test(g)) return "it holds a bracket or a brace, which pharn-ci rejects";
  if (g.startsWith("/")) return "it starts with `/` (pharn-ci globs are relative)";
  if (g.startsWith("!")) return "it starts with `!` (pharn-ci has no negation)";
  if (g.endsWith("/")) return "it ends with `/`";
  if (g.includes("//")) return "it holds `//`";
  const segments = g.split("/");
  if (segments.some((s) => s === "." || s === "..")) return "it has a `.` or `..` segment";
  if (segments.some((s) => s.includes("**") && s !== "**"))
    return "it uses `**` inside a segment (pharn-ci allows it only as a whole segment)";
  return null;
}

/** A path as a pharn-ci glob that matches it (see THE SCOPE in the header): pharn-ci has no escape syntax, so a
 *  character it cannot say literally becomes `?`, which matches that one code point and the others in its place. */
export function toGlob(path) {
  let g = String(path);
  while (g.startsWith("./")) g = g.slice(2);
  g = g.replace(/\/{2,}/g, "/");
  if (g.endsWith("/")) g += "**";
  if (g.startsWith("!")) g = `?${g.slice(1)}`;
  return g.replace(/[[\]{}]/g, "?");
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
      if (!Array.isArray(xs) || !xs.every((g) => globError(g) === null) || !isUnique(xs) || !isSorted(xs))
        return `scope.${k} is not a sorted array of unique pharn-ci globs`;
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
      lines: [`NOTE — ${lockPath} is a BOOTSTRAP lock: no test was pinned, so the contract carries no tests or pinned files`],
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

const sortedUnique = (xs) => [...new Set(xs)].sort();
const scopeRed = (lines) => ({ ok: false, code: 1, lines });

/** Run the setter's `--check --from-plan <file>` from the project root (it writes nothing): `{status, stderr, error}`,
 *  `error` set when it could not be run or was killed. `spawn` is spawnSync (a test passes a stub for those branches). */
export function runSetter(root, file, spawn = spawnSync) {
  const r = spawn(process.execPath, [SETTER, "--check", "--from-plan", file], {
    cwd: root,
    encoding: "utf8",
    timeout: SPAWN_TIMEOUT_MS,
  });
  if (r.error) return { status: null, stderr: "", error: r.error.code ?? r.error.message };
  if (r.status === null) return { status: null, stderr: "", error: r.signal ?? "killed" };
  return { status: r.status, stderr: r.stderr ?? "", error: null };
}

/** The PLAN lines a refusal reason names (`line N`, `lines A and B`), each quoted through `shown()` (P2). */
function quotedLines(reason, lines) {
  const nums = [...reason.matchAll(/\blines? (\d+)(?: and (\d+))?/g)]
    .flatMap((m) => [m[1], m[2]])
    .filter(Boolean)
    .map(Number);
  return [...new Set(nums)].filter((n) => n >= 1 && n <= lines.length).map((n) => `line ${n} reads ${shown(lines[n - 1])}`);
}

/** The PLAN's `### Explicitly not touched` items as pharn-ci globs: `{ok: true, value}` (sorted, unique; `[]` without
 *  the subsection) or `{ok: false, reasons}`, each naming the offending line or item. */
export function exclusionsOf(text) {
  const lines = String(text).split(LINE_SPLIT_RE);
  const headsOf = (nested) =>
    scanLines(lines, nested).flatMap((s, i) => (!s.fenced && !s.comment && EXCLUSIONS_HEADING_RE.test(s.text) ? [i] : []));
  const top = headsOf(false);
  if (top.join(",") !== headsOf(true).join(","))
    return {
      ok: false,
      reasons: [
        "the `### Explicitly not touched` heading reads differently depending on whether a code fence sits inside a list item — indent each fence's opening and closing lines alike, at most three spaces",
      ],
    };
  if (top.length === 0) return { ok: true, value: [] };
  if (top.length > 1)
    return {
      ok: false,
      reasons: [
        `the PLAN has more than one \`### Explicitly not touched\` heading (lines ${top.map((i) => i + 1).join(" and ")}) — keep one`,
      ],
    };
  const h = top[0];
  // The same line count, every line before the heading blanked, the heading itself a `## Files`: the reader's line
  // numbers are the PLAN's, and its section ends at the next heading, as the subsection does.
  const parsed = pathsFromPlanFiles(lines.map((l, i) => (i < h ? "" : i === h ? "## Files" : l)).join("\n"));
  if (!parsed.ok)
    return {
      ok: false,
      reasons: [
        `the list under \`### Explicitly not touched\` (line ${h + 1}) is read with the \`## Files\` grammar — back-tick path items only, one contiguous list — and ${parsed.reason.replaceAll("`## Files`", "`### Explicitly not touched`")}`,
        ...quotedLines(parsed.reason, lines),
      ],
    };
  const value = [];
  const reasons = [];
  for (const entry of parsed.value) {
    const c = clean(entry);
    if (/[<>]/.test(c)) {
      reasons.push(`the excluded item ${shown(entry)} is a placeholder — name the path, or a glob (\`*\`, \`**\`, \`?\`)`);
      continue;
    }
    const g = toGlob(c);
    const err = globError(g);
    if (err) reasons.push(`the excluded item ${shown(entry)} cannot be written as a pharn-ci glob: ${err}`);
    else value.push(g);
  }
  return reasons.length ? { ok: false, reasons } : { ok: true, value: sortedUnique(value) };
}

/** The first component of `path` (from `root`) that is a symlink: `{link}` (null when none — an absent component ends
 *  the walk, L54), or `{error}` when a component cannot be inspected. */
function symlinkIn(root, path) {
  const parts = path.split("/").filter((p) => p !== "" && p !== ".");
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    cur = join(cur, parts[i]);
    let st;
    try {
      st = lstatSync(cur);
    } catch (e) {
      if (e.code === "ENOENT" || e.code === "ENOTDIR") return { link: null };
      return { error: `${parts.slice(0, i + 1).join("/")}: ${e.code ?? e.message}` };
    }
    if (st.isSymbolicLink()) return { link: parts.slice(0, i + 1).join("/") };
  }
  return { link: null };
}

/** The SCOPE, derived from the PLAN, AC-TESTS.md and the feature directory (see THE SCOPE in the header): `{ok: true,
 *  scope}` or `{ok: false, code, lines}` — code 1 RED (SCOPE_REDS), 2 UNUSABLE (an unreadable PLAN or AC-TESTS.md, no
 *  setter, a setter that could not be run, a component that cannot be inspected). `setter` is the shelled check (a test
 *  passes a stub). */
export function scopePart(name, base, root, setter = runSetter) {
  const dir = [base, name].join("/");
  const planPath = `${dir}/${PLAN_NAME}`;
  const mapPath = `${dir}/${MAPPING_NAME}`;
  let planText;
  try {
    planText = readFileSync(resolve(root, planPath), "utf8");
  } catch (e) {
    return { ok: false, code: 2, lines: [`UNUSABLE — ${planPath} is not readable: ${e.code ?? e.message}`] };
  }
  let mapText = null;
  try {
    mapText = readFileSync(resolve(root, mapPath), "utf8");
  } catch (e) {
    if (e.code !== "ENOENT") return { ok: false, code: 2, lines: [`UNUSABLE — ${mapPath} is not readable: ${e.code ?? e.message}`] };
  }
  if (!existsSync(resolve(root, SETTER)))
    return {
      ok: false,
      code: 2,
      lines: [
        `UNUSABLE — no-setter: no ${SETTER} under the project root, so the PLAN's paths cannot be put through the build's own scope check`,
      ],
    };
  const refused = [];
  for (const file of mapText === null ? [planPath] : [planPath, mapPath]) {
    const r = setter(root, file);
    if (r.error) return { ok: false, code: 2, lines: [`UNUSABLE — the writes-scope setter could not be run on ${file} (${r.error})`] };
    if (r.status === 0) continue;
    const first = String(r.stderr)
      .split("\n")
      .find((l) => l.trim() !== "");
    refused.push(
      `RED — plan-scope-refused: ${file}: the writes-scope setter's --check refuses it (exit ${r.status})` +
        `${first === undefined ? "" : `: ${shown(first.trim())}`} — fix its \`## Files\` until \`node ${SETTER} --check --from-plan ${file}\` exits 0`
    );
  }
  if (refused.length) return scopeRed(refused);
  // After the setter accepted both files these reads cannot refuse; kept, so a drift between the two readers fails closed.
  const plan = pathsFromPlanFiles(planText);
  if (!plan.ok) return scopeRed([`RED — plan-scope-refused: ${planPath}: ${plan.reason}`]);
  const literal = [];
  for (const entry of plan.value) {
    const p = scopedPath(entry);
    if (p === null)
      return scopeRed([`RED — plan-scope-refused: ${planPath} has a \`## Files\` entry ${shown(entry)} that is a placeholder or a glob`]);
    literal.push(p);
  }
  if (mapText !== null) {
    const t = scopedFilesOf(mapText);
    if (!t.ok) return scopeRed([`RED — plan-scope-refused: ${mapPath} ${t.reason}`]);
    literal.push(...t.paths);
  }
  const lines = [];
  const allowed = [];
  for (const p of sortedUnique(literal)) {
    const err = globError(toGlob(p));
    if (err) lines.push(`RED — scope-unexpressible: ${shown(p)} cannot be written as a pharn-ci glob: ${err}`);
    else allowed.push(toGlob(p));
  }
  const dirGlob = toGlob(`${dir}/`);
  const dirErr = globError(dirGlob);
  if (dirErr) lines.push(`RED — scope-unexpressible: the feature directory ${shown(dir)} cannot be written as a pharn-ci glob: ${dirErr}`);
  else allowed.push(dirGlob);
  for (const p of [...sortedUnique(literal), dir]) {
    const s = symlinkIn(root, p);
    if (s.error) return { ok: false, code: 2, lines: [`UNUSABLE — a component of ${shown(p)} cannot be inspected (${s.error})`] };
    if (s.link)
      lines.push(
        `RED — scope-symlink: ${shown(p)} passes through the symlink ${shown(s.link)} — list the path it points to, or remove the link`
      );
  }
  const ex = exclusionsOf(planText);
  if (!ex.ok) lines.push(...ex.reasons.map((r) => `RED — exclusions-unusable: ${planPath}: ${r}`));
  if (lines.length) return scopeRed(lines);
  return { ok: true, scope: { allowed: sortedUnique(allowed), forbidden: ex.value } };
}

/** What changed between the scope the contract holds and the one the files yield now: one `scope-changed` reason per
 *  list that differs, naming the paths each side lacks (bounded, each through `shown()`). */
export function scopeDiff(have, want) {
  const listed = (xs) =>
    xs.length > MAX_LISTED
      ? `${xs.slice(0, MAX_LISTED).map(shown).join(", ")} and ${xs.length - MAX_LISTED} more`
      : xs.map(shown).join(", ");
  const reasons = [];
  for (const k of SCOPE_KEYS) {
    const added = want[k].filter((g) => !have[k].includes(g));
    const removed = have[k].filter((g) => !want[k].includes(g));
    if (added.length === 0 && removed.length === 0) continue;
    const parts = [];
    if (added.length) parts.push(`the PLAN now yields ${listed(added)}, which the contract lacks`);
    if (removed.length) parts.push(`the contract lists ${listed(removed)}, which the PLAN no longer yields`);
    reasons.push(`${SCOPE_CHANGED}: scope.${k} — ${parts.join("; ")}`);
  }
  return reasons;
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
  // A bootstrap lock (code 3) pins no test: since 7.37.0 the contract still gets its approved part and its scope.
  const bootstrap = !cp.ok && cp.code === 3;
  if (!cp.ok && !bootstrap) return { code: cp.code, lines: [...lines, ...cp.lines] };
  const sp = scopePart(name, base, root);
  if (!sp.ok) return { code: sp.code, lines: [...lines, ...sp.lines, "", `nothing written — ${path} is unchanged`] };
  const counts = `scope ${sp.scope.allowed.length} allowed, ${sp.scope.forbidden.length} forbidden`;
  // A lock fact the contract cannot hold (a control character in a pinned path) is written as read; the --check that
  // follows in /pharn-test Step 6b reports it as contract-malformed.
  if (bootstrap) {
    writeContract(path, root, { ...ap.part, scope: sp.scope });
    lines.push(...cp.lines, `WROTE — ${path}: ${ap.part.criteria.length} criteria, no tests (bootstrap), ${counts}`);
    return { code: 0, lines };
  }
  writeContract(path, root, { ...ap.part, tests: cp.tests, pinned: cp.pinned, scope: sp.scope });
  lines.push(
    `WROTE — ${path}: ${ap.part.criteria.length} criteria, ${cp.tests.length} test(s), ${cp.pinned.length} pinned file(s), ${counts}`
  );
  return { code: 0, lines };
}

/** The scope comparison, for `--check` and `--check-scope`: `{reds}` (reason strings, no `RED — ` prefix) or
 *  `{unusable}` lines (exit 2). */
function scopeReds(c, name, base, root) {
  const sp = scopePart(name, base, root);
  if (sp.code === 2) return { unusable: sp.lines };
  if (!sp.ok) return { reds: sp.lines.filter((l) => l.startsWith("RED — ")).map((l) => l.replace(/^RED — /, "")) };
  return { reds: scopeDiff(c.scope, sp.scope), scope: sp.scope };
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
  if (Object.hasOwn(c, "scope")) {
    const sc = scopeReds(c, name, base, root);
    if (sc.unusable) return { code: 2, lines: sc.unusable };
    reds.push(...sc.reds);
  }
  if (reds.length) return { code: 1, lines: [...reds.map((r) => `RED — ${r}`), "", `RED — ${reds.length} spec-contract check(s) failed`] };
  const part = Object.hasOwn(c, "tests")
    ? `${c.tests.length} test(s) and ${c.pinned.length} pinned file(s) match the lock`
    : "the approved part only";
  const scope = Object.hasOwn(c, "scope")
    ? `the scope (${c.scope.allowed.length} allowed, ${c.scope.forbidden.length} forbidden) matches the PLAN`
    : "no scope (written before 7.37.0)";
  return {
    code: 0,
    lines: [
      `GREEN — ${path}: the approved part matches the pinned SPEC; ${part}; ${scope}. NOTE (P0): agreement between files, never who approved or that the tests ran.`,
    ],
  };
}

/** `--scope`: derive the scope and print its counts; writes nothing. `{code, lines}`. */
export function scopeContract(name, base, root) {
  const specPath = specPathOf(name, base);
  let text;
  try {
    text = readFileSync(resolve(root, specPath), "utf8");
  } catch (e) {
    return { code: 2, lines: [`UNUSABLE — ${specPath} is not readable: ${e.code ?? e.message}`] };
  }
  if (!specAcceptanceCriteria(text).templated)
    return {
      code: 3,
      lines: [`NOT-APPLICABLE — ${specPath} is a legacy SPEC (no spec_template): no contract will be written, so no scope`],
    };
  const sp = scopePart(name, base, root);
  if (!sp.ok) return { code: sp.code, lines: sp.lines };
  return {
    code: 0,
    lines: [
      `SCOPE — ${[base, name].join("/")}: ${sp.scope.allowed.length} allowed, ${sp.scope.forbidden.length} forbidden glob(s); /pharn-test writes them into ${CONTRACT_NAME}`,
    ],
  };
}

/** `--check-scope`: the contract's scope against the one the PLAN and AC-TESTS.md yield now. `{code, lines}`. */
export function checkScopeContract(name, base, root) {
  const path = contractPathOf(name, base);
  const on = loadContract(path, root);
  if (on.state === "absent")
    return { code: 3, lines: [`NOT-APPLICABLE — no-contract: ${path} does not exist (a feature from before 7.36.0)`] };
  if (on.state === "bad") return { code: 2, lines: [on.line] };
  if (!Object.hasOwn(on.value, "scope"))
    return { code: 3, lines: [`NOT-APPLICABLE — no-scope: ${path} carries no scope (written before 7.37.0)`] };
  const sc = scopeReds(on.value, name, base, root);
  if (sc.unusable) return { code: 2, lines: sc.unusable };
  if (sc.reds.length)
    return {
      code: 1,
      lines: [
        ...sc.reds.map((r) => `RED — ${r}`),
        "",
        `RED — the PLAN's lists differ from, or no longer derive, the scope ${path} pinned at /pharn-test — revert the PLAN edit, or re-run /pharn-test after a deliberate re-plan`,
      ],
    };
  return {
    code: 0,
    lines: [
      `GREEN — ${path}: the scope (${sc.scope.allowed.length} allowed, ${sc.scope.forbidden.length} forbidden) matches the PLAN and AC-TESTS.md`,
    ],
  };
}

const USAGE = "usage: spec-contract.mjs (--start | --complete | --check | --scope | --check-scope) <name> [--base <features-dir>]";
const MODES = Object.freeze({
  "--start": startContract,
  "--complete": completeContract,
  "--check": checkContract,
  "--scope": scopeContract,
  "--check-scope": checkScopeContract,
});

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
