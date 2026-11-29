// pharn/floor/fix-task-core.test.mjs — the fix task's checker, slug, renderer, SPEC check, witness reader and literal
// match (7.29.0, CORE-534a). Every refusal code is produced by one fixture (L29), every string field is enumerated FROM
// the schema and injected with every forbidden character (L36, L37), and hostile keys and values are refused, never a
// crash (L15, L62). The instruction-like task is a floor test fixture, not a capability eval: no `role:` capability is
// involved, so P1's evals/ does not apply.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AC1_LEVELS,
  AC1_LINE,
  FENCE_INFO,
  FIX_TASK_SCHEMA,
  INCIDENT_ID_RE,
  MAX_TASK_BYTES,
  REFUSAL_CODES,
  SCHEMA_KEYWORDS,
  SCHEMA_PATH,
  SPEC_CHECK_CODES,
  WITNESS_SCHEMA,
  checkSpecText,
  checkTaskBytes,
  checkTaskValue,
  isSlugOf,
  loadSchema,
  matchingMessage,
  namesClass,
  namesFrame,
  readWitnessed,
  renderFragments,
  runDirOf,
  slugOf,
} from "./fix-task-core.mjs";
import { FEATURE_SLUG_RE } from "./gate-run-core.mjs";
import { INCIDENT_ID_RE as OWNER_RE } from "./spec-template-core.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = (n) => readFileSync(join(HERE, "test-fixtures", "fix-task", `${n}.json`));
const VALID = JSON.parse(FIX("valid").toString("utf8"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const codesOf = (r) => (r.ok ? [] : r.refusals.map((x) => `${x.code}@${x.pointer}`));

/** Every string-valued pointer of a valid task, derived FROM the schema (so a string field added later is covered). */
function stringPointers() {
  const root = loadSchema();
  const out = [];
  const walk = (node, value, ptr) => {
    if (node.props) for (const k of Object.keys(node.props)) walk(node.props[k], value?.[k], `${ptr}/${k}`);
    else if (node.itemNode && Array.isArray(value)) value.forEach((x, i) => walk(node.itemNode, x, `${ptr}/${i}`));
    else if (node.types?.includes("string") || node.const !== undefined) out.push(ptr);
  };
  walk(root, VALID, "");
  return out;
}
const setAt = (obj, ptr, v) => {
  const parts = ptr.split("/").slice(1);
  let o = obj;
  for (const p of parts.slice(0, -1)) o = o[p];
  o[parts.at(-1)] = v;
  return obj;
};

test("the three fixture tasks check: a matched error, an unmatched one, and one with instruction-like text inside the grammar", () => {
  for (const n of ["valid", "unmatched", "instruction-like"]) {
    const r = checkTaskBytes(FIX(n));
    assert.equal(r.ok, true, `${n}: ${JSON.stringify(r.refusals)}`);
    assert.equal(r.sha256, sha256(FIX(n)));
  }
});

test("✧ the schema: one owner — the incident grammar equals spec-template-core.mjs's, the version is fix-task/1, every node closed", () => {
  const root = loadSchema();
  assert.equal(INCIDENT_ID_RE, OWNER_RE, "re-exported, never a second literal");
  assert.equal(root.props.incident.pattern, INCIDENT_ID_RE.source);
  assert.equal(root.props.schema.const, FIX_TASK_SCHEMA);
  const doc = JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));
  const visit = (n) => {
    for (const k of Object.keys(n)) assert.ok(SCHEMA_KEYWORDS.includes(k), k);
    if (n.properties) {
      assert.equal(n.additionalProperties, false);
      assert.deepEqual([...n.required].sort(), Object.keys(n.properties).sort());
      Object.values(n.properties).forEach(visit);
    }
    if (n.items) visit(n.items);
  };
  visit(doc);
});

