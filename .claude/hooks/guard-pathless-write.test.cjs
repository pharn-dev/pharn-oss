// .claude/hooks/guard-pathless-write.test.cjs — both write guards on a write call that carries no path they can read
// (guard-pathless-write, 7.33.1, CORE-628).
//
// Before 7.33.1 both guards allowed a Write/Edit/MultiEdit/NotebookEdit call, or a call with no tool name, when no
// string path sat in file_path, path, notebook_path or edits[].file_path: their per-path decision ran over zero paths
// and passed (L34's vacuous pass, in a guard). They also disagreed on an empty path. Both now deny such a call with a
// fixed message, and a tool name outside the four stays allowed unread (pharn/LIMITS.md §7, "The guards judge four
// tool names").
//
// One ROWS table is the deliverable (L29): every rule below iterates it, in both postures, against BOTH guards, so the
// copy-pair cannot drop the rule in one copy (L31). Each pathless deny row has a twin that differs only by carrying a
// readable in-scope path and must be allowed, so the deny is attributed to the missing path (L40).

"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const { basename, join } = require("node:path");

const GUARDS = {
  protect: join(__dirname, "protect-trusted-paths.cjs"),
  enforce: join(__dirname, "enforce-writes-scope.cjs"),
};
const NO_PATH = "a write call carries no path in file_path, path, notebook_path or edits[].file_path";
const EMPTY = "a write call carries an empty path";
const TRUSTED = "pharn/CONSTITUTION.md";

// Each posture is a scratch project with its own `.git` entry and its own copy of both guards, started from that copy:
// protect-trusted-paths.cjs guards only roots that share its own repository, so a guard run from this checkout would
// not guard the scratch project's trusted docs at all. `inScope` is a path each posture's no-scope default allows,
// used by the attribution twins.
const POSTURES = {
  dev: {
    seed: (root) => fs.mkdirSync(join(root, ".dev", "floor"), { recursive: true }),
    inScope: ".dev/features/x/PLAN.md",
  },
  installed: {
    seed: (root) => fs.writeFileSync(join(root, "pharn.config.json"), JSON.stringify({ skillsVersion: "7.33.1" })),
    inScope: "src/x.js",
  },
};

function project(posture) {
  const root = fs.mkdtempSync(join(os.tmpdir(), "pharn-pathless-"));
  fs.mkdirSync(join(root, ".git"));
  fs.mkdirSync(join(root, "pharn"));
  fs.mkdirSync(join(root, ".claude", "hooks"), { recursive: true });
  for (const script of Object.values(GUARDS)) fs.copyFileSync(script, join(root, ".claude", "hooks", basename(script)));
  POSTURES[posture].seed(root);
  return fs.realpathSync(root);
}

