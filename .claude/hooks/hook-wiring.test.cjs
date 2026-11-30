// .claude/hooks/hook-wiring.test.cjs — executes the REAL guard wiring in .claude/settings.json.
//
// WHY THIS FILE EXISTS (hook-cwd-anchoring). Every other hook suite spawns a hook by ABSOLUTE script path,
// which is not how Claude Code runs it. Claude Code runs the `command` STRING from settings.json, and it has
// run it in Claude's CURRENT directory (a desktop-app worktree session started it in the main checkout instead;
// the guards read Claude's directory from the payload's `cwd`, worktree-session-root). The relative form `node .claude/hooks/<guard>.cjs` therefore could not start
// after a persisted `cd` into a subdirectory: node exits 1 (`Cannot find module`), which Claude Code treats
// as a non-blocking error, so BOTH guards were silently off. protect-trusted-paths.test.cjs's "cwd is a
// SUBDIRECTORY" test stayed green through all of it, because it never exercised the command string
// (lessons-learned L41: a default every test overrides is exercised by nothing). These tests run the
// committed entries themselves, and a negative control proves they can tell the fix from the defect (L40).
//
// 7.33.0 (guard-exec-wiring, CORE-625): both guards are wired in EXEC form — `"command": "node"` plus `"args"` — as
// the Stop guard has been since 6.12.0. The hooks reference documents that form as "spawns the command directly
// without a shell" (added in Claude Code 2.1.139), with path placeholders substituted into each `args` element. So
// these tests spawn the committed entry exactly that way: the placeholder replaced in each argument, `node` started
// with no shell, on every platform. Before, the shell form ran under `sh -c` here, Git Bash and PowerShell ran under
// no test, and a project path holding `"`, a backtick, `$` or `\` was a stated unsupported case (pharn/LIMITS.md §7).
//
// BOUND (P0): nothing here proves that Claude Code performs the substitution or spawns without a shell — that is its
// documented behaviour, not measured by this file — only that the committed entries are the anchored exec-form ones,
// and that those entries start and deny, from a subdirectory and from a project path holding a space, `$`, a backtick
// and (off Windows) `"`, when it does. CI runs on Linux only, so no check executes these tests on Windows.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const { join } = require("node:path");

const REPO = fs.realpathSync(join(__dirname, "..", ".."));
const MATCHER = "Write|Edit|MultiEdit|NotebookEdit";
const PLACEHOLDER = "${CLAUDE_PROJECT_DIR}";
const SUBDIR = join(REPO, "pharn", "pharn-core");

