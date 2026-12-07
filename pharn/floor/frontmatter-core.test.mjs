// pharn/floor/frontmatter-core.test.mjs — tests for the shared frontmatter anchor + BOM normalisation.
//
// L4: an authored fixture passes by construction, so the ✧ cases are MUTANTS — each asserts the thing
// FAILS when the guard is removed, not merely that it passes when everything is fine.
//
// L29/L31: the defect this core exists for was a SET problem — `FM_RE` copy-pasted into six checkers with
// nothing ranging over them. The consumer-set pin below is therefore the load-bearing test in this file:
// it enumerates the consumers and asserts none re-declares its own anchor, so a seventh consumer that
// copies the old idiom fails here rather than silently reintroducing the BOM defect.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import {
  BULLET_FIELD_LINE_RE,
  FM_RE,
  LOOSE_FIELD_LINE_RE,
  describeRepeats,
  fieldEntries,
  frontmatterEntries,
  looseFrontmatter,
  looseScalar,
  looseValue,
  stripBom,
  matchFrontmatter,
  readField,
  readValue,
} from "./frontmatter-core.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const BOM = "﻿";
const SPEC = "---\nspec_id: S1\nstate: Draft\n---\n\n# Body\n";

// The consumers that read frontmatter. Materialised HERE, in one place, so every rule below ranges over
// it and a new consumer is covered by adding one string.
const CONSUMERS = [
  "check-spec.mjs",
  "check-loop-record.mjs",
  "check-loop-decision.mjs",
  "check-plan-lessons.mjs",
  "check-plan-spec-agree.mjs",
  "check-ship-briefing.mjs",
  "render-ship-briefing.mjs",
  "loop-closeout.mjs", // 6.44.0: reads LOOP.md's envelope and SPEC.md's state
  "installed-skills-core.mjs", // 6.47.0: reads an installed SKILL.md's name/description for the catalogue
  // 6.65.2 (frontmatter-parser-parity, audit ENF-3): the loose-fence family. Each tests `startsWith("---")` on purpose
  // (validate.mjs's model, mirrored by the count-* readers) and now strips the BOM first; before, a BOM'd capability
  // was "not a capability" and validate printed GREEN over it.
  "validate.mjs",
  "count-lenses.mjs",
  "count-grillers.mjs",
  "count-verifiers.mjs",
  "check-model-config.mjs",
  "griller-extract.mjs",
  // 6.65.2: readers that already stripped (or used matchFrontmatter) but were not listed — found by the closure below.
  "render-cost-ledger.mjs",
  "instruction-files-core.mjs",
  "ac-tests-lock.mjs",
  "spec-template-core.mjs",
  "spec-contract.mjs", // 7.36.0: reads the SPEC's spec_id / spec_content_hash / approved_by for the spec contract
];