function run(guard, root, payload) {
  return spawnSync(process.execPath, [join(root, ".claude", "hooks", basename(GUARDS[guard]))], {
    input: JSON.stringify({ ...payload, cwd: root }),
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
}

// `twin`: the tool fields for the attribution twin, which adds a readable in-scope path and must exit 0. `reason`: the
// fixed text a deny names.
const ROWS = [
  { name: "Write, no tool_input", payload: { tool_name: "Write" }, code: 2, reason: NO_PATH, twin: { tool_name: "Write" } },
  {
    name: "Write, file_path is a number",
    payload: { tool_name: "Write", tool_input: { file_path: 42 } },
    code: 2,
    reason: NO_PATH,
    twin: { tool_name: "Write" },
  },
  {
    name: 'Write, file_path is ""',
    payload: { tool_name: "Write", tool_input: { file_path: "" } },
    code: 2,
    reason: EMPTY,
    twin: { tool_name: "Write" },
  },
  {
    name: "Write, path under target_file",
    payload: { tool_name: "Write", tool_input: { target_file: TRUSTED } },
    code: 2,
    reason: NO_PATH,
    twin: { tool_name: "Write" },
  },
  {
    name: "MultiEdit, no path anywhere",
    payload: { tool_name: "MultiEdit", tool_input: { edits: [{ old_string: "a", new_string: "b" }] } },
    code: 2,
    reason: NO_PATH,
    twin: { tool_name: "MultiEdit" },
  },
  {
    name: 'MultiEdit, edits[].file_path is ""',
    payload: { tool_name: "MultiEdit", tool_input: { edits: [{ file_path: "", old_string: "a", new_string: "b" }] } },
    code: 2,
    reason: EMPTY,
    twin: { tool_name: "MultiEdit" },
  },
  {
    name: "NotebookEdit, no notebook_path",
    payload: { tool_name: "NotebookEdit", tool_input: { new_source: "x" } },
    code: 2,
    reason: NO_PATH,
    twin: { tool_name: "NotebookEdit" },
  },
  {
    name: "write (lower case), no path",
    payload: { tool_name: "write", tool_input: {} },
    code: 2,
    reason: NO_PATH,
    twin: { tool_name: "write" },
  },
  { name: "no tool name, no path", payload: { tool_input: { content: "x" } }, code: 2, reason: NO_PATH, twin: {} },
  { name: "no tool name, no tool_input", payload: {}, code: 2, reason: NO_PATH, twin: {} },
  {
    name: 'mixed: file_path in scope, path ""',
    payload: (inScope) => ({ tool_name: "Write", tool_input: { file_path: inScope, path: "" } }),
    code: 2,
    reason: EMPTY,
  },
  // Controls: verdicts unchanged by 7.33.1.
  { name: "control: Write, trusted doc", payload: { tool_name: "Write", tool_input: { file_path: TRUSTED } }, code: 2 },
  { name: "control: NotebookEdit, trusted doc", payload: { tool_name: "NotebookEdit", tool_input: { notebook_path: TRUSTED } }, code: 2 },
  { name: "control: no tool name, trusted doc", payload: { tool_input: { file_path: TRUSTED } }, code: 2 },
  // A pre-existing difference this increment records and does not change: enforce's install posture outside a run
  // (permissive) allows a NUL-bearing path that protect denies (audit SEC-11 added the NUL deny to protect only).
  // Node's fs refuses such a name, so no file is written either way. Measured 2026-12-01; NOTES.md.
  {
    name: "control: Write, a path holding a NUL byte",
    payload: { tool_name: "Write", tool_input: { file_path: "x\u0000y.md" } },
    code: 2,
    except: { installed: { enforce: 0 } },
  },
  { name: "control: Write, in scope", payload: (inScope) => ({ tool_name: "Write", tool_input: { file_path: inScope } }), code: 0 },
  { name: "control: no tool name, in scope", payload: (inScope) => ({ tool_input: { file_path: inScope } }), code: 0 },
  // The four-name bound, kept on purpose (pharn/LIMITS.md §7): another tool name is allowed unread.
  { name: "bound: Read, a control file", payload: { tool_name: "Read", tool_input: { file_path: ".claude/settings.json" } }, code: 0 },
  { name: "bound: Read, no path", payload: { tool_name: "Read", tool_input: {} }, code: 0 },
  { name: "bound: write_file, trusted doc", payload: { tool_name: "write_file", tool_input: { file_path: TRUSTED } }, code: 0 },
];

const payloadOf = (row, posture) => (typeof row.payload === "function" ? row.payload(POSTURES[posture].inScope) : row.payload);
const expected = (row, posture, guard) => row.except?.[posture]?.[guard] ?? row.code;

test("★ NON-VACUOUS (L34): the table holds deny rows, allow rows, attribution twins and both reasons", () => {
  assert.ok(ROWS.some((r) => r.code === 2 && r.reason === NO_PATH));
  assert.ok(ROWS.some((r) => r.code === 2 && r.reason === EMPTY));
  assert.ok(ROWS.some((r) => r.code === 0));
  assert.ok(ROWS.filter((r) => r.twin).length >= 8);
  // The parity exception is narrow: one row, one posture, one guard, and never a row this increment changed.
  const excepted = ROWS.filter((r) => r.except);
  assert.deepEqual(
    excepted.map((r) => [r.name, JSON.stringify(r.except)]),
    [["control: Write, a path holding a NUL byte", '{"installed":{"enforce":0}}']]
  );
  assert.ok(excepted.every((r) => !r.reason && !r.twin));
  assert.deepEqual(Object.keys(POSTURES), ["dev", "installed"]);
  assert.deepEqual(Object.keys(GUARDS), ["protect", "enforce"]);
});

for (const posture of Object.keys(POSTURES)) {
  test(`★ ROWS + PARITY (L29, L31), ${posture} posture: each row's exit code, the same from both guards`, () => {
    const root = project(posture);
    for (const row of ROWS) {
      const got = {};
      for (const guard of Object.keys(GUARDS)) {
        const r = run(guard, root, payloadOf(row, posture));
        got[guard] = r.status;
        const want = expected(row, posture, guard);
        assert.equal(r.status, want, `${guard} on "${row.name}": exit ${r.status}, expected ${want}\n${r.stderr}`);
        if (row.reason) assert.ok(r.stderr.includes(row.reason), `${guard} on "${row.name}" names "${row.reason}"\n${r.stderr}`);
      }
      if (!row.except?.[posture]) assert.equal(got.protect, got.enforce, `the two guards disagree on "${row.name}"`);
    }
  });

  test(`★ ATTRIBUTION (L40), ${posture} posture: each pathless deny's twin with a readable in-scope path is allowed`, () => {
    const root = project(posture);
    const inScope = POSTURES[posture].inScope;
    for (const row of ROWS.filter((r) => r.twin)) {
      const twin = { ...row.twin, tool_input: { file_path: inScope } };
      for (const guard of Object.keys(GUARDS)) {
        const r = run(guard, root, twin);
        assert.equal(r.status, 0, `${guard}: the twin of "${row.name}" must be allowed\n${r.stderr}`);
      }
    }
  });
}

test("★ FIXED TEXT: a pathless deny echoes nothing from the payload, from either guard", () => {
  const marker = "PAYLOAD-MARKER-7f3a9c";
  const root = project("dev");
  const payload = { tool_name: "Write", tool_input: { target_file: `pharn/${marker}.md`, content: marker, note: `\n${marker}\n` } };
  for (const guard of Object.keys(GUARDS)) {
    const r = run(guard, root, payload);
    assert.equal(r.status, 2, guard);
    assert.ok(!r.stdout.includes(marker) && !r.stderr.includes(marker), `${guard} echoed the payload`);
    const decision = JSON.parse(r.stdout);
    assert.equal(decision.hookSpecificOutput.permissionDecision, "deny", guard);
    assert.ok(decision.hookSpecificOutput.permissionDecisionReason.includes(NO_PATH), guard);
  }
});