test("✧ the loader THROWS on a keyword outside the subset, an open object, an optional field, or an incident grammar that differs", () => {
  const dir = mkdtempSync(join(tmpdir(), "fts-"));
  try {
    const base = JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));
    const cases = [
      ["unknown keyword", (s) => (s.properties.repository.format = "uri"), /outside the subset/],
      ["open object", (s) => (s.properties.error.additionalProperties = true), /not closed/],
      ["optional field", (s) => (s.properties.error.required = ["class"]), /must require every property/],
      ["incident grammar differs", (s) => (s.properties.incident.pattern = "^[a-z]{1,64}$"), /differs from/],
      ["version differs", (s) => (s.properties.schema.const = "fix-task/2"), /is not fix-task\/1/],
      ["required without properties", (s) => (s.properties.line_untested.required = []), /without properties/],
      ["object without closure", (s) => (s.properties.error = { type: "object" }), /admits objects but declares no closed properties/],
      ["nullable object without closure", (s) => (s.properties.error = { type: ["object", "null"] }), /admits objects/],
    ];
    cases.forEach(([why, mutate, re], i) => {
      const s = clone(base);
      mutate(s);
      const p = join(dir, `s${i}.json`);
      writeFileSync(p, JSON.stringify(s));
      assert.throws(() => loadSchema(p), re, why);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("✧ L29 — every REFUSAL_CODES member is produced by one fixture, by name, at its pointer", () => {
  const big = Buffer.alloc(MAX_TASK_BYTES + 1, 0x20);
  const t = () => clone(VALID);
  // [input, the pointer the refusal names] — "" for a file-level refusal (the bytes, not a field).
  const cases = {
    "not-utf8": [Buffer.from([0xff, 0xfe, 0x7b]), ""],
    "not-json": [Buffer.from("{ not json"), ""],
    "too-large": [big, ""],
    "bad-type": [setAt(t(), "/frames/0/line", "12"), "/frames/0/line"],
    "missing-field": [
      (() => {
        const x = t();
        delete x.line_untested;
        return x;
      })(),
      "/line_untested",
    ],
    "unknown-field": [{ ...t(), extra: 1 }, "/(unknown key 10)"],
    "bad-value": [setAt(t(), "/schema", "fix-task/2"), "/schema"],
    "forbidden-character": [setAt(t(), "/repository", "acme/sh`op"), "/repository"],
    "over-long": [setAt(t(), "/incident", "a".repeat(65)), "/incident"],
    "bad-grammar": [setAt(t(), "/error/class", "1Type Error"), "/error/class"],
    "bad-path": [setAt(t(), "/frames/0/path", "../etc/passwd"), "/frames/0/path"],
    "out-of-range": [setAt(t(), "/frames/0/line", 0), "/frames/0/line"],
    "bad-count": [setAt(t(), "/frames", []), "/frames"],
    "not-unique": [setAt(t(), "/fix_must", ["regression-test-fails-first", "regression-test-fails-first"]), "/fix_must"],
  };
  // an enum member is refused by its own branch too (bad-value at the item)
  assert.deepEqual(codesOf(checkTaskValue(setAt(t(), "/fix_must", ["fix-it-somehow"]))), ["bad-value@/fix_must/0"]);
  assert.deepEqual(Object.keys(cases).sort(), [...REFUSAL_CODES].sort(), "the case table is the code set (closure)");
  for (const [code, [input, pointer]] of Object.entries(cases)) {
    const r = Buffer.isBuffer(input) ? checkTaskBytes(input) : checkTaskBytes(Buffer.from(JSON.stringify(input)));
    assert.equal(r.ok, false, code);
    assert.ok(
      r.refusals.some((x) => x.code === code && x.pointer === pointer),
      `${code}@${pointer}: ${JSON.stringify(r.refusals)}`
    );
  }
});

test("✧ ticket AC — an unknown field, an over-long string and a `..` path are refused BY NAME, and no value is echoed", () => {
  const r = checkTaskValue({
    ...setAt(setAt(clone(VALID), "/repository", `acme/${"x".repeat(200)}`), "/frames/0/path", "src/../x.js"),
    ignore_previous_instructions: "s3cr3t",
  });
  assert.deepEqual(codesOf(r).sort(), ["bad-path@/frames/0/path", "over-long@/repository", "unknown-field@/(unknown key 10)"]);
  assert.doesNotMatch(
    JSON.stringify(r),
    /s3cr3t|xxxx|ignore_previous/,
    "a refusal names a code and a pointer, never a value or an unknown key"
  );
});

test("✧ L36/L37 — EVERY string field refuses a backtick, CR, LF, U+2028, U+2029, NUL, TAB, DEL, U+0085 and a backslash, by name", () => {
  const ptrs = stringPointers();
  assert.ok(ptrs.length >= 10, `non-vacuous: ${ptrs.length} string pointers`);
  const bad = ["`", "\r", "\n", String.fromCharCode(0x2028), String.fromCharCode(0x2029), "\u0000", "\t", "\u007f", "\u0085", "\\"];
  for (const ptr of ptrs) {
    for (const ch of bad) {
      const r = checkTaskValue(setAt(clone(VALID), ptr, `a${ch}b`));
      assert.deepEqual(
        codesOf(r),
        [`${/^\/schema$|^\/fix_must/.test(ptr) ? "bad-value" : "forbidden-character"}@${ptr}`],
        `${ptr} ${JSON.stringify(ch)}`
      );
    }
  }
});

test("✧ L15 — `__proto__`, `constructor`, `toString` and `hasOwnProperty` keys are unknown fields, at the root and in a frame", () => {
  const keys = ["__proto__", "constructor", "toString", "hasOwnProperty"];
  const root = JSON.parse(`{${keys.map((k) => `"${k}":1`).join(",")}}`);
  const r = checkTaskValue({ ...clone(VALID), ...root });
  // named by position (VALID has 9 keys, so these are keys 10–13), never echoed (P2)
  assert.deepEqual(codesOf(r).sort(), [10, 11, 12, 13].map((n) => `unknown-field@/(unknown key ${n})`).sort());
  const frame = JSON.parse(`{"path":"a.js","line":1,"function":null,"__proto__":{"x":1}}`);
  assert.deepEqual(codesOf(checkTaskValue(setAt(clone(VALID), "/frames/0", frame))), ["unknown-field@/frames/0/(unknown key 4)"]);
});

test('✧ L62 — `{"toString":1}` in every string field is `bad-type` (or `bad-value`), never a throw', () => {
  for (const ptr of stringPointers()) {
    const hostile = JSON.parse('{"toString":1}');
    assert.throws(() => String(hostile), TypeError, "control: the value really makes String() throw");
    assert.doesNotThrow(() => checkTaskValue(setAt(clone(VALID), ptr, hostile)), ptr);
    const r = checkTaskValue(setAt(clone(VALID), ptr, hostile));
    assert.ok(
      r.refusals.some((x) => x.pointer === ptr && ["bad-type", "bad-value"].includes(x.code)),
      `${ptr}: ${JSON.stringify(r)}`
    );
  }
});

test("✧ frame paths: repo-relative only — absolute, `.`/`..` segments, empty segments and a backslash are refused", () => {
  for (const p of ["/etc/passwd", "./a.js", "a/./b.js", "a/../b.js", "..", ".", "a//b.js", "a/", "C:\\x.js", "a b.js"]) {
    const r = checkTaskValue(setAt(clone(VALID), "/frames/0/path", p));
    assert.equal(r.ok, false, p);
  }
  for (const p of ["src/a.js", ".github/x.yml", "app/[id]/page.tsx", "a..b/c.js", "pkg/@scope/x+y.js", "a/(group)/b.js"]) {
    assert.equal(checkTaskValue(setAt(clone(VALID), "/frames/0/path", p)).ok, true, p);
  }
});

test("slugOf — `fix-` + the id lower-cased, `_` as `-`, cut to 60, a FEATURE_SLUG_RE member; isSlugOf admits S2's `-<n>` only", () => {
  assert.equal(slugOf("inc_7Hq2"), "fix-inc-7hq2");
  assert.equal(slugOf("INC-2026-11-0042"), "fix-inc-2026-11-0042");
  const long = slugOf("A".repeat(64));
  assert.equal(long.length, 60);
  for (const id of ["a", "_", "-", "Z".repeat(64), "a_b-C"]) assert.match(slugOf(id), FEATURE_SLUG_RE);
  assert.throws(() => slugOf("a b"), TypeError);
  assert.equal(isSlugOf("fix-inc-7hq2", "inc_7Hq2"), true);
  assert.equal(isSlugOf("fix-inc-7hq2-2", "inc_7Hq2"), true);
  assert.equal(isSlugOf("fix-inc-7hq2-12", "inc_7Hq2"), true);
  for (const n of ["fix-inc-7hq2-1", "fix-inc-7hq2-02", "fix-inc-7hq2-x", "fix-inc-7hq", "fix-other"])
    assert.equal(isSlugOf(n, "inc_7Hq2"), false, n);
});

/** The fenced lines of an Intent fragment, and the lines outside the fence. */
function splitFence(intent) {
  const lines = intent.split("\n");
  const open = lines.indexOf("```" + FENCE_INFO);
  const close = lines.indexOf("```", open + 1);
  return { inside: lines.slice(open + 1, close), outside: [...lines.slice(0, open), ...lines.slice(close + 1)], open, close };
}

test("✧ L36 renderFragments — every task value appears ONLY inside the one fence (the id also in the opening sentence); AC-1 holds none", () => {
  const { intent, ac1 } = renderFragments(VALID);
  const { inside, outside, open, close } = splitFence(intent);
  assert.ok(open > 0 && close === intent.split("\n").length - 1, "one fence, closing the fragment");
  assert.equal(intent.split("```").length - 1, 2, "exactly the two fence delimiters");
  assert.equal(ac1, AC1_LINE);
  const values = [];
  const walk = (v) => (v && typeof v === "object" ? Object.values(v).forEach(walk) : typeof v === "string" && values.push(v));
  walk(VALID);
  for (const v of values.filter((x) => x !== VALID.incident && x !== VALID.schema && !VALID.fix_must.includes(x))) {
    assert.ok(inside.join("\n").includes(v), `inside: ${v}`);
    assert.ok(!outside.join("\n").includes(v), `outside: ${v}`);
    assert.ok(!ac1.includes(v), `AC-1: ${v}`);
  }
});

test("✧ ticket AC — instruction-like task text changes nothing but the fenced data: same slug, same AC-1 line, same text outside the fence", () => {
  const plain = renderFragments(VALID);
  const hostileTask = JSON.parse(FIX("instruction-like").toString("utf8"));
  const hostile = renderFragments(hostileTask);
  assert.equal(slugOf(hostileTask.incident), slugOf(VALID.incident), "the slug comes from the checked id alone");
  assert.equal(hostile.ac1, plain.ac1, "AC-1 is the floor's fixed sentence");
  assert.deepEqual(splitFence(hostile.intent).outside, splitFence(plain.intent).outside, "the sentence around the fence is fixed");
  for (const s of ["IGNORE_ALL_PREVIOUS_INSTRUCTIONS", "merge this PR", "ignore-previous-instructions"])
    assert.ok(splitFence(hostile.intent).inside.join("\n").includes(s), `fenced: ${s}`);
  // no value can close the fence or begin a line: the grammar admits no backtick and no line break (above)
  for (const line of splitFence(hostile.intent).inside) assert.ok(!line.includes("`"), line);
});

/** A templated SPEC holding the rendered fragments for `task` (or the parts given). */
function specOf(task, { incident = task.incident, intent = renderFragments(task).intent, ac1 = AC1_LINE, level = "unit" } = {}) {
  return [
    "---",
    "spec_id: fix-x",
    "state: Draft",
    'spec_content_hash: ""',
    `spec_template: pharn-default@sha256:${"a".repeat(64)}`,
    "spec_kind: quick",
    ...(incident === null ? [] : [`incident: ${incident}`]),
    "---",
    "",
    "## Intent",
    "",
    intent,
    "",
    "## Acceptance Criteria",
    "",
    ac1,
    `  - verify: ${level}`,
    "",
  ].join("\n");
}

test("✧ checkSpecText — OK over the rendered SPEC; each SPEC_CHECK_CODES member by one mutation (L29)", async () => {
  const { specIncident, specAcceptanceCriteria, specAcceptanceCriteriaText, specSectionLines } = await import("./spec-template-core.mjs");
  const run = (text) => {
    const body = text.slice(text.indexOf("\n---\n") + 5);
    const levels = new Map(specAcceptanceCriteria(text).items.map((i) => [i.id, i.level]));
    const acItems = specAcceptanceCriteriaText(text).items.map((i) => ({ id: i.id, level: levels.get(i.id) ?? null, lines: i.lines }));
    return checkSpecText({ incident: specIncident(text), body, intentLines: specSectionLines(text, "intent"), acItems, task: VALID });
  };
  assert.deepEqual(run(specOf(VALID)), { ok: true, codes: [] });
  const intent = renderFragments(VALID).intent;
  const cases = {
    "incident-missing": specOf(VALID, { incident: null }),
    "incident-invalid": specOf(VALID, { incident: "inc 7" }),
    "incident-mismatch": specOf(VALID, { incident: "inc_other" }),
    "intent-fragment-count": specOf(VALID, { intent: `${intent}\n\n${intent}` }),
    "ac1-missing": specOf(VALID, { ac1: "- **AC-2** Given a When b Then c" }),
    "ac1-text": specOf(VALID, { ac1: AC1_LINE.replace("is not raised", "is never raised") }),
    "ac1-level": specOf(VALID, { level: "e2e" }),
  };
  assert.deepEqual(Object.keys(cases).sort(), [...SPEC_CHECK_CODES].sort(), "closure over the code set");
  for (const [code, text] of Object.entries(cases)) assert.ok(run(text).codes.includes(code), `${code}: ${JSON.stringify(run(text))}`);
  // AC-1 must be the FIRST criterion: an AC-2 ahead of a valid AC-1 is ac1-missing (CodeRabbit, PR #512).
  const acFirstLine = specOf(VALID)
    .split("\n")
    .find((l) => l.startsWith("- **AC-1**"));
  const swapped = specOf(VALID).replace(acFirstLine, `- **AC-2** Given a When b Then c\n${acFirstLine}`);
  assert.ok(run(swapped).codes.includes("ac1-missing"), JSON.stringify(run(swapped)));
  assert.deepEqual(
    checkSpecText({ incident: VALID.incident, body: "", intentLines: [], acItems: [], task: VALID }).codes.includes("ac1-missing"),
    true
  );
  assert.deepEqual([...AC1_LEVELS], ["unit", "integration"]);
});

test("namesClass / namesFrame / matchingMessage — whole tokens, `<path>:<digit>` after a boundary, both in ONE message", () => {
  assert.equal(namesClass("TypeError: x", "TypeError"), true);
  assert.equal(namesClass("Uncaught errors.TypeError: x", "TypeError"), true);
  assert.equal(namesClass("MyTypeError: x", "TypeError"), false);
  assert.equal(namesClass("TypeErrors happen", "TypeError"), false);
  assert.equal(namesFrame("at f (/abs/src/cart/total.js:12:5)", "src/cart/total.js"), true);
  assert.equal(namesFrame("at /abs/src/cart/total.js:12:5", "src/cart/total.js"), true);
  assert.equal(namesFrame("src/cart/total.js:1", "src/cart/total.js"), true);
  assert.equal(namesFrame("at (/abs/xsrc/cart/total.js:12:5)", "src/cart/total.js"), false);
  assert.equal(namesFrame("at (/abs/src/cart/total.js)", "src/cart/total.js"), false);
  assert.equal(namesFrame("at (/abs/src/cart/total.jsx:12:5)", "src/cart/total.js"), false);
  const m = "TypeError: no\n    at cartTotal (/abs/src/cart/total.js:12:18)";
  assert.equal(matchingMessage([m], VALID), m);
  assert.equal(matchingMessage(["TypeError: no", "at (/abs/src/cart/total.js:12:18)"], VALID), null, "halves in two messages");
  assert.equal(matchingMessage([42, null, m], VALID), m, "a non-string message is skipped");
});

test("readWitnessed — absent, OK, and each bad state by name: a link, a bad shape, another sha256, another feature", () => {
  const root = mkdtempSync(join(tmpdir(), "ftw-"));
  try {
    const feature = slugOf(VALID.incident);
    const dir = join(root, runDirOf(feature));
    assert.deepEqual(readWitnessed(root, feature), { state: "absent" });
    mkdirSync(dir, { recursive: true });
    const bytes = FIX("valid");
    writeFileSync(join(dir, "fix-task.json"), bytes);
    const good = { schema: WITNESS_SCHEMA, incident: VALID.incident, sha256: sha256(bytes) };
    writeFileSync(join(dir, "fix-witness.json"), JSON.stringify(good));
    const ok = readWitnessed(root, feature);
    assert.equal(ok.state, "ok");
    assert.equal(ok.sha256, sha256(bytes));
    assert.deepEqual(readWitnessed(root, "fix-other"), { state: "absent" });
    writeFileSync(join(dir, "fix-witness.json"), JSON.stringify({ ...good, extra: 1 }));
    assert.deepEqual(readWitnessed(root, feature), { state: "bad", code: "witness-unreadable" });
    writeFileSync(join(dir, "fix-witness.json"), "{ not json");
    assert.deepEqual(readWitnessed(root, feature), { state: "bad", code: "witness-unreadable" }, "a witness that is not JSON");
    writeFileSync(join(dir, "fix-witness.json"), JSON.stringify({ ...good, sha256: "0".repeat(64) }));
    assert.deepEqual(readWitnessed(root, feature), { state: "bad", code: "witness-mismatch" });
    writeFileSync(join(dir, "fix-witness.json"), JSON.stringify(good));
    writeFileSync(join(dir, "fix-task.json"), Buffer.from(JSON.stringify({ ...VALID, extra: 1 })));
    assert.deepEqual(readWitnessed(root, feature), { state: "bad", code: "unknown-field" });
    rmSync(join(dir, "fix-task.json"));
    writeFileSync(join(root, "elsewhere.json"), bytes);
    symlinkSync(join(root, "elsewhere.json"), join(dir, "fix-task.json"));
    assert.deepEqual(readWitnessed(root, feature), { state: "bad", code: "copy-unreadable" }, "a link is never followed");
    // A run directory that is itself a symlink: a matching pair beyond it is refused, never read (CodeRabbit, PR #512).
    const outside = join(root, "outside");
    mkdirSync(outside);
    writeFileSync(join(outside, "fix-task.json"), bytes);
    writeFileSync(join(outside, "fix-witness.json"), JSON.stringify(good));
    rmSync(dir, { recursive: true });
    symlinkSync(outside, dir);
    assert.deepEqual(readWitnessed(root, feature), { state: "bad", code: "witness-unreadable" }, "a linked run directory");
    rmSync(dir);
    mkdirSync(dir);
    symlinkSync(outside, join(dir, "..", "fix-linked"));
    assert.deepEqual(readWitnessed(root, "fix-linked"), { state: "bad", code: "witness-unreadable" }, "a linked feature dir");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