// A module that tests the frontmatter fence, by any of the spellings the floor uses: the shared anchor, the matcher,
// the loose `startsWith("---")` of the validate.mjs family, or a private regex literal anchored on `^---`.
// Since 6.71.3 a call to frontmatterEntries counts too: it reads through matchFrontmatter. Since 7.3.0 a call to
// looseFrontmatter counts too: it is the loose family's one reader.
const ANCHOR_IDIOM_RE = /\bFM_RE\b|\bmatchFrontmatter\(|\bfrontmatterEntries\(|\blooseFrontmatter\(|startsWith\("---"|\/\^---/;
// A module that strips the BOM before that test: it calls stripBom, or reads through matchFrontmatter (which does),
// frontmatterEntries (which calls matchFrontmatter) or looseFrontmatter (which calls stripBom).
const APPLIES_STRIP_RE = /\bstripBom\(|\bmatchFrontmatter\(|\bfrontmatterEntries\(|\blooseFrontmatter\(/;
// The `key: value` line grammar as a regex literal: `^(` or `^-[ \t]+(` followed by the `[A-Za-z_]` key class — or,
// since 7.3.0, validate.mjs's family class `[A-Za-z0-9_]`, whose seven hand copies now live in the core as
// LOOSE_FIELD_LINE_RE. Until then this predicate deliberately missed the family grammar, and the copies it let stand
// were the ones that split CRLF wrongly.
const LINE_GRAMMAR_RE = /\^(?:-\[ \\t\]\+)?\(\[A-Za-z(?:0-9)?_\]/;
// The loose family's fence test. Since 7.3.0 only the core (excluded from nonTestFloorModules) and the one allowlisted
// module below may spell it; every other loose reader calls looseFrontmatter.
const LOOSE_FENCE_RE = /startsWith\("---"\)/;
// griller-extract.mjs's `frontmatterKind` reads ONE key with its own rule (it refuses a repeated `kind:`, which
// fieldEntries leaves to the caller) and is already CRLF-tolerant (`[ \t\r]*$`); a displaced fence reads `kind-missing`
// there, which loads the griller with fewer sections omitted — the fail-safe side. Kept, and named here.
const LOOSE_FENCE_ALLOWLIST = ["griller-extract.mjs"];
// The one module allowed its own line grammar, and why. instruction-files-core.mjs walks a NESTED YAML block mapping
// (`paths:` with indented items) in a Claude Code rule file — TOP_KEY_RE and NESTED_KEY_RE — which the flat
// `fieldEntries` does not model; it reads flat lines with the core's FIELD_LINE_RE.
const LINE_GRAMMAR_ALLOWLIST = ["instruction-files-core.mjs"];

function nonTestFloorModules() {
  return readdirSync(HERE).filter((n) => n.endsWith(".mjs") && !n.endsWith(".test.mjs") && n !== "frontmatter-core.mjs");
}

// ── stripBom ──────────────────────────────────────────────────────────────────────────────────────

test("strips a single leading BOM", () => {
  assert.equal(stripBom(BOM + "hello"), "hello");
});

test("is idempotent on already-clean text", () => {
  assert.equal(stripBom("hello"), "hello");
  assert.equal(stripBom(stripBom(BOM + "hello")), "hello");
});

test("✧ strips EXACTLY ONE BOM — a doubled BOM keeps the second, so malformed input stays malformed", () => {
  assert.equal(stripBom(BOM + BOM + "hello"), BOM + "hello");
});

test("✧ a BOM that is not at offset 0 is CONTENT and is left alone", () => {
  assert.equal(stripBom("a" + BOM + "b"), "a" + BOM + "b");
});

test("✧ a non-string passes through untouched rather than throwing", () => {
  for (const v of [null, undefined, 42, {}]) assert.equal(stripBom(v), v);
});

// ── the defect this core exists for ───────────────────────────────────────────────────────────────

test("✧ THE DEFECT: a BOM defeats the bare ^--- anchor", () => {
  assert.ok(SPEC.match(FM_RE), "the clean spec must match");
  assert.equal((BOM + SPEC).match(FM_RE), null, "a BOM-prefixed spec must NOT match the bare anchor — this is the bug");
});

test("✧ THE FIX: matchFrontmatter treats the BOM-prefixed spec identically to its clean twin", () => {
  const clean = matchFrontmatter(SPEC);
  const bommed = matchFrontmatter(BOM + SPEC);
  assert.ok(bommed, "a BOM-prefixed spec must match after normalisation");
  assert.equal(bommed[0], clean[0], "the captured block must be byte-identical to the clean twin's");
  assert.equal(bommed[1], clean[1], "the captured frontmatter body must be identical too");
});

test("✧ NOT a masking layer: a genuinely frontmatter-less file still fails, BOM or not", () => {
  assert.equal(matchFrontmatter("# no frontmatter\n"), null);
  assert.equal(matchFrontmatter(BOM + "# no frontmatter\n"), null);
});

test("the anchor stays CRLF-tolerant after normalisation", () => {
  const crlf = SPEC.replace(/\n/g, "\r\n");
  assert.ok(matchFrontmatter(crlf), "CRLF must still match");
  assert.ok(matchFrontmatter(BOM + crlf), "BOM + CRLF (the same Windows editor class) must match");
});

// ── ✧ THE CONSUMER-SET PIN (L29/L31 — the reason this file exists) ────────────────────────────────

test("✧ no consumer re-declares its own FM_RE — the copy-paste that caused this defect cannot return", () => {
  for (const name of CONSUMERS) {
    const src = readFileSync(join(HERE, name), "utf8");
    assert.ok(
      !/^const FM_RE\s*=/m.test(src),
      `${name} declares its own FM_RE — import it from frontmatter-core.mjs instead, or the BOM defect returns in this file only`
    );
  }
});

test("✧ every consumer imports the shared core", () => {
  for (const name of CONSUMERS) {
    const src = readFileSync(join(HERE, name), "utf8");
    assert.match(src, /from "\.\/frontmatter-core\.mjs"/, `${name} must import the shared frontmatter core`);
  }
});

// Since 6.65.2 a call to matchFrontmatter also counts: it strips by construction, and instruction-files-core.mjs and
// ac-tests-lock.mjs read only through it. The pin is WIDENED by exactly that one spelling, and says so here.
test("✧ every consumer actually APPLIES the BOM strip (stripBom, or matchFrontmatter) — importing it is not using it", () => {
  for (const name of CONSUMERS) {
    const src = readFileSync(join(HERE, name), "utf8");
    assert.match(src, APPLIES_STRIP_RE, `${name} never calls stripBom or matchFrontmatter — the BOM would still reach its fence test`);
  }
});

test("✧ CLOSURE (6.65.2): every non-test floor module that tests the frontmatter fence is a listed consumer", () => {
  const readers = nonTestFloorModules().filter((f) => ANCHOR_IDIOM_RE.test(readFileSync(join(HERE, f), "utf8")));
  assert.ok(readers.length >= CONSUMERS.length, "non-vacuity: the idiom finds at least the listed consumers");
  assert.deepEqual(
    readers.filter((f) => !CONSUMERS.includes(f)),
    [],
    "a module tests the frontmatter fence but is not in CONSUMERS — list it (which requires it to strip the BOM)"
  );
  assert.deepEqual(
    CONSUMERS.filter((f) => !readers.includes(f)),
    [],
    "a CONSUMERS entry no longer tests the fence — drop it, or the list stops describing the floor"
  );
});

test("✧ the anchor closure's predicates DISCRIMINATE (L60): each old idiom is seen; a raw fence test is not a strip", () => {
  for (const src of [
    'if (!text.startsWith("---")) return null;',
    "const m = text.match(FM_RE);",
    "const m = matchFrontmatter(t);",
    "if (/^---\\r?\\n/.test(t)) x();",
  ]) {
    assert.match(src, ANCHOR_IDIOM_RE, src);
  }
  assert.doesNotMatch('if (!text.startsWith("---")) return null;', APPLIES_STRIP_RE);
  assert.match("const text = stripBom(raw);", APPLIES_STRIP_RE);
});

test("✧ CLOSURE (6.65.2): no non-test floor module but the core declares the `key: value` line grammar (one allowlisted)", () => {
  const holders = nonTestFloorModules().filter((f) => LINE_GRAMMAR_RE.test(readFileSync(join(HERE, f), "utf8")));
  assert.deepEqual(
    holders.filter((f) => !LINE_GRAMMAR_ALLOWLIST.includes(f)),
    [],
    "read `key: value` lines with frontmatter-core.mjs fieldEntries (FIELD_LINE_RE / BULLET_FIELD_LINE_RE), never a private regex"
  );
  for (const f of LINE_GRAMMAR_ALLOWLIST) {
    assert.ok(holders.includes(f), `${f} is allowlisted but no longer declares the grammar — remove the stale entry`);
  }
  assert.match(readFileSync(join(HERE, "frontmatter-core.mjs"), "utf8"), LINE_GRAMMAR_RE, "non-vacuity: the pattern finds the core's own");
});

test("✧ the line-grammar predicate DISCRIMINATES (L60): every retired spelling is caught, the family grammar too (7.3.0)", () => {
  const retired = [
    String.raw`const kv = line.match(/^([A-Za-z_][\w-]*):[ \t]*(.*)$/);`,
    String.raw`const kv = line.match(/^-[ \t]+([A-Za-z_][\w-]*):[ \t]*(.*)$/);`,
    String.raw`const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):[ \t]*(.*)$/);`,
    String.raw`const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);`,
    String.raw`const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);`,
  ];
  for (const src of retired) assert.match(src, LINE_GRAMMAR_RE, src);
  assert.doesNotMatch(
    String.raw`const m = line.match(/^kind:[ \t]*(.*?)[ \t\r]*$/);`,
    LINE_GRAMMAR_RE,
    "a single-key reader is not a grammar"
  );
});

test("✧ CLOSURE (7.3.0): no non-test floor module but the core tests the loose fence (one allowlisted)", () => {
  const holders = nonTestFloorModules().filter((f) => LOOSE_FENCE_RE.test(readFileSync(join(HERE, f), "utf8")));
  assert.deepEqual(
    holders.filter((f) => !LOOSE_FENCE_ALLOWLIST.includes(f)),
    [],
    "read a loose frontmatter block with frontmatter-core.mjs looseFrontmatter, never a hand copy of the fence"
  );
  for (const f of LOOSE_FENCE_ALLOWLIST) assert.ok(holders.includes(f), `${f} is allowlisted but no longer tests the fence`);
  assert.match(readFileSync(join(HERE, "frontmatter-core.mjs"), "utf8"), LOOSE_FENCE_RE, "non-vacuity: the core's own");
  assert.match('if (!text.startsWith("---")) return null;', LOOSE_FENCE_RE);
  assert.doesNotMatch("const lf = looseFrontmatter(text);", LOOSE_FENCE_RE);
});

test("✧ the consumer list is not empty and names only files that exist", () => {
  assert.ok(CONSUMERS.length >= 6, "the enumeration must not silently shrink");
  for (const name of CONSUMERS) {
    assert.doesNotThrow(() => readFileSync(join(HERE, name), "utf8"), `${name} is listed as a consumer but does not exist`);
  }
});

test("✧ this core holds no literal BOM character — it would be invisible in every diff", () => {
  const src = readFileSync(join(HERE, "frontmatter-core.mjs"), "utf8");
  assert.ok(!src.includes(BOM), "frontmatter-core.mjs must express the BOM as an escape, never as a literal");
});

// ── The ONE value reader (6.20.5): readValue / readField ─────────────────────────────────────────────────

test("readValue: the quote is resolved BEFORE an inline comment; an unquoted ` #` opens a comment, `feat#3` does not", () => {
  assert.equal(readValue(' "a # b" '), "a # b");
  assert.equal(readValue('"FEAT-1" # note'), "FEAT-1");
  assert.equal(readValue("feat-1 # note"), "feat-1");
  assert.equal(readValue("feat#3"), "feat#3");
  assert.equal(readValue("'single'"), "single");
  assert.equal(readValue(""), "");
});

// ── The ONE line reader (6.65.2): fieldEntries ────────────────────────────────────────────────────────────────

test("fieldEntries: every match in file order, the value exactly as captured, repeats kept for the caller to judge", () => {
  const lines = ["a: 1", "not a field", "b-c:   two  # note", "a: 3", "  indented: no", "_x:"];
  assert.deepEqual(fieldEntries(lines), [
    { key: "a", raw: "1" },
    { key: "b-c", raw: "two  # note" },
    { key: "a", raw: "3" },
    { key: "_x", raw: "" },
  ]);
  assert.deepEqual(fieldEntries(["- a: 1", "a: 2", "-   b: x"], BULLET_FIELD_LINE_RE), [
    { key: "a", raw: "1" },
    { key: "b", raw: "x" },
  ]);
  assert.deepEqual(fieldEntries("a: 1"), [], "a non-array (a raw block passed by mistake) yields nothing, never a throw");
  assert.deepEqual(fieldEntries([null, 7, "a: 1"]), [{ key: "a", raw: "1" }]);
});

test("readField: LAST-wins across a duplicated key, exact key match, undefined when absent", () => {
  assert.equal(readField("spec_id: old\nspec_id: new", "spec_id"), "new");
  assert.equal(readField('spec_id: "x"\r\nspec_id: y # c', "spec_id"), "y", "CRLF-tolerant, and the last copy wins");
  assert.equal(readField("spec_ids: a\nspec_id2: b", "spec_id"), undefined, "a key is matched exactly, never by prefix");
  assert.equal(readField("a: 1", "spec_id"), undefined);
  assert.equal(readField('spec_content_hash: ""\nspec_content_hash: ' + "a".repeat(64), "spec_content_hash"), "a".repeat(64));
});

// ── The ENVELOPE reader (6.71.3, envelope-duplicate-keys): frontmatterEntries ────────────────────────────────────────

test("frontmatterEntries: null without frontmatter or a string; entries are fieldEntries' own; repeats in first-seen order", () => {
  assert.equal(frontmatterEntries(null), null);
  assert.equal(frontmatterEntries(7), null);
  assert.equal(frontmatterEntries("# no frontmatter\n\na: 1\n"), null);
  const block = "a: 1\nb: x\na: 2\nc: y\na: 3\nb: z";
  const got = frontmatterEntries(`---\n${block}\n---\n\nbody: not a field\n`);
  assert.deepEqual(got.entries, fieldEntries(block.split("\n")), "the entries are exactly fieldEntries over the block");
  assert.deepEqual(got.repeated, [
    { key: "a", count: 3 },
    { key: "b", count: 2 },
  ]);
  // Negative control (L60): the same block with each key once reports no repeat — the count is what fires.
  assert.deepEqual(frontmatterEntries("---\na: 1\nb: x\nc: y\n---\n").repeated, []);
  // A BOM is stripped first (matchFrontmatter), and a CRLF block reads the same.
  assert.deepEqual(frontmatterEntries(`${BOM}---\r\na: 1\r\na: 2\r\n---\r\n`).repeated, [{ key: "a", count: 2 }]);
  // A key matched only in the BODY is not an envelope key (L6).
  assert.deepEqual(frontmatterEntries("---\na: 1\n---\n\na: 2\n").repeated, []);
  // An inherited prototype name is a key like any other, never a lookup into Object.prototype (L15).
  assert.deepEqual(frontmatterEntries("---\ntoString: 1\nconstructor: 2\ntoString: 3\n---\n").repeated, [{ key: "toString", count: 2 }]);
});

test("describeRepeats: keys and counts only", () => {
  assert.equal(
    describeRepeats([
      { key: "a", count: 2 },
      { key: "b", count: 3 },
    ]),
    "`a` ×2, `b` ×3"
  );
  assert.equal(describeRepeats([]), "");
});

// ✧ CLOSURE (6.71.3 — L29, L31, L36). The LOOP.md / BRIEFING.md envelope readers are materialised HERE. The set of
// non-test floor modules that CALL `frontmatterEntries(` must EQUAL this list (both directions), and every module that
// calls `fieldEntries(` directly must be a listed HEADER reader with its reason — so a new envelope reader written with
// `fieldEntries` (last-wins, no refusal) fails as an unclassified caller, and a listed reader that drops the helper
// fails the equality. Each listed reader's REFUSAL is pinned behaviourally in its own test file (check-loop-record,
// check-ship-briefing, check-loop-decision, loop-closeout, render-cost-ledger). BOUND (P0): lexical — a reader that
// re-declares the line regex is caught by the line-grammar closure above; one that parses lines some third way is
// caught by neither, only by review.
const ENVELOPE_READERS = [
  "check-loop-record.mjs",
  "check-ship-briefing.mjs",
  "check-loop-decision.mjs",
  "loop-closeout.mjs",
  "render-cost-ledger.mjs",
];
const HEADER_READERS = new Map([
  ["render-ship-briefing.mjs", "reads a PLAN's / SPEC's own header (frontmatter or dev bullets), never an envelope"],
  ["check-plan-lessons.mjs", "reads a PLAN header and refuses a repeated applied_lessons itself (6.65.2)"],
  ["check-ship-briefing.mjs", "readHeaderField reads the PLAN/SPEC header; its envelope goes through frontmatterEntries"],
]);
/** A module's source minus whole-line comments — a mention in a comment is not a call. */
const codeOf = (src) =>
  src
    .split("\n")
    .filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l))
    .join("\n");
const CALLS_ENVELOPE_RE = /\bfrontmatterEntries\(/;
const CALLS_FIELD_ENTRIES_RE = /\bfieldEntries\(/;

test("✧ CLOSURE (6.71.3): the frontmatterEntries callers ARE the envelope readers; every fieldEntries caller is classified", () => {
  const code = new Map(nonTestFloorModules().map((f) => [f, codeOf(readFileSync(join(HERE, f), "utf8"))]));
  const envelopeCallers = [...code].filter(([, c]) => CALLS_ENVELOPE_RE.test(c)).map(([f]) => f);
  assert.deepEqual(
    [...envelopeCallers].sort(),
    [...ENVELOPE_READERS].sort(),
    "the modules calling frontmatterEntries( must equal ENVELOPE_READERS"
  );
  const fieldCallers = [...code].filter(([, c]) => CALLS_FIELD_ENTRIES_RE.test(c)).map(([f]) => f);
  assert.deepEqual(
    fieldCallers.filter((f) => !HEADER_READERS.has(f)),
    [],
    "a module calls fieldEntries( directly but is not a listed header reader — an envelope reader must use frontmatterEntries"
  );
  for (const f of HEADER_READERS.keys())
    assert.ok(fieldCallers.includes(f), `${f} is listed as a header reader but no longer calls fieldEntries(`);
});

test("✧ the closure's predicates DISCRIMINATE (L60): a call is seen, a comment mention is not", () => {
  assert.match(codeOf("  const fm = frontmatterEntries(text);"), CALLS_ENVELOPE_RE);
  assert.doesNotMatch(codeOf("// read through frontmatterEntries(text) since 6.71.3"), CALLS_ENVELOPE_RE);
  assert.doesNotMatch(codeOf(" * frontmatterEntries(text) — a JSDoc line"), CALLS_ENVELOPE_RE);
  assert.match(codeOf("for (const e of fieldEntries(lines)) x(e);"), CALLS_FIELD_ENTRIES_RE);
  assert.doesNotMatch(codeOf("// fieldEntries(lines) is the line reader"), CALLS_FIELD_ENTRIES_RE);
});

// ✧ PARITY, EXECUTED (L52 — the set is named): the consumers that read a SPEC/PLAN pin field are check-spec.mjs (its
// parseSpec, observable through --spec-id and --state), check-plan-spec-agree.mjs (its readCarried, observable through
// its exit) and ac-tests-lock.mjs (covered behaviourally in ac-tests-lock.test.mjs). Both CLIs run as child
// processes here, over the same duplicated / quoted / commented variants, and must read what readField reads.
const VARIANTS = [
  ["spec_id: old\nspec_id: new", "spec_id"],
  ['spec_id: "a # b"', "spec_id"],
  ["spec_id: feat-1 # note", "spec_id"],
  ['spec_id: "feat-2" # note', "spec_id"],
  ["spec_id: feat#3", "spec_id"],
  ['spec_id: "x"\nspec_id: y # c', "spec_id"],
  ["state: Draft\nstate: Approved # ratified", "state"],
  ["state: Approved\nstate: Draft", "state"],
];

test("✧ PARITY: check-spec.mjs --spec-id / --state read every variant exactly as readField does", () => {
  const dir = mkdtempSync(join(tmpdir(), "fm-parity-"));
  try {
    for (const [block, key] of VARIANTS) {
      const p = join(dir, "SPEC.md");
      writeFileSync(p, `---\n${block}\n---\n\n## Intent\n\nx\n`);
      const r = spawnSync(process.execPath, [join(HERE, "check-spec.mjs"), key === "state" ? "--state" : "--spec-id", p], {
        encoding: "utf8",
      });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(r.stdout, `${readField(block, key)}\n`, `check-spec and readField disagree on ${JSON.stringify(block)}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("✧ PARITY: check-plan-spec-agree.mjs accepts a PLAN exactly when readField reads the SPEC's id and pin from it", () => {
  const dir = mkdtempSync(join(tmpdir(), "fm-parity-"));
  try {
    const body = "\n## Intent\n\nwhat and why\n\n## Scope\n\nfiller\n\n## Acceptance Criteria\n\nfiller\n\n## Constraints\n\nfiller\n\n";
    const H = createHash("sha256").update(body).digest("hex");
    const stale = "b".repeat(64);
    writeFileSync(join(dir, "SPEC.md"), `---\nspec_id: my-feature\nstate: Approved\nspec_content_hash: ${H}\n---\n${body}`);
    const plans = [
      `spec_id: my-feature\nspec_content_hash: ${stale}\nspec_content_hash: ${H}`, // stale then current → current
      `spec_id: my-feature\nspec_content_hash: ${H}\nspec_content_hash: ${stale}`, // current then stale → stale
      `spec_id: my-feature\nspec_content_hash: "${H}" # carried`,
      `spec_id: other\nspec_id: my-feature\nspec_content_hash: ${H}`,
      `spec_id: my-feature\nspec_id: other\nspec_content_hash: ${H}`,
      `spec_id: "my-feature" # note\nspec_content_hash: ${H} # note`,
    ];
    let accepted = 0;
    for (const block of plans) {
      writeFileSync(join(dir, "PLAN.md"), `---\n${block}\n---\n\n## Approach\n\nimplement it.\n`);
      const r = spawnSync(process.execPath, [join(HERE, "check-plan-spec-agree.mjs"), join(dir, "PLAN.md"), join(dir, "SPEC.md")], {
        encoding: "utf8",
      });
      const expected = readField(block, "spec_id") === "my-feature" && readField(block, "spec_content_hash") === H;
      assert.equal(r.status === 0, expected, `check-plan-spec-agree and readField disagree on ${JSON.stringify(block)}: ${r.stdout}`);
      if (expected) accepted++;
    }
    assert.ok(accepted >= 2 && accepted < plans.length, "non-vacuity: both an accepted and a refused variant");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("✧ CLOSURE: no other non-test floor module declares its own frontmatter value reader", () => {
  // The three readers this retired (check-spec's and check-plan-spec-agree's readValue, ac-tests-lock's scalar) were
  // named functions; a re-introduced copy under either name fails here. BOUND: a reader under ANOTHER name is not
  // ranged over (the ship-briefing pair's stripQuotes reads other artifacts and is out of scope).
  const offenders = [];
  for (const f of readdirSync(HERE).filter((n) => n.endsWith(".mjs") && !n.endsWith(".test.mjs") && n !== "frontmatter-core.mjs")) {
    if (/\bfunction\s+(readValue|scalar)\s*\(/.test(readFileSync(join(HERE, f), "utf8"))) offenders.push(f);
  }
  assert.deepEqual(offenders, [], "read a frontmatter field with frontmatter-core.mjs readField / readValue");
  assert.match(
    readFileSync(join(HERE, "frontmatter-core.mjs"), "utf8"),
    /export function readValue\(/,
    "non-vacuity: the pattern finds the core's own"
  );
});

// ── The LOOSE family's one reader (7.3.0, family-grammar-crlf): looseFrontmatter / looseScalar / looseValue ──────────
// The defect: seven hand copies split lines on "\n" alone, so in a CRLF file every key but the LAST kept a "\r" that
// `(.*)$` could not pass, and a capability whose `role:` was not its last key was "not a capability". The fixtures below
// therefore put `role:` FIRST (L60: a fixture with `role:` last is the one alphabet the defect cannot fail).

const LOOSE = '---\nrole: lens\nname: x\napplies: [universal, "spa"]\n---\n\n# Body\n';
const crlfOf = (s) => s.replace(/\n/g, "\r\n");
const DISPLACED_LEADS = { "a blank line": "\n", "a space": " ", "U+200B": "​", "a second BOM": BOM + BOM };

test("✧ looseFrontmatter: a CRLF block reads every key as its LF twin does (role first, not last)", () => {
  const lf = looseFrontmatter(LOOSE);
  assert.deepEqual(
    lf.entries.map((e) => e.key),
    ["role", "name", "applies"]
  );
  assert.equal(lf.displaced, false);
  const crlf = looseFrontmatter(crlfOf(LOOSE));
  assert.deepEqual(
    crlf.entries.map((e) => [e.key, looseScalar(e.raw)]),
    lf.entries.map((e) => [e.key, looseScalar(e.raw)])
  );
  assert.deepEqual(looseFrontmatter(BOM + crlfOf(LOOSE)).entries, crlf.entries, "BOM + CRLF, the same editor class");
  // The mutant: the retired split. Only the last key survives it, which is the defect this reader removes.
  const raw = crlfOf(LOOSE).slice(3, crlfOf(LOOSE).indexOf("\n---", 3)).trim();
  const old = raw
    .split("\n")
    .map((l) => l.match(/^([A-Za-z0-9_]+):\s*(.*)$/))
    .filter(Boolean)
    .map((m) => m[1]);
  assert.deepEqual(old, ["applies"], "control: the retired split loses every CRLF key but the last");
});

test("✧ looseFrontmatter: a fence after whitespace or an invisible character is read and flagged displaced", () => {
  for (const [name, lead] of Object.entries(DISPLACED_LEADS)) {
    const r = looseFrontmatter(lead + LOOSE);
    assert.ok(r, `${name}: the displaced block must be read`);
    assert.equal(r.displaced, true, name);
    assert.deepEqual(r.entries, looseFrontmatter(LOOSE).entries, name);
  }
  assert.equal(looseFrontmatter(BOM + LOOSE).displaced, false, "ONE leading BOM is an encoding mark, not displacement");
});

test("looseFrontmatter: the loose model otherwise unchanged — `----` opens, no fence or no close is null, non-string null", () => {
  assert.deepEqual(
    looseFrontmatter("----\nrole: lens\n---\n").entries.map((e) => e.key),
    ["role"]
  );
  assert.equal(looseFrontmatter("# no frontmatter\n\nrole: lens\n"), null);
  assert.equal(looseFrontmatter("x---\nrole: lens\n---\n"), null, "a letter before the fence is not displacement");
  assert.equal(looseFrontmatter("---\nrole: lens\n"), null, "an unterminated fence");
  assert.equal(looseFrontmatter(null), null);
  assert.equal(looseFrontmatter("---\nrole: lens\n---\nBODY").body, "\nBODY");
});

test("looseScalar / looseValue: validate.mjs's value rules, and the grammar is the family's", () => {
  assert.equal(looseScalar('  "lens" '), "lens");
  assert.deepEqual(looseValue('[universal, "spa", ]'), ["universal", "spa"]);
  assert.equal(looseValue("'x'"), "x");
  assert.match("2fa: on", LOOSE_FIELD_LINE_RE, "a leading digit is a key in this family");
  assert.doesNotMatch("a-b: x", LOOSE_FIELD_LINE_RE, "a `-` is not");
});

// THE FAMILY, EXECUTED (L29): every CLI that counts capabilities through the loose reader, each over the same variants.
// validate.mjs must count each variant as its LF twin and RED the displaced ones; the counters must register them all,
// so membership and validate's count stay equal.
const LOOSE_FAMILY_CLIS = [
  { file: "count-lenses.mjs", role: "lens", key: "lenses" },
  { file: "count-grillers.mjs", role: "griller", key: "grillers" },
  { file: "count-verifiers.mjs", role: "verifier", key: "verifiers" },
];

test("✧ the loose family (validate + the three counters): CRLF counts as LF; a displaced fence counts and REDs validate", () => {
  const capOf = (role) => `---\nrole: ${role}\nname: sample\nkind: pharn-owned\napplies: ["universal"]\nversion: 0.1.0\n---\n\n# Sample\n`;
  const variants = {
    lf: (s) => s,
    crlf: crlfOf,
    ...Object.fromEntries(Object.entries(DISPLACED_LEADS).map(([n, l]) => [n, (s) => l + s])),
  };
  for (const { file, role, key } of LOOSE_FAMILY_CLIS) {
    for (const [name, mutate] of Object.entries(variants)) {
      const dir = mkdtempSync(join(tmpdir(), "fm-family-"));
      try {
        mkdirSync(join(dir, "caps/sample/evals/cases"), { recursive: true });
        mkdirSync(join(dir, "caps/sample/evals/expected"), { recursive: true });
        writeFileSync(join(dir, "caps/sample/sample.md"), mutate(capOf(role)));
        writeFileSync(join(dir, "caps/sample/evals/cases/c.md"), "# case\n");
        writeFileSync(join(dir, "caps/sample/evals/expected/e.md"), "# expected\n");
        const c = spawnSync(process.execPath, [join(HERE, file), dir], { encoding: "utf8" });
        assert.equal(c.status, 0, `${file} ${name}: ${c.stderr}`);
        assert.deepEqual(JSON.parse(c.stdout)[key], ["caps/sample/sample.md"], `${file} ${name}: registered`);
        const v = spawnSync(process.execPath, [join(HERE, "validate.mjs"), dir], { encoding: "utf8" });
        assert.match(v.stdout, /\b1 capabilities checked/, `validate ${role} ${name}: counted\n${v.stdout}`);
        if (name === "lf" || name === "crlf") {
          assert.equal(v.status, 0, `validate ${role} ${name}: GREEN\n${v.stdout}`);
        } else {
          assert.equal(v.status, 1, `validate ${role} ${name}: RED\n${v.stdout}`);
          assert.match(v.stdout, /- \[blocking\] P6\/frontmatter-offset {2}caps\/sample\/sample\.md/, `${role} ${name}`);
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  }
});
