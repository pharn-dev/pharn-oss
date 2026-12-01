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
//
// 7.33.2 (guard-nul-parity): a path holding a NUL byte is denied by both guards in both postures. Until then the table
// carried one parity exception, enforce allowing `x\u0000y.md` in the installed posture (audit SEC-11 had added the NUL
// deny to protect only); the rows below now hold a NUL-bearing path in each field the guards read, plus one in-scope
// path whose exit code moves in both postures, with no exception.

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
const NUL = "a path contains a NUL byte";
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
  // A NUL byte in a path (7.33.2): denied by both guards in both postures, in each field they read. Before 7.33.2 enforce
  // judged such a path by its scope like any other name: it allowed every NUL row below in the installed posture (exit 0),
  // and in the dev posture it allowed the in-scope row and denied the others only because `x\u0000y.md` is outside the
  // default-safe-set, so there the reason string, not the exit code, attributes the deny. Node's fs refuses such a name,
  // so no file was written either way.
  {
    name: "Write, an in-scope path with a NUL byte added",
    payload: (inScope) => ({ tool_name: "Write", tool_input: { file_path: `${inScope}\u0000` } }),
    code: 2,
    reason: NUL,
    twin: { tool_name: "Write" },
  },
  {
    name: "Write, file_path holds a NUL byte",
    payload: { tool_name: "Write", tool_input: { file_path: "x\u0000y.md" } },
    code: 2,
    reason: NUL,
    twin: { tool_name: "Write" },
  },
  {
    name: "Edit, path holds a NUL byte",
    payload: { tool_name: "Edit", tool_input: { path: "x\u0000y.md" } },
    code: 2,
    reason: NUL,
    twin: { tool_name: "Edit" },
  },
  {
    name: "NotebookEdit, notebook_path holds a NUL byte",
    payload: { tool_name: "NotebookEdit", tool_input: { notebook_path: "x\u0000y.ipynb" } },
    code: 2,
    reason: NUL,
    twin: { tool_name: "NotebookEdit" },
  },
  {
    name: "MultiEdit, edits[].file_path holds a NUL byte",
    payload: { tool_name: "MultiEdit", tool_input: { edits: [{ file_path: "x\u0000y.md", old_string: "a", new_string: "b" }] } },
    code: 2,
    reason: NUL,
    twin: { tool_name: "MultiEdit" },
  },
  {
    name: "no tool name, file_path holds a NUL byte",
    payload: { tool_input: { file_path: "x\u0000y.md" } },
    code: 2,
    reason: NUL,
    twin: {},
  },
  { name: "control: Write, in scope", payload: (inScope) => ({ tool_name: "Write", tool_input: { file_path: inScope } }), code: 0 },
  { name: "control: no tool name, in scope", payload: (inScope) => ({ tool_input: { file_path: inScope } }), code: 0 },
  // The four-name bound, kept on purpose (pharn/LIMITS.md §7): another tool name is allowed unread.
  { name: "bound: Read, a control file", payload: { tool_name: "Read", tool_input: { file_path: ".claude/settings.json" } }, code: 0 },
  { name: "bound: Read, no path", payload: { tool_name: "Read", tool_input: {} }, code: 0 },
  { name: "bound: write_file, trusted doc", payload: { tool_name: "write_file", tool_input: { file_path: TRUSTED } }, code: 0 },
  // The NUL deny is for a WRITE call only (pharn/LIMITS.md §7, "a write call whose path holds a NUL byte"): a read tool
  // carrying a NUL path is allowed unread like any other non-write call (REVIEW.md, the L37 excluded member).
  {
    name: "bound: Read, a path holding a NUL byte",
    payload: { tool_name: "Read", tool_input: { file_path: "x\u0000y.md", path: "x\u0000y" } },
    code: 0,
  },
];

const payloadOf = (row, posture) => (typeof row.payload === "function" ? row.payload(POSTURES[posture].inScope) : row.payload);

test("★ NON-VACUOUS (L34): the table holds deny rows, allow rows, attribution twins and both reasons", () => {
  assert.ok(ROWS.some((r) => r.code === 2 && r.reason === NO_PATH));
  assert.ok(ROWS.some((r) => r.code === 2 && r.reason === EMPTY));
  assert.ok(ROWS.some((r) => r.code === 0));
  assert.ok(ROWS.filter((r) => r.twin).length >= 8);
  assert.deepEqual(Object.keys(POSTURES), ["dev", "installed"]);
  assert.deepEqual(Object.keys(GUARDS), ["protect", "enforce"]);
});

test("★ NON-VACUOUS (7.33.2): the table holds NUL deny rows, and no row is exempt from parity", () => {
  assert.ok(ROWS.filter((r) => r.code === 2 && r.reason === NUL).length >= 6);
  assert.ok(
    ROWS.some((r) => r.code === 0 && /NUL/.test(r.name)),
    "a non-write row carrying a NUL path stays allowed"
  );
  // Every row names one exit code that both guards must give: a key such as 7.33.1's `except` cannot come back.
  assert.ok(ROWS.every((r) => Object.keys(r).every((k) => ["name", "payload", "code", "reason", "twin"].includes(k))));
});

for (const posture of Object.keys(POSTURES)) {
  test(`★ ROWS + PARITY (L29, L31), ${posture} posture: each row's exit code, the same from both guards`, () => {
    const root = project(posture);
    for (const row of ROWS) {
      const got = {};
      for (const guard of Object.keys(GUARDS)) {
        const r = run(guard, root, payloadOf(row, posture));
        got[guard] = r.status;
        assert.equal(r.status, row.code, `${guard} on "${row.name}": exit ${r.status}, expected ${row.code}\n${r.stderr}`);
        if (row.reason) assert.ok(r.stderr.includes(row.reason), `${guard} on "${row.name}" names "${row.reason}"\n${r.stderr}`);
      }
      assert.equal(got.protect, got.enforce, `the two guards disagree on "${row.name}"`);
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

test("★ FIXED TEXT (7.33.2): a NUL deny echoes nothing from the path, from either guard, in both postures", () => {
  const marker = "NUL-PATH-MARKER-4b1e";
  for (const posture of Object.keys(POSTURES)) {
    const root = project(posture);
    const payload = { tool_name: "Write", tool_input: { file_path: `${marker}\u0000${marker}.md`, content: marker } };
    for (const guard of Object.keys(GUARDS)) {
      const r = run(guard, root, payload);
      assert.equal(r.status, 2, `${guard}, ${posture}`);
      assert.ok(!r.stdout.includes(marker) && !r.stderr.includes(marker), `${guard} echoed the path (${posture})`);
      const decision = JSON.parse(r.stdout);
      assert.equal(decision.hookSpecificOutput.permissionDecision, "deny", `${guard}, ${posture}`);
      assert.ok(decision.hookSpecificOutput.permissionDecisionReason.includes(NUL), `${guard}, ${posture}`);
    }
  }
});
