// pharn/floor/closeout-names-core.test.mjs — pins for the closeout document's names (7.37.1, #533 closeout-names-core):
// their values, the loop-branch test, the binding to LOOP_MODES, that the core imports nothing, and that it is the one
// owner (no other floor module defines or re-exports a name, or spells the schema token). The two source scans are
// LEXICAL: a definition under another name is not seen. Each carries a negative control (L60).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GREEN_TOKENS, SCHEMA, closeoutDocPath, isLoopBranchOf } from "./closeout-names-core.mjs";
import { LOOP_MODES } from "./loop-mode-core.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const CORE = "closeout-names-core.mjs";
// `SCHEMA` is every module's own schema token's name (loop-publish.mjs has one), so the closeout's is found by its
// literal instead.
const NAMES = ["GREEN_TOKENS", "closeoutDocPath", "isLoopBranchOf"];
const CONSUMERS = ["loop-closeout.mjs", "loop-publish.mjs", "fix-workflow.mjs"];

test("the values: the schema token, the green token of each mode, the kept document's path", () => {
  assert.equal(SCHEMA, "pharn-loop-closeout/1");
  assert.deepEqual(GREEN_TOKENS, { full: "STOP_GREEN", quick: "STOP_GREEN_QUICK" });
  assert.ok(Object.isFrozen(GREEN_TOKENS));
  assert.equal(closeoutDocPath("demo"), "pharn/.run/pharn-loop/demo/closeout.json");
});

test("GREEN_TOKENS has exactly one token per loop-mode-core.mjs LOOP_MODES member", () => {
  assert.deepEqual(Object.keys(GREEN_TOKENS).sort(), [...LOOP_MODES].sort());
});

test("isLoopBranchOf: pharn-loop/<name> or pharn-loop/<name>-<digits>, nothing else", () => {
  for (const b of ["pharn-loop/demo", "pharn-loop/demo-2", "pharn-loop/demo-12"]) assert.equal(isLoopBranchOf("demo", b), true, b);
  for (const b of [
    "pharn-loop/demo-x",
    "pharn-loop/demox",
    "pharn-loop/demo-",
    "pharn-loop/demo-2-3",
    "pharn-loop/demo-2 ",
    "Pharn-loop/demo",
    "pharn-loop/other",
    "main",
    "",
    null,
    undefined,
    42,
    ["pharn-loop/demo"],
  ]) {
    assert.equal(isLoopBranchOf("demo", b), false, JSON.stringify(b));
  }
});

/** A module's import specifiers, static and dynamic (lexical). */
function imports(src) {
  return [...src.matchAll(/\bimport\s*(?:[\s\S]*?\bfrom\s*)?["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g)].map(
    (m) => m[1] ?? m[2]
  );
}

test("✧ the core imports nothing", () => {
  const src = readFileSync(join(HERE, CORE), "utf8");
  assert.deepEqual(imports(src), []);
  // CONTROL (L60): the reader does see an import, static or dynamic.
  assert.deepEqual(imports(`${src}\nimport { x } from "./y.mjs";\n`), ["./y.mjs"]);
  assert.deepEqual(imports(`${src}\nimport "./runtime-floor.mjs";\n`), ["./runtime-floor.mjs"]);
  assert.deepEqual(imports(`${src}\nconst m = await import("./z.mjs");\n`), ["./z.mjs"]);
});

/** Why `src` (module `file`) breaks the one-owner rule, or null. */
function ownerOffence(file, src) {
  for (const n of NAMES) {
    if (new RegExp(`\\b(?:const|let|var|function)\\s+${n}\\b`).test(src)) return `${file} defines ${n}`;
    if (new RegExp(`\\bexport\\s*\\{[^}]*\\b${n}\\b[^}]*\\}`).test(src)) return `${file} re-exports ${n}`;
  }
  if (src.includes("pharn-loop-closeout/1")) return `${file} spells the schema token`;
  if (CONSUMERS.includes(file) && /from\s*["']\.\/loop-closeout\.mjs["']/.test(src)) return `${file} imports from loop-closeout.mjs`;
  return null;
}

test("✧ one owner (L35): no other floor module defines, re-exports or spells the names; the consumers import the core", () => {
  const modules = readdirSync(HERE).filter((f) => f.endsWith(".mjs") && !f.includes(".test.") && f !== CORE);
  assert.ok(modules.length > 100, "non-vacuity (L34): the floor's modules were read");
  const offences = modules.map((f) => ownerOffence(f, readFileSync(join(HERE, f), "utf8"))).filter(Boolean);
  assert.deepEqual(offences, []);
  for (const f of CONSUMERS) {
    const src = readFileSync(join(HERE, f), "utf8");
    assert.match(src, /from "\.\/closeout-names-core\.mjs";/, `${f} imports the core`);
  }
  // CONTROLS (L60): each kind of offence is seen.
  const base = readFileSync(join(HERE, "loop-publish.mjs"), "utf8");
  assert.match(ownerOffence("x.mjs", `${base}\nexport const GREEN_TOKENS = {};\n`), /defines GREEN_TOKENS/);
  assert.match(ownerOffence("x.mjs", `${base}\nexport function isLoopBranchOf() {}\n`), /defines isLoopBranchOf/);
  assert.match(
    ownerOffence("x.mjs", `${base}\nexport { closeoutDocPath } from "./closeout-names-core.mjs";\n`),
    /re-exports closeoutDocPath/
  );
  assert.match(ownerOffence("x.mjs", `${base}\nconst s = "pharn-loop-closeout/1";\n`), /spells the schema token/);
  assert.match(
    ownerOffence("loop-publish.mjs", base.replace('from "./closeout-names-core.mjs"', 'from "./loop-closeout.mjs"')),
    /imports from loop-closeout\.mjs/
  );
});