// The closed set, pinned as WHOLE handler objects (L36): a variant spelling, an extra key or the old command string
// fails the equality below, where a presence test for the placeholder would not.
const GUARDS = ["protect-trusted-paths.cjs", "enforce-writes-scope.cjs"];
const GUARD_HANDLERS = GUARDS.map((g) => ({
  type: "command",
  command: "node",
  args: [`${PLACEHOLDER}/.claude/hooks/${g}`],
  onFailure: "block",
}));
// The shell form shipped from 6.1.0 to 7.32.x. Negative controls only: it must fail the pin, and under `sh -c` in a
// project whose path holds shell metacharacters it must fail to start.
const SHELL_FORM = GUARDS.map((g) => `node "${PLACEHOLDER}"/.claude/hooks/${g}`);
// Exit 2 alone does not prove a DECISION: both guards also exit 2 from their malformed-input and uncaught-exception
// handlers (fail-closed). So every "denies" below also matches the guard's own deny message, and a guard that crashed
// in, say, a project path holding a `"` cannot pass for one that judged the write (L40: test the attributed cause).
const DENY_MESSAGE = {
  "protect-trusted-paths.cjs": /is \(or resolves to\) a trusted file/,
  "enforce-writes-scope.cjs": /write blocked \(writes-scope guard, fix #7\)/,
};
// The two error paths' own words (each guard's `uncaughtException` handler and `denyMalformedHookInput`), refused
// separately because enforce's malformed-input message shares its deny header.
const ERROR_PATH = /failed while deciding|not a usable PreToolUse JSON object/;
function assertDenied(r, guard) {
  const out = `${r.stderr}\n${r.stdout}`;
  assert.equal(r.status, 2, `${guard} must deny, got exit ${r.status}: ${out}`);
  assert.match(out, DENY_MESSAGE[guard], `${guard} exited 2 without its deny message (a crash, not a decision): ${out}`);
  assert.doesNotMatch(out, ERROR_PATH, `${guard} denied through its error path, not by judging the write: ${out}`);
}

// One payload per guard that the guard denies WHATEVER writes-scope is live, so a scope another stage set
// concurrently cannot move the verdict: a trusted doc for fix #2, a path outside every tree for fix #7.
const PAYLOAD = {
  "protect-trusted-paths.cjs": { tool_name: "Edit", tool_input: { file_path: join(REPO, "pharn/LIMITS.md") } },
  "enforce-writes-scope.cjs": { tool_name: "Write", tool_input: { file_path: join(os.tmpdir(), "pharn-wiring-probe.md") } },
};

function readSettings() {
  return JSON.parse(fs.readFileSync(join(REPO, ".claude", "settings.json"), "utf8"));
}

/** Every handler under the guards' matcher, in order, as committed. */
function guardHandlers(settings) {
  const groups = (settings && settings.hooks && settings.hooks.PreToolUse) || [];
  return groups.filter((g) => g && g.matcher === MATCHER).flatMap((g) => (Array.isArray(g.hooks) ? g.hooks : []));
}

// 7.3.0 (guard-wiring, review 2026-11-03 HIGH): a guard that cannot START, or that times out, is a non-blocking error
// to Claude Code, so the write went through. Claude Code 2.1.295 added a handler field that turns that failure into a
// block (`"onFailure": "block"`, hooks.md "Block the action when a hook fails"), so both guard handlers carry it.
// 7.33.0 (guard-exec-wiring): the same handlers moved to exec form, so the whole object is now
// {type, command: "node", args: [<anchored script>], onFailure: "block"} (L36): a missing or other `onFailure`, a
// relative or quoted `args` path, the old shell-form command, a `shell` key or any extra key fails.
// The Stop guard must NOT carry `onFailure` — it fails open by design, and the field has no effect on Stop (hooks.md)
// — which assertStopWired() below already pins by whole-object equality.
// BOUND (P0): this pins the committed bytes only. That Claude Code honours `onFailure` is its documented behaviour
// from 2.1.295 on, and `args` from 2.1.139 on (its changelog); older clients are not measured (pharn/LIMITS.md §7).
function assertGuardsWired(settings) {
  assert.deepEqual(
    JSON.parse(JSON.stringify(guardHandlers(settings))),
    GUARD_HANDLERS,
    'both guard handlers must be exactly {type, command: "node", args: [<anchored script>], onFailure: "block"}, in this order'
  );
}

/** Spawns a committed exec-form handler the way the hooks reference documents: the placeholder substituted into each
 *  `args` element, the command started directly, no shell. The placeholder is also exported, as Claude Code does. */
function runExecHandler(handler, root, cwd, payload) {
  const argv = handler.args.map((a) => a.split(PLACEHOLDER).join(root));
  return spawnSync(handler.command === "node" ? process.execPath : handler.command, argv, {
    cwd,
    input: JSON.stringify(payload),
    encoding: "utf8",
    shell: false,
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
}

/** The old shell form, run the way it was documented for macOS/Linux: the placeholder substituted as TEXT into the
 *  command string, which `sh -c` then parses. Negative controls only (POSIX). */
function runShellForm(command, root, cwd, payload) {
  return spawnSync("/bin/sh", ["-c", command.split(PLACEHOLDER).join(root)], {
    cwd,
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
}

test('✧ the Write|Edit|MultiEdit|NotebookEdit matcher wires EXACTLY the two exec-form guard handlers, with `"onFailure": "block"` (7.33.0)', () => {
  assertGuardsWired(readSettings());
});

test("✧ the wiring check DISCRIMINATES: a relative or quoted path, the old shell form, an onFailure change, or an extra key fails it (L40 negative control)", () => {
  const settings = readSettings();
  const planted = (mutate) => {
    const copy = JSON.parse(JSON.stringify(settings));
    mutate(copy.hooks.PreToolUse.find((g) => g.matcher === MATCHER).hooks);
    return copy;
  };
  for (const [label, mutate] of [
    ["a relative args path", (hs) => (hs[0].args = [".claude/hooks/protect-trusted-paths.cjs"])],
    ["a ./-relative args path", (hs) => (hs[1].args = ["./.claude/hooks/enforce-writes-scope.cjs"])],
    ["a quoted placeholder inside args", (hs) => (hs[0].args = [`"${PLACEHOLDER}"/.claude/hooks/protect-trusted-paths.cjs`])],
    ["the old shell-form command, no args", (hs) => (hs[0] = { type: "command", command: SHELL_FORM[0], onFailure: "block" })],
    ["the old shell-form command on the second guard", (hs) => (hs[1] = { type: "command", command: SHELL_FORM[1], onFailure: "block" })],
    ["onFailure removed from the first guard", (hs) => delete hs[0].onFailure],
    ["onFailure removed from the second guard", (hs) => delete hs[1].onFailure],
    ['"continue"', (hs) => (hs[1].onFailure = "continue")],
    ['"Block"', (hs) => (hs[0].onFailure = "Block")],
    ["an extra key", (hs) => (hs[0].timeout = 600)],
    ["a shell key", (hs) => (hs[1].shell = "bash")],
    ["the guards swapped", (hs) => hs.reverse()],
  ]) {
    assert.throws(() => assertGuardsWired(planted(mutate)), /onFailure: "block"/, `${label} must fail`);
  }
  assert.throws(() => assertGuardsWired({}), /onFailure: "block"/, "no hooks at all must fail");
  const stopBlocking = JSON.parse(JSON.stringify(settings));
  stopBlocking.hooks.Stop[0].hooks[0].onFailure = "block";
  assert.throws(() => assertStopWired(stopBlocking), /exactly the staged one/, "onFailure on the Stop guard must fail");
});

// `disableAllHooks: true` in a settings file Claude Code loads turns off EVERY hook, both guards included, and leaves
// the wiring above untouched — so the matcher test stays green while nothing runs (audit SEC-7, 6.64.3). The two
// project files are checked: settings.json (committed) and settings.local.json (gitignored, checked when present).
// The key is refused whatever its value: `false` today is one edit from `true`, and no shipped file needs it.
// BOUND (P0): a user-level ~/.claude/settings.json is outside the repo and outside this test (pharn/LIMITS.md §6).
const PROJECT_SETTINGS = [join(".claude", "settings.json"), join(".claude", "settings.local.json")];
function assertHooksNotDisabled(settings, rel) {
  assert.ok(settings !== null && typeof settings === "object" && !Array.isArray(settings), `${rel} is not a JSON object`);
  assert.ok(!Object.hasOwn(settings, "disableAllHooks"), `${rel} carries a disableAllHooks key — it switches off both write guards`);
}

test("✧ no project settings file carries `disableAllHooks` (settings.json always; settings.local.json when present)", () => {
  let checked = 0;
  for (const rel of PROJECT_SETTINGS) {
    const abs = join(REPO, rel);
    if (rel.endsWith("settings.local.json") && !fs.existsSync(abs)) continue;
    assertHooksNotDisabled(JSON.parse(fs.readFileSync(abs, "utf8")), rel);
    checked += 1;
  }
  assert.ok(checked >= 1, "the committed settings.json must always be checked");
});

test("✧ the disableAllHooks check DISCRIMINATES: the key with either value fails it (L40 negative control)", () => {
  const settings = JSON.parse(fs.readFileSync(join(REPO, ".claude", "settings.json"), "utf8"));
  assert.doesNotThrow(() => assertHooksNotDisabled(settings, "settings.json"));
  for (const value of [true, false]) {
    const planted = { ...JSON.parse(JSON.stringify(settings)), disableAllHooks: value };
    assert.throws(() => assertHooksNotDisabled(planted, "planted"), /disableAllHooks/, `disableAllHooks: ${value} must fail`);
  }
  assert.throws(() => assertHooksNotDisabled([], "planted"), /not a JSON object/);
});

// 7.1.0 (loop-isolation-stop): /pharn-loop's entry isolation check reads only the environment, and a project settings
// file's `env` block sets the environment of every command Claude Code runs. So neither project file may set any input
// of that check: `PHARN_ISOLATED`, an env isolation code's or a credential env var's name (read from the core, the one
// owner — L35), HOME / USERPROFILE / SSH_AUTH_SOCK, git's config redirection (`GIT_CONFIG*`, XDG_CONFIG_HOME), or any
// key containing `ACCEPT` (the opt-in is argv, never env; the pin keeps it that way). BOUND (P0): this repo's own files
// only — tests never ship, so an install's settings, and a user-level ~/.claude/settings.json, are unchecked
// (pharn/pharn-contracts/loop-record.md, "The isolation field").
async function isolationInputOffenders(settings) {
  const core = await import(join(REPO, "pharn", "floor", "check-run-isolation-core.mjs"));
  const names = new Set([...core.ISOLATION_ENV.map((e) => e.name), ...core.CREDENTIAL_ENV, ...core.PROBE_ENV, "XDG_CONFIG_HOME"]);
  const env = settings && typeof settings.env === "object" && settings.env !== null ? settings.env : {};
  return Object.keys(env).filter((k) => names.has(k) || /^GIT_CONFIG/.test(k) || /ACCEPT/i.test(k));
}

test("✧ no project settings file's `env` sets an input of /pharn-loop's isolation check", async () => {
  let checked = 0;
  for (const rel of PROJECT_SETTINGS) {
    const abs = join(REPO, rel);
    if (rel.endsWith("settings.local.json") && !fs.existsSync(abs)) continue;
    assert.deepEqual(
      await isolationInputOffenders(JSON.parse(fs.readFileSync(abs, "utf8"))),
      [],
      `${rel} sets an isolation input under env`
    );
    checked += 1;
  }
  assert.ok(checked >= 1, "the committed settings.json must always be checked");
});

test("✧ the isolation-input check DISCRIMINATES: each class of planted key fails it (L40 negative control)", async () => {
  const settings = JSON.parse(fs.readFileSync(join(REPO, ".claude", "settings.json"), "utf8"));
  for (const key of ["PHARN_ISOLATED", "CODESPACES", "GH_TOKEN", "HOME", "GIT_CONFIG_GLOBAL", "PHARN_ACCEPT_HOST_EXECUTION"]) {
    const planted = { ...JSON.parse(JSON.stringify(settings)), env: { ...(settings.env || {}), [key]: "1" } };
    assert.deepEqual(await isolationInputOffenders(planted), [key], `env.${key} must fail`);
  }
  assert.deepEqual(await isolationInputOffenders({ env: { NODE_OPTIONS: "x" } }), [], "an unrelated key passes");
});

test("✧ assertDenied DISCRIMINATES: exit 2 from either guard's crash or malformed-input path fails it; a real denial passes (L40)", () => {
  const real = {
    "protect-trusted-paths.cjs":
      "BLOCKED by PHARN floor: /p/pharn/LIMITS.md is (or resolves to) a trusted file (CONSTITUTION P2 / fix #2).",
    "enforce-writes-scope.cjs": "PHARN floor — write blocked (writes-scope guard, fix #7)\n  Blocked path : pharn/LIMITS.md",
  };
  const crash = {
    "protect-trusted-paths.cjs": "the trusted-path guard failed while deciding; the write is denied — fail-closed",
    "enforce-writes-scope.cjs": "the writes-scope guard failed while deciding; the write is denied — fail-closed",
  };
  const malformed = {
    "protect-trusted-paths.cjs": "hook input is not a usable PreToolUse JSON object — fail-closed; the write is denied.",
    "enforce-writes-scope.cjs":
      "PHARN floor — write blocked (writes-scope guard, fix #7)\nWHY: hook input is not a usable PreToolUse JSON object — fail-closed.",
  };
  for (const g of GUARDS) {
    assert.doesNotThrow(() => assertDenied({ status: 2, stderr: real[g], stdout: "" }, g), `${g}: a real denial must pass`);
    assert.throws(
      () => assertDenied({ status: 2, stderr: crash[g], stdout: "" }, g),
      /without its deny message|error path/,
      `${g}: a crash must fail`
    );
    assert.throws(
      () => assertDenied({ status: 2, stderr: "", stdout: malformed[g] }, g),
      /without its deny message|error path/,
      `${g}: malformed input must fail`
    );
    assert.throws(() => assertDenied({ status: 1, stderr: real[g], stdout: "" }, g), /must deny/, `${g}: exit 1 must fail`);
  }
});

test("precondition: the subdirectory these tests start the guards from exists", () => {
  assert.ok(fs.statSync(SUBDIR).isDirectory(), `${SUBDIR} must exist for the subdirectory cases to mean anything`);
});

for (let i = 0; i < GUARDS.length; i++) {
  const guard = GUARDS[i];
  // The COMMITTED entry, read from settings.json — never the constant — so the production path is what runs (L45).
  const committed = () => {
    const h = guardHandlers(readSettings())[i];
    assert.ok(h && Array.isArray(h.args), `settings.json must wire ${guard} in exec form at position ${i}`);
    return h;
  };

  test(`✧ ${guard}: the committed exec-form entry STARTS and denies when Claude's cwd is a subdirectory`, () => {
    const r = runExecHandler(committed(), REPO, SUBDIR, PAYLOAD[guard]);
    assertDenied(r, guard);
  });

  test(`✧ NEGATIVE CONTROL: ${guard} with a relative args path does NOT start from that subdirectory`, () => {
    const relative = { ...committed(), args: [`.claude/hooks/${guard}`] };
    const r = runExecHandler(relative, REPO, SUBDIR, PAYLOAD[guard]);
    assert.ok(r.status !== 0 && r.status !== 2, `a relative path must fail to start here (the defect), got exit ${r.status}`);
    assert.match(r.stderr, /Cannot find module/);
  });

  test(`${guard}: the committed exec-form entry denies from the repo root too (control)`, () => {
    assertDenied(runExecHandler(committed(), REPO, REPO, PAYLOAD[guard]), guard);
  });
}

// ---------------------------------------------------------------------------------------------------
// A project whose PATH holds shell metacharacters (7.33.0, CORE-625). Under the shell form the placeholder was
// substituted as text into a `sh -c` string, so a `"` closed the quotes, a backtick ran a command and `$NAME`
// expanded: the guard then did not start (pharn/LIMITS.md §7, the bound this change removes for exec form). A space
// alone never broke it — the placeholder was quoted — and the control below shows that too, so the test attributes
// the failure to the metacharacters, not to the space (L40). `\` is left out: the guards' own path folding reads a
// backslash as a separator, so a root containing one is not claimed. The fixture is an unsignalled tree (a `.git`,
// no pharn.config.json, no .dev/floor/), so both guards are fail-closed and deny `Edit pharn/LIMITS.md`.
// ---------------------------------------------------------------------------------------------------

const POSIX = process.platform !== "win32";
// `$HOME` (a variable that is set) and a backtick around `true` are what `sh` expands — a `$` before a non-name
// character would stay literal and prove nothing. `true` runs nothing harmful when the old form executes it.
const COMBINED = POSIX ? 'a b $HOME `true` "q"' : "a b $HOME `true`";
const PER_CHARACTER = [
  ["a space", "sp ace"],
  ["a dollar variable", "dol$HOME"],
  ["a backtick", "back`true`tick"],
  ...(POSIX ? [["a double quote", 'quo"te']] : []),
];

/** A throwaway project at `<tmp>/<name>` holding both guard scripts; returns its root (realpath'd). */
function specialProject(name) {
  const base = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), "wiring-path-")));
  const root = join(base, name);
  fs.mkdirSync(join(root, ".git"), { recursive: true });
  fs.mkdirSync(join(root, ".claude", "hooks"), { recursive: true });
  for (const g of GUARDS) fs.copyFileSync(join(REPO, ".claude", "hooks", g), join(root, ".claude", "hooks", g));
  fs.mkdirSync(join(root, "pharn", "pharn-core"), { recursive: true });
  return { base, root, sub: join(root, "pharn", "pharn-core") };
}

const trustedDocEdit = (root) => ({ tool_name: "Edit", tool_input: { file_path: join(root, "pharn", "LIMITS.md") } });

for (const [label, name] of [["all of them together", COMBINED], ...PER_CHARACTER]) {
  test(`✧ a project path holding ${label} (${JSON.stringify(name)}): each committed exec-form entry starts from a subdirectory and denies a trusted-doc write`, () => {
    const { base, root, sub } = specialProject(name);
    try {
      guardHandlers(readSettings()).forEach((h, i) => {
        const r = runExecHandler(h, root, sub, trustedDocEdit(root));
        assertDenied(r, GUARDS[i]);
      });
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
}

test("✧ NEGATIVE CONTROL: in the metacharacter project the old shell form does NOT start — and with only a space it did (L40 attribution)", (t) => {
  if (!POSIX) return t.skip("sh -c is the macOS/Linux shape the shell form was documented for");
  const meta = specialProject(COMBINED);
  const space = specialProject("sp ace");
  try {
    for (let i = 0; i < GUARDS.length; i++) {
      const broken = runShellForm(SHELL_FORM[i], meta.root, meta.sub, trustedDocEdit(meta.root));
      assert.ok(
        broken.status !== 0 && broken.status !== 2,
        `${GUARDS[i]}: the shell form must fail to start here, got exit ${broken.status}`
      );
      assert.match(broken.stderr, /Cannot find module/);
      const quoted = runShellForm(SHELL_FORM[i], space.root, space.sub, trustedDocEdit(space.root));
      assertDenied(quoted, GUARDS[i]); // a space alone never broke the quoted shell form
    }
  } finally {
    fs.rmSync(meta.base, { recursive: true, force: true });
    fs.rmSync(space.base, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------------------------
// The STOP guard's wiring — a SECOND shape, kept apart from the PreToolUse reader above rather than
// widening it: matcher-less (Stop has no matcher support), EXEC form (`command` + `args`, no shell), and an
// explicit small timeout so a stalled guard cannot sit on every turn end for the 600 s default.
//
// settings.json is protected (fix #2), so a HUMAN applied this entry
// (.dev/features/loop-stop-guard/settings-patch/APPLY.md). Until 6.49.3 the first test accepted an ABSENT Stop
// event with only a diagnostic, so deleting the guard's wiring failed no test (audit P3-M). The entry has been
// wired since, so the test now REQUIRES it, exactly as staged, and a negative control proves an absent or altered
// block fails (L4). The staged entry itself is EXECUTED below (L45).
// ---------------------------------------------------------------------------------------------------

const STOP_ENTRY = Object.freeze({
  type: "command",
  command: "node",
  args: Object.freeze([`${PLACEHOLDER}/.claude/hooks/require-loop-record.cjs`]),
  timeout: 10,
});
const APPLY = join(REPO, ".dev", "features", "loop-stop-guard", "settings-patch", "APPLY.md");

/** Throws unless `settings` wires the Stop event as exactly the staged entry — present, matcher-less, exec form,
 *  timeout 10. An absent `hooks` or `Stop` key is a failure, never a skip. */
function assertStopWired(settings) {
  const stop = settings && settings.hooks ? settings.hooks.Stop : undefined;
  assert.ok(stop !== undefined, "the Stop guard is NOT WIRED in .claude/settings.json — require-loop-record.cjs never runs");
  assert.deepEqual(
    JSON.parse(JSON.stringify(stop)),
    [{ hooks: [JSON.parse(JSON.stringify(STOP_ENTRY))] }],
    "the wired Stop entry must be exactly the staged one — matcher-less, exec form, timeout 10"
  );
}

test("✧ the Stop event is WIRED, exactly as the staged entry (required since 6.49.3)", () => {
  assertStopWired(JSON.parse(fs.readFileSync(join(REPO, ".claude", "settings.json"), "utf8")));
});

test("✧ the Stop-wiring check DISCRIMINATES: an absent or altered Stop block fails it (L4 negative control)", () => {
  const settings = JSON.parse(fs.readFileSync(join(REPO, ".claude", "settings.json"), "utf8"));
  const without = JSON.parse(JSON.stringify(settings));
  delete without.hooks.Stop;
  assert.throws(() => assertStopWired(without), /NOT WIRED/, "deleting the Stop block must fail");
  assert.throws(() => assertStopWired({}), /NOT WIRED/, "a settings file with no hooks at all must fail");
  const altered = JSON.parse(JSON.stringify(settings));
  altered.hooks.Stop[0].hooks[0].timeout = 600;
  assert.throws(() => assertStopWired(altered), /exactly the staged one/, "a changed timeout must fail");
  const shell = JSON.parse(JSON.stringify(settings));
  shell.hooks.Stop[0].hooks[0] = { type: "command", command: `node "${PLACEHOLDER}"/.claude/hooks/require-loop-record.cjs`, timeout: 10 };
  assert.throws(() => assertStopWired(shell), /exactly the staged one/, "the shell form must fail");
});

test("✧ the staged APPLY.md carries this exact entry (the patch and the test cannot drift apart)", () => {
  const text = fs.readFileSync(APPLY, "utf8");
  assert.ok(text.includes(JSON.stringify(STOP_ENTRY)), "APPLY.md must contain the entry verbatim as one JSON line");
});

/** A throwaway project with the guard, an open run for SESSION, and a feature directory with no record. */
function stopFixture() {
  const root = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), "wiring-stop-")));
  fs.mkdirSync(join(root, ".git"));
  fs.mkdirSync(join(root, ".claude", "hooks"), { recursive: true });
  fs.copyFileSync(join(REPO, ".claude", "hooks", "require-loop-record.cjs"), join(root, ".claude", "hooks", "require-loop-record.cjs"));
  fs.mkdirSync(join(root, "pharn", ".run", "pharn-loop", "demo"), { recursive: true });
  fs.writeFileSync(
    join(root, "pharn", ".run", "pharn-loop", "demo", "active.json"),
    JSON.stringify({
      schema: "pharn-loop-active/1",
      name: "demo",
      session_id: "wiring-session",
      started_at: new Date().toISOString(),
      cap: 3,
    })
  );
  fs.mkdirSync(join(root, "pharn", "features", "demo", "sub"), { recursive: true });
  return root;
}

function runExecForm(entry, root, cwd) {
  const argv = entry.args.map((a) => a.split(PLACEHOLDER).join(root));
  return spawnSync(entry.command === "node" ? process.execPath : entry.command, argv, {
    cwd,
    input: JSON.stringify({ session_id: "wiring-session", permission_mode: "default", hook_event_name: "Stop", stop_hook_active: false }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
}

test("✧ the staged Stop entry STARTS in exec form from a SUBDIRECTORY and blocks an open, record-less run", (t) => {
  if (process.platform === "win32") return t.skip("POSIX fixture");
  const root = stopFixture();
  try {
    const r = runExecForm(STOP_ENTRY, root, join(root, "pharn", "features", "demo", "sub"));
    assert.equal(r.status, 0, `the guard must exit 0, got ${r.status}: ${r.stderr}`);
    assert.equal(JSON.parse(r.stdout).decision, "block");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("✧ NEGATIVE CONTROL: a mistyped (relative) path does NOT start from that subdirectory — the test can tell them apart (L40)", (t) => {
  if (process.platform === "win32") return t.skip("POSIX fixture");
  const root = stopFixture();
  try {
    const typo = { ...STOP_ENTRY, args: ["./.claude/hooks/require-loop-record.cjs"] };
    const r = runExecForm(typo, root, join(root, "pharn", "features", "demo", "sub"));
    assert.ok(r.status !== 0, "a mistyped path must fail to start (the silent-disable class)");
    assert.match(r.stderr, /Cannot find module/);
    assert.equal(r.stdout.trim(), "", "and it blocks nothing — which is why the anchored form matters");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
