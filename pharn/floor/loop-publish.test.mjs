// pharn/floor/loop-publish.test.mjs — behaviour pins for the publish step (7.28.0, CORE-535 loop-publish).
//
// Two kinds of test. (1) PURE and INJECTED: argv, the closeout-document checks, the origin parser, the body, and
// `publish` with recorded git/gh/check runners. (2) ★ STUB BINARIES: the CLI itself with a stub `gh` and a logging
// `git` wrapper first on PATH, in a fixture repository whose `origin` is rewritten (insteadOf) to a local bare remote.
// These pin the exact argv of every network-capable call and their order, and that a refused run spawns none.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import fsModule from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENT_LABEL,
  BODY_CAP,
  LABEL_QUERY,
  DOC_KEYS,
  EXIT,
  NO_REPORT_LINE,
  REFUSALS,
  SCHEMA,
  checkCloseout,
  hasAgentLabel,
  inSession,
  labelArgs,
  main,
  openRuns,
  originRepo,
  parseArgs,
  prArgs,
  prBody,
  prUrl,
  publish,
  pushArgs,
  readCloseoutDoc,
  titleOf,
  toolRunner,
} from "./loop-publish.mjs";
import { SCHEMA as CLOSEOUT_SCHEMA } from "./closeout-names-core.mjs";

/** gh's GraphQL answers for the label read (7.37.1): the label found, and no such label. */
const LABEL_FOUND = '{"data":{"repository":{"label":{"name":"agent"}}}}';
const LABEL_NONE = '{"data":{"repository":{"label":null}}}';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, "loop-publish.mjs");
const FEATURE = "demo";
const BRANCH = "pharn-loop/demo";
const ORIGIN = "https://github.com/acme/demo.git";
const REPO = "github.com/acme/demo";
const SHA = "a".repeat(40);
const ISO = '{"outcome":"ISOLATED","evidence":["fs:dockerenv"],"accepted_host_execution":false}';

/** A green closing document as loop-closeout.mjs writes it (its DOC_KEYS), with overrides. */
function greenDoc(over = {}) {
  return {
    schema: CLOSEOUT_SCHEMA,
    feature: FEATURE,
    exit: 0,
    refusal: null,
    outcome: `committed ${BRANCH}`,
    decision: "STOP_GREEN",
    mode: "full",
    blocked: null,
    record_check: "GREEN",
    decision_check: "GREEN",
    run_stop: "ok",
    ledger: "emitted",
    ledger_check: "GREEN",
    report: "rendered",
    freshness: "FRESH",
    excluded_gates: null,
    known_risk: null,
    left_dirty: null,
    branch: BRANCH,
    commit: SHA,
    checkout: BRANCH,
    released: true,
    ...over,
  };
}

function assertDoc(doc) {
  assert.deepEqual(Object.keys(doc).sort(), [...DOC_KEYS].sort(), "the publish document's keys are closed both ways");
  assert.equal(doc.draft, true, "draft is always true");
  if (doc.refusal !== null) assert.ok(REFUSALS.includes(doc.refusal), `refusal ${doc.refusal} is in the closed set`);
}

// ── argv ─────────────────────────────────────────────────────────────────────────────────────────────────────

test("argv: exactly --feature and --branch; the draft, the force, the base and the remote have no option", () => {
  assert.deepEqual(parseArgs(["--feature", FEATURE, "--branch", BRANCH]), { ok: true, feature: FEATURE, branch: BRANCH });
  assert.equal(parseArgs(["--branch", "pharn-loop/demo-2", "--feature", FEATURE]).ok, true);
  for (const extra of [
    ["--no-draft"],
    ["--draft=false"],
    ["--draft"],
    ["--force"],
    ["--base", "main"],
    ["--remote", "x"],
    ["--label", "y"],
  ]) {
    assert.equal(parseArgs(["--feature", FEATURE, "--branch", BRANCH, ...extra]).ok, false, extra.join(" "));
  }
  assert.equal(parseArgs(["--feature", FEATURE, "--feature", FEATURE, "--branch", BRANCH]).ok, false, "a repeated flag");
  assert.equal(parseArgs(["--feature", FEATURE, "--branch"]).ok, false, "a flag with no value");
  assert.equal(parseArgs(["--feature", "Demo", "--branch", "pharn-loop/Demo"]).ok, false, "a slug outside the grammar");
});

test("argv: a branch the closeout grammar does not produce is refused — case, a trailing character, another feature", () => {
  for (const b of [
    "Pharn-loop/demo",
    "pharn-loop/Demo",
    "pharn-loop/demo-",
    "pharn-loop/demo ",
    "pharn-loop/demo-x",
    "pharn-loop/demox",
    "main",
  ]) {
    assert.equal(parseArgs(["--feature", FEATURE, "--branch", b]).ok, false, JSON.stringify(b));
  }
});

// ── the closeout checks ──────────────────────────────────────────────────────────────────────────────────────

test("checkCloseout: a green document passes; every field it reads refuses with its own code", () => {
  assert.deepEqual(checkCloseout(greenDoc(), { feature: FEATURE, branch: BRANCH }), {
    ok: true,
    commit: SHA,
    decision: "STOP_GREEN",
    mode: "full",
  });
  assert.equal(checkCloseout(greenDoc({ decision: "STOP_GREEN_QUICK", mode: "quick" }), { feature: FEATURE, branch: BRANCH }).ok, true);
  const cases = [
    [{ schema: "pharn-loop-closeout/2" }, "closeout-malformed"],
    [{ feature: "other" }, "closeout-other-feature"],
    [{ exit: 3, outcome: "not committed: INCONCLUSIVE", branch: null, commit: null }, "not-committed"],
    [{ exit: 4, outcome: "not committed: evidence stale", branch: null }, "not-committed"],
    [{ outcome: "committed pharn-loop/demo-2" }, "not-committed"],
    [{ branch: "pharn-loop/demo-2", outcome: "committed pharn-loop/demo-2" }, "branch-mismatch"],
    [{ decision: "STOP_CAP" }, "not-green"],
    [{ decision: "STOP_GREEN_QUICK" }, "not-green"],
    [{ mode: "quick" }, "not-green"],
    [{ mode: "toString" }, "not-green"],
    [{ blocked: "S9" }, "not-green"],
    [{ decision_check: "RED" }, "not-green"],
    [{ decision_check: "N/A" }, "not-green"],
    [{ freshness: "STALE" }, "not-green"],
    [{ record_check: "RED" }, "record-red"],
    [{ commit: "abc" }, "closeout-malformed"],
    [{ commit: null }, "closeout-malformed"],
  ];
  for (const [over, refusal] of cases) {
    const r = checkCloseout(greenDoc(over), { feature: FEATURE, branch: BRANCH });
    assert.equal(r.ok, false, JSON.stringify(over));
    assert.equal(r.refusal, refusal, JSON.stringify(over));
  }
});

test("checkCloseout: own properties only, and total over hostile JSON (L15, L62)", () => {
  const inherited = Object.create(greenDoc());
  assert.equal(checkCloseout(inherited, { feature: FEATURE, branch: BRANCH }).ok, false, "inherited fields are not read");
  const hostile = JSON.parse(JSON.stringify(greenDoc()).replace('"exit":0', '"exit":{"toString":1}'));
  const r = checkCloseout(hostile, { feature: FEATURE, branch: BRANCH });
  assert.equal(r.refusal, "not-committed");
  assert.throws(() => String({ toString: 1 }), TypeError, "control: the value really makes String() throw");
  for (const v of [null, [], "x", 1]) assert.equal(checkCloseout(v, { feature: FEATURE, branch: BRANCH }).ok, false);
});

// ── the pieces ───────────────────────────────────────────────────────────────────────────────────────────────

test("originRepo: https, ssh, git and scp forms; anything else is null", () => {
  assert.equal(originRepo(ORIGIN), REPO);
  assert.equal(originRepo("https://github.com/acme/demo"), REPO);
  assert.equal(originRepo("https://x-token@github.com/acme/demo.git/"), REPO);
  assert.equal(originRepo("git@github.com:acme/demo.git\n"), REPO);
  assert.equal(originRepo("ssh://git@ghe.example.com:2222/acme/demo.git"), "ghe.example.com/acme/demo");
  for (const u of [
    "/srv/remote.git",
    "file:///srv/remote.git",
    "https://github.com/acme",
    "https://github.com/a/b/c",
    "git@h:../x",
    "",
    null,
  ]) {
    assert.equal(originRepo(u), null, JSON.stringify(u));
  }
});

test("the three network argv lists: the label read, the push of one SHA, the draft pull request", () => {
  assert.deepEqual(labelArgs(REPO), [
    "api",
    "graphql",
    "--hostname=github.com",
    "--raw-field",
    `query=${LABEL_QUERY}`,
    "--raw-field",
    "owner=acme",
    "--raw-field",
    "name=demo",
    "--raw-field",
    "label=agent",
  ]);
  // One label by exact name (#533 publish-label-paging): no search, no limit, no paging.
  assert.equal(
    LABEL_QUERY,
    "query($owner:String!,$name:String!,$label:String!){repository(owner:$owner,name:$name){label(name:$label){name}}}"
  );
  // Every value is a raw field (the typed --field / -F reads `@<file>`), and the host is ONE token, so a host that
  // starts with "-" cannot be read as a flag (GRILL security finding).
  const hostile = labelArgs("-x.example/-o/-r");
  assert.equal(hostile[2], "--hostname=-x.example");
  assert.ok(!hostile.some((a) => ["-F", "--field", "-f", "--search", "--limit", "--repo"].includes(a)));
  assert.ok(
    hostile.slice(3).every((a, i) => (i % 2 === 0 ? a === "--raw-field" : !a.startsWith("-"))),
    JSON.stringify(hostile)
  );
  assert.deepEqual(pushArgs(SHA, BRANCH), ["push", "--porcelain", "origin", `${SHA}:refs/heads/${BRANCH}`]);
  const base = ["pr", "create", "--repo", REPO, "--draft", "--head", BRANCH, "--title", "pharn-loop: demo", "--body-file", "-"];
  assert.deepEqual(prArgs({ repo: REPO, branch: BRANCH, title: titleOf(FEATURE), label: false }), base);
  assert.deepEqual(prArgs({ repo: REPO, branch: BRANCH, title: titleOf(FEATURE), label: true }), [...base, "--label", AGENT_LABEL]);
});

test("label JSON, PR URL and the body cap", () => {
  // gh's documented answer kinds (L67), each once: found, absent, then every other shape → null (gh-failed).
  assert.equal(hasAgentLabel(LABEL_FOUND), true);
  assert.equal(hasAgentLabel(`${LABEL_FOUND}\n`), true, "gh's trailing newline");
  assert.equal(hasAgentLabel(LABEL_NONE), false);
  assert.equal(hasAgentLabel('{"data":{"repository":{"label":{"name":"Agent"}}}}'), false, "exact name only");
  assert.equal(hasAgentLabel('{"data":{"repository":{"label":{"name":"agents"}}}}'), false);
  assert.equal(hasAgentLabel('{"data":{"repository":{"label":{}}}}'), false, "a label object with no name");
  for (const bad of [
    "not json",
    "",
    "null",
    "[]",
    '[{"name":"agent"}]', // the old `gh label list` shape
    '{"name":"agent"}',
    "{}",
    '{"data":null}',
    '{"data":[]}',
    '{"data":{}}',
    '{"data":{"repository":null}}', // GitHub's answer for a repository it cannot resolve (with errors, exit 1)
    '{"data":{"repository":{}}}',
    '{"data":{"repository":[]}}',
    '{"data":{"repository":{"label":"agent"}}}',
    '{"data":{"repository":{"label":["agent"]}}}',
    '{"errors":[{"message":"x"}]}',
    // A partial result (GRILL error-handling finding): `errors` beside a `data` that would otherwise read found.
    '{"data":{"repository":{"label":{"name":"agent"}}},"errors":[{"message":"x"}]}',
    '{"data":{"repository":{"label":null}},"errors":[]}',
  ]) {
    assert.equal(hasAgentLabel(bad), null, JSON.stringify(bad));
  }
  // L15: a parsed `__proto__` key is an own property of no object it seems to nest under, and a name is compared by
  // equality, never looked up.
  assert.equal(hasAgentLabel('{"__proto__":{"data":{"repository":{"label":{"name":"agent"}}}}}'), null);
  assert.equal(hasAgentLabel('{"data":{"__proto__":{"repository":{"label":{"name":"agent"}}}}}'), null);
  assert.equal(hasAgentLabel('{"data":{"repository":{"__proto__":{"label":{"name":"agent"}}}}}'), null);
  assert.equal(hasAgentLabel('{"data":{"repository":{"label":{"__proto__":{"name":"agent"}}}}}'), false);
  assert.equal(hasAgentLabel('{"data":{"repository":{"label":{"name":"toString"}}}}'), false);
  assert.equal(prUrl("Creating draft pull request\nhttps://github.com/acme/demo/pull/7\n"), "https://github.com/acme/demo/pull/7");
  assert.equal(prUrl("https://github.com/acme/demo/pull/7 extra"), null);
  const small = prBody({ feature: FEATURE, decision: "STOP_GREEN", commit: SHA, report: "# report\n" });
  assert.match(small, /^## pharn-loop: demo\n/);
  assert.match(small, /approved by the model, not by a person/);
  assert.ok(small.endsWith("# report\n"));
  const none = prBody({ feature: FEATURE, decision: "STOP_GREEN_QUICK", commit: SHA, report: null });
  assert.ok(none.endsWith(`---\n\n${NO_REPORT_LINE}\n`), "no report: the header plus the one fixed line");
  assert.equal(NO_REPORT_LINE, "No RUN-REPORT.md: a quick run renders none.");
  const big = prBody({ feature: FEATURE, decision: "STOP_GREEN", commit: SHA, report: "line of the report\n".repeat(10000) });
  assert.ok(big.length <= BODY_CAP, `body ${big.length} within ${BODY_CAP}`);
  assert.match(big, /RUN-REPORT\.md was cut here/);
});

test("inSession: CLAUDECODE non-empty only", () => {
  assert.equal(inSession({ CLAUDECODE: "1" }), true);
  assert.equal(inSession({ CLAUDECODE: "" }), false);
  assert.equal(inSession({}), false);
  assert.equal(inSession(null), false);
});

function tmpRoot() {
  return realpathSync(mkdtempSync(join(tmpdir(), "loop-publish-")));
}

test("openRuns: any marker of the three commands, a dangling link included; a stray file is not a run", () => {
  const root = tmpRoot();
  try {
    assert.deepEqual(openRuns(root), []);
    mkdirSync(join(root, "pharn", ".run", "pharn-loop", "old"), { recursive: true });
    writeFileSync(join(root, "pharn", ".run", "pharn-loop", ".DS_Store"), "");
    assert.deepEqual(openRuns(root), [], "a closed run's directory and a stray file are not runs");
    for (const cmd of ["pharn-loop", "pharn-review", "pharn-ship"]) {
      mkdirSync(join(root, "pharn", ".run", cmd, "x"), { recursive: true });
      symlinkSync(join(root, "nowhere"), join(root, "pharn", ".run", cmd, "x", "active.json"));
      assert.deepEqual(openRuns(root), [join("pharn", ".run", cmd, "x", "active.json")], cmd);
      rmSync(join(root, "pharn", ".run", cmd, "x"), { recursive: true });
    }
    rmSync(join(root, "pharn", ".run", "pharn-ship"), { recursive: true });
    writeFileSync(join(root, "pharn", ".run", "pharn-ship"), "a file where a directory belongs");
    assert.deepEqual(openRuns(root), [join("pharn", ".run", "pharn-ship")]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/** Run `fn` with one node:fs call throwing for paths ending in `suffix` (the loop-closeout suite's method:
 *  syncBuiltinESMExports makes the named imports see the patched function). readSync faults on an fd opened for a hit. */
function withFsFault(call, suffix, fn) {
  const real = {
    lstatSync: fsModule.lstatSync,
    openSync: fsModule.openSync,
    readSync: fsModule.readSync,
    readdirSync: fsModule.readdirSync,
  };
  const hit = (p) => typeof p === "string" && p.endsWith(suffix);
  const fault = (code) => Object.assign(new Error(`${code}: injected ${call} fault`), { code });
  const fds = new Set();
  fsModule.lstatSync = (p, ...rest) => {
    if (call === "lstatSync" && hit(p)) throw fault("EIO");
    return real.lstatSync(p, ...rest);
  };
  fsModule.openSync = (p, ...rest) => {
    if (call === "openSync" && hit(p)) throw fault("EACCES");
    const fd = real.openSync(p, ...rest);
    if (hit(p)) fds.add(fd);
    return fd;
  };
  fsModule.readSync = (fd, ...rest) => {
    if (call === "readSync" && fds.has(fd)) throw fault("EIO");
    return real.readSync(fd, ...rest);
  };
  fsModule.readdirSync = (p, ...rest) => {
    if (call === "readdirSync" && hit(p)) throw fault("EACCES");
    return real.readdirSync(p, ...rest);
  };
  syncBuiltinESMExports();
  try {
    return fn();
  } finally {
    Object.assign(fsModule, real);
    syncBuiltinESMExports();
  }
}

test("fault paths: an unreadable state directory counts as a run open; an unopenable or unreadable document is malformed", () => {
  const root = tmpRoot();
  try {
    mkdirSync(join(root, "pharn", ".run", "pharn-review"), { recursive: true });
    assert.deepEqual(
      withFsFault("lstatSync", join("pharn", ".run", "pharn-ship"), () => openRuns(root)),
      [join("pharn", ".run", "pharn-ship")],
      "an lstat error other than ENOENT is a run open (fail-closed)"
    );
    assert.deepEqual(
      withFsFault("readdirSync", join("pharn", ".run", "pharn-review"), () => openRuns(root)),
      [join("pharn", ".run", "pharn-review")],
      "a state directory that cannot be listed is a run open (fail-closed)"
    );
    const dir = join(root, "pharn", ".run", "pharn-loop", FEATURE);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "closeout.json"), JSON.stringify(greenDoc()));
    assert.equal(withFsFault("openSync", "closeout.json", () => readCloseoutDoc(root, FEATURE)).state, "malformed");
    assert.equal(withFsFault("readSync", "closeout.json", () => readCloseoutDoc(root, FEATURE)).state, "malformed");
    assert.equal(readCloseoutDoc(root, FEATURE).state, "ok", "control: the same file reads ok without a fault");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("toolRunner never throws: a spawn that cannot start reads status null; main turns a crash into exit 1, no closing line", () => {
  const r = toolRunner("git", process.env)(["bad\0arg"]);
  assert.equal(r.status, null);
  assert.equal(typeof r.error, "string");
  const out = [];
  const err = [];
  const realOut = process.stdout.write;
  const realErr = process.stderr.write;
  const prevExit = process.exitCode;
  process.stdout.write = (s) => (out.push(String(s)), true);
  process.stderr.write = (s) => (err.push(String(s)), true);
  try {
    main(["--feature", FEATURE, "--branch", BRANCH], {
      run: () => {
        throw new Error("injected crash");
      },
    });
    assert.equal(process.exitCode, 1);
  } finally {
    process.stdout.write = realOut;
    process.stderr.write = realErr;
    process.exitCode = prevExit;
  }
  assert.deepEqual(out, [], "a crash prints no closing document");
  assert.match(err.join(""), /loop-publish: crashed: injected crash/);
});

test("readCloseoutDoc: absent, a symlink, a symlinked parent, oversized, not JSON, not an object, ok", () => {
  const root = tmpRoot();
  const dir = join(root, "pharn", ".run", "pharn-loop", FEATURE);
  const file = join(dir, "closeout.json");
  try {
    assert.equal(readCloseoutDoc(root, FEATURE).state, "absent");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root, "real.json"), JSON.stringify(greenDoc()));
    symlinkSync(join(root, "real.json"), file);
    assert.equal(readCloseoutDoc(root, FEATURE).state, "malformed", "a symlinked document is never followed");
    rmSync(file);
    symlinkSync(join(root, "nowhere.json"), file);
    assert.equal(readCloseoutDoc(root, FEATURE).state, "malformed", "a dangling link is not absence (L54)");
    rmSync(file);
    for (const [text, want] of [
      ["x".repeat(70000), "malformed"],
      ["{not json", "malformed"],
      ["[1]", "malformed"],
      ["null", "malformed"],
      [JSON.stringify(greenDoc()), "ok"],
    ]) {
      writeFileSync(file, text);
      assert.equal(readCloseoutDoc(root, FEATURE).state, want, text.slice(0, 20));
    }
    rmSync(join(root, "pharn", ".run", "pharn-loop"), { recursive: true });
    mkdirSync(join(root, "elsewhere", FEATURE), { recursive: true });
    writeFileSync(join(root, "elsewhere", FEATURE, "closeout.json"), JSON.stringify(greenDoc()));
    symlinkSync(join(root, "elsewhere"), join(root, "pharn", ".run", "pharn-loop"));
    assert.equal(readCloseoutDoc(root, FEATURE).state, "malformed", "a symlinked parent fails the containment walk");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ── publish, with recorded tools ─────────────────────────────────────────────────────────────────────────────

/** A root holding a green closeout document, and recorders for git, gh and the record check. */
function injected({ doc = greenDoc(), git = {}, gh = {}, check = 0 } = {}) {
  const root = tmpRoot();
  mkdirSync(join(root, "pharn", ".run", "pharn-loop", FEATURE), { recursive: true });
  if (doc !== null) writeFileSync(join(root, "pharn", ".run", "pharn-loop", FEATURE, "closeout.json"), JSON.stringify(doc));
  const calls = [];
  const answer = (table, args) => {
    const key = Object.keys(table).find((k) => args.join(" ").startsWith(k));
    return { status: 0, stdout: "", stderr: "", error: null, ...(key ? table[key] : {}) };
  };
  const gitT = {
    "config --get": { stdout: `${ORIGIN}\n` },
    "rev-parse": { stdout: `${SHA}\n` },
    "cat-file": { stdout: "# report\n" },
    ...git,
  };
  const ghT = { "api graphql": { stdout: LABEL_FOUND }, "pr create": { stdout: "https://github.com/acme/demo/pull/7\n" }, ...gh };
  const opts = {
    feature: FEATURE,
    branch: BRANCH,
    root,
    env: {},
    git: (args) => (calls.push(["git", ...args]), answer(gitT, args)),
    gh: (args, o = {}) => (calls.push(["gh", ...args, ...(o.input !== undefined ? [`<stdin ${o.input.length}>`] : [])]), answer(ghT, args)),
    run: (script, args) => (
      calls.push(["check", script.split("/").pop(), ...args]),
      { status: check, stdout: "", stderr: "", error: null }
    ),
  };
  return { root, calls, opts, done: () => rmSync(root, { recursive: true, force: true }) };
}

test("publish (injected): the green path makes every local check, then the label read, the push, the draft PR — in order", () => {
  const fx = injected();
  try {
    const doc = publish(fx.opts);
    assertDoc(doc);
    assert.equal(doc.exit, EXIT.PUBLISHED);
    assert.equal(doc.label, "applied");
    assert.equal(doc.pushed, true);
    assert.equal(doc.pr_url, "https://github.com/acme/demo/pull/7");
    assert.equal(doc.commit, SHA);
    const shown = fx.calls.map((c) => c.join(" "));
    assert.deepEqual(shown.slice(0, 5), [
      "git config --get remote.origin.url",
      `git rev-parse --verify --quiet refs/heads/${BRANCH}^{commit}`,
      `git diff --quiet ${SHA} -- pharn/features/demo/LOOP.md`,
      "check check-loop-record.mjs pharn/features/demo/LOOP.md",
      `git cat-file blob ${SHA}:pharn/features/demo/RUN-REPORT.md`,
    ]);
    assert.deepEqual(fx.calls.slice(5), [
      ["gh", ...labelArgs(REPO)],
      ["git", ...pushArgs(SHA, BRANCH)],
      ["gh", ...prArgs({ repo: REPO, branch: BRANCH, title: titleOf(FEATURE), label: true }), fx.calls[7].at(-1)],
    ]);
    assert.match(fx.calls[7].at(-1), /^<stdin \d+>$/, "the body reaches gh on stdin");
  } finally {
    fx.done();
  }
});

test("publish (injected): every refusal pushes nothing and calls no gh", () => {
  const cases = [
    [{ env: { CLAUDECODE: "1" } }, {}, "in-session"],
    [{}, { doc: null }, "no-closeout"],
    [{}, { doc: greenDoc({ exit: 3, outcome: "not committed: STOP_CAP" }) }, "not-committed"],
    [{ branch: "pharn-loop/demo-2" }, {}, "branch-mismatch"],
    [{}, { git: { "config --get": { status: 1 } } }, "no-origin"],
    [{}, { git: { "config --get": { stdout: "/srv/remote.git\n" } } }, "origin-unrecognized"],
    [{}, { git: { "rev-parse": { stdout: `${"b".repeat(40)}\n` } } }, "stale"],
    [{}, { git: { "rev-parse": { status: 1, stdout: "" } } }, "stale"],
    [{}, { git: { diff: { status: 1 } } }, "record-changed"],
    [{}, { check: 1 }, "record-red"],
    [{}, { gh: { "api graphql": { status: 1 } } }, "gh-failed"],
    [{}, { gh: { "api graphql": { status: 1, stdout: LABEL_FOUND } } }, "gh-failed"],
    [{}, { gh: { "api graphql": { stdout: "{}" } } }, "gh-failed"],
    [{}, { gh: { "api graphql": { stdout: '[{"name":"agent"}]' } } }, "gh-failed"],
  ];
  for (const [over, setup, refusal] of cases) {
    const fx = injected(setup);
    try {
      const doc = publish({ ...fx.opts, ...over });
      assertDoc(doc);
      assert.equal(doc.exit, EXIT.REFUSED, refusal);
      assert.equal(doc.refusal, refusal);
      assert.equal(doc.pushed, false);
      assert.ok(!fx.calls.some((c) => c[0] === "git" && c[1] === "push"), `${refusal}: no push`);
      assert.ok(!fx.calls.some((c) => c[0] === "gh" && c[1] === "pr"), `${refusal}: no pull request`);
    } finally {
      fx.done();
    }
  }
});

test("publish (injected): an open run marker refuses before the document is read", () => {
  const fx = injected();
  try {
    mkdirSync(join(fx.root, "pharn", ".run", "pharn-ship", "other"), { recursive: true });
    writeFileSync(join(fx.root, "pharn", ".run", "pharn-ship", "other", "active.json"), "{}");
    const doc = publish(fx.opts);
    assert.equal(doc.refusal, "run-open");
    assert.deepEqual(fx.calls, []);
  } finally {
    fx.done();
  }
});

test("publish (injected): label absent → no --label; push fails → exit 3; PR fails → exit 4, pushed", () => {
  let fx = injected({ gh: { "api graphql": { stdout: LABEL_NONE } } });
  try {
    const doc = publish(fx.opts);
    assert.equal(doc.exit, EXIT.PUBLISHED);
    assert.equal(doc.label, "absent");
    assert.ok(!fx.calls.at(-1).includes("--label"));
    assert.ok(fx.calls.at(-1).includes("--draft"));
  } finally {
    fx.done();
  }
  fx = injected({ git: { push: { status: 1 } } });
  try {
    const doc = publish(fx.opts);
    assert.equal(doc.exit, EXIT.PUSH_FAILED);
    assert.equal(doc.pushed, false);
    assert.ok(!fx.calls.some((c) => c[0] === "gh" && c[1] === "pr"));
  } finally {
    fx.done();
  }
  fx = injected({ gh: { "pr create": { status: 1 } } });
  try {
    const doc = publish(fx.opts);
    assertDoc(doc);
    assert.equal(doc.exit, EXIT.PR_FAILED);
    assert.equal(doc.pushed, true);
    assert.equal(doc.pr_url, null);
  } finally {
    fx.done();
  }
});

// ── the source scan ──────────────────────────────────────────────────────────────────────────────────────────

test("no force, merge, mirror, label-create, draft-off or no-verify literal in the module (a scan of string literals)", () => {
  const FORBIDDEN = [
    /["'`][^"'`\n]*--force[^"'`\n]*["'`]/,
    /["'`]-f["'`]/,
    /["'`]\+/,
    /["'`]merge["'`]/,
    /["'`]--mirror["'`]|["'`]--all["'`]|["'`]--tags["'`]/,
    /["'`][^"'`\n]*label create[^"'`\n]*["'`]|["'`]create["'`],\s*["'`]label/,
    /["'`][^"'`\n]*--draft=[^"'`\n]*["'`]/,
    /["'`]--no-verify["'`]|["'`]--admin["'`]/,
  ];
  const src = readFileSync(CLI, "utf8");
  const controls = [
    '"--force-with-lease"',
    '"-f"',
    '"+refs/heads/x"',
    '"merge"',
    '"--mirror"',
    '"label create"',
    '"--draft=false"',
    '"--no-verify"',
  ];
  FORBIDDEN.forEach((re, i) => {
    assert.doesNotMatch(src, re, String(re));
    assert.match(`${src}\nconst x = [${controls[i]}];\n`, re, `control (L60): ${re} fires on an inserted literal`);
  });
});

// ── ★ STUB BINARIES against a local bare remote ──────────────────────────────────────────────────────────────

const REAL_GIT = (() => {
  for (const d of (process.env.PATH ?? "").split(":")) {
    const p = join(d, "git");
    if (d && spawnSync(p, ["--version"], { encoding: "utf8" }).status === 0) return p;
  }
  return "git";
})();

const NETWORK_GIT = new Set(["push", "fetch", "pull", "ls-remote", "clone", "remote", "submodule", "archive"]);

/** The network-capable calls in a git log (records of argv joined by \x1f). */
function networkCalls(gitLog) {
  return gitLog.filter((argv) => NETWORK_GIT.has(argv.find((a) => !a.startsWith("-")) ?? ""));
}

/** A work repository on the loop branch with a committed record and report, a bare remote, the stubs, a document. */
function stubFixture({ quick = false, doc = (sha) => greenDoc({ commit: sha }) } = {}) {
  const root = tmpRoot();
  const work = join(root, "work");
  const bare = join(root, "remote.git");
  const bin = join(root, "bin");
  const logs = join(root, "logs");
  mkdirSync(work);
  mkdirSync(bin);
  mkdirSync(logs);
  writeFileSync(join(root, "gitconfig"), "");
  const genv = { ...process.env, GIT_CONFIG_GLOBAL: join(root, "gitconfig"), GIT_CONFIG_NOSYSTEM: "1" };
  delete genv.CLAUDECODE;
  const g = (cwd, ...args) => {
    const r = spawnSync(REAL_GIT, args, { cwd, encoding: "utf8", env: genv });
    assert.equal(r.status, 0, `fixture: git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  g(root, "init", "-q", "--bare", bare);
  g(work, "init", "-q", "-b", "main");
  g(work, "config", "user.email", "t@example.invalid");
  g(work, "config", "user.name", "t");
  g(work, "config", "commit.gpgsign", "false");
  g(work, "config", "remote.origin.url", ORIGIN);
  g(work, "config", `url.${bare}.insteadOf`, ORIGIN);
  writeFileSync(join(work, ".gitignore"), "pharn/.run/\n");
  writeFileSync(join(work, "README"), "seed\n");
  g(work, "add", "-A");
  g(work, "commit", "-q", "-m", "seed");
  g(work, "switch", "-q", "-c", BRANCH);
  const fd = join(work, "pharn", "features", FEATURE);
  mkdirSync(fd, { recursive: true });
  writeFileSync(
    join(fd, "LOOP.md"),
    `---\ndecision: ${quick ? "STOP_GREEN_QUICK" : "STOP_GREEN"}\niterations: 1\ncap: 3\ncommit: unknown\ndate: 2026-11-29\n` +
      `${quick ? "mode: quick\n" : ""}isolation: ${ISO}\n---\n\n# LOOP — demo\n\n` +
      "## Handoff\n\n### investigated\n\nx\n\n### learned\n\nx\n\n### next_steps\n\nx\n"
  );
  // A quick run renders no RUN-REPORT.md (pharn-loop-quick.md item 8).
  if (!quick) writeFileSync(join(fd, "RUN-REPORT.md"), "# RUN REPORT — demo\n\nthe committed report\n");
  g(work, "add", "-A");
  g(work, "commit", "-q", "-m", "pharn-loop(demo): STOP_GREEN after 1 iteration(s)");
  const sha = g(work, "rev-parse", "HEAD");
  const run = join(work, "pharn", ".run", "pharn-loop", FEATURE);
  mkdirSync(run, { recursive: true });
  writeFileSync(join(run, "isolation.json"), `${ISO}\n`);
  if (doc !== null) writeFileSync(join(run, "closeout.json"), JSON.stringify(doc(sha)));
  // The logging git wrapper and the stub gh: each records its argv (fields joined by \x1f) and, for gh, its stdin.
  writeFileSync(
    join(bin, "git"),
    `#!/bin/sh\n{ for a in "$@"; do printf '%s\\037' "$a"; done; printf '\\n'; } >> "${join(logs, "git.log")}"\nexec "${REAL_GIT}" "$@"\n`
  );
  writeFileSync(
    join(bin, "gh"),
    "#!/bin/sh\n" +
      `{ for a in "$@"; do printf '%s\\037' "$a"; done; printf '\\n'; } >> "${join(logs, "gh.log")}"\n` +
      `labels="$STUB_LABELS"; [ -n "$labels" ] || labels='${LABEL_FOUND}'\n` +
      'if [ "$1" = api ]; then printf \'%s\\n\' "$labels"; exit "${STUB_LABEL_EXIT:-0}"; fi\n' +
      `if [ "$1" = pr ]; then cat > "${join(logs, "body.md")}"; echo https://github.com/acme/demo/pull/7; exit "\${STUB_PR_EXIT:-0}"; fi\n` +
      "exit 99\n"
  );
  chmodSync(join(bin, "git"), 0o755);
  chmodSync(join(bin, "gh"), 0o755);
  const readLog = (name) => {
    let t;
    try {
      t = readFileSync(join(logs, name), "utf8");
    } catch {
      return [];
    }
    return t
      .split("\n")
      .filter(Boolean)
      .map((l) => l.split("\x1f").slice(0, -1));
  };
  const cli = (args = ["--feature", FEATURE, "--branch", BRANCH], extraEnv = {}) => {
    const env = { ...genv, PATH: `${bin}:${process.env.PATH}`, ...extraEnv };
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: work, encoding: "utf8", env });
    const last = r.stdout.trim().split("\n").at(-1);
    return { status: r.status, out: r.stdout, err: r.stderr, doc: JSON.parse(last) };
  };
  const remoteRef = () =>
    spawnSync(REAL_GIT, ["rev-parse", "--verify", "--quiet", `refs/heads/${BRANCH}`], {
      cwd: bare,
      encoding: "utf8",
      env: genv,
    }).stdout.trim();
  return {
    root,
    work,
    bare,
    sha,
    g,
    cli,
    readLog,
    remoteRef,
    body: () => readFileSync(join(logs, "body.md"), "utf8"),
    done: () => rmSync(root, { recursive: true, force: true }),
  };
}

test("★ STUB: a green closeout pushes one branch and opens one draft PR — exactly three network calls, in order", () => {
  const fx = stubFixture();
  try {
    const r = fx.cli();
    assertDoc(r.doc);
    assert.equal(r.status, 0, r.out + r.err);
    assert.equal(r.doc.exit, EXIT.PUBLISHED);
    assert.equal(r.doc.schema, SCHEMA);
    assert.equal(r.doc.pr_url, "https://github.com/acme/demo/pull/7");
    assert.equal(fx.remoteRef(), fx.sha, "the bare remote holds the branch at the checked commit");
    const gitLog = fx.readLog("git.log");
    const ghLog = fx.readLog("gh.log");
    assert.deepEqual(networkCalls(gitLog), [pushArgs(fx.sha, BRANCH)], "the only network-capable git call is the push");
    assert.deepEqual(ghLog, [labelArgs(REPO), prArgs({ repo: REPO, branch: BRANCH, title: titleOf(FEATURE), label: true })]);
    // ORDER (GATE 1): the label read, then the push, then the pull request — read from the two logs' interleaving
    // through the CLI's own step headers.
    const order = [...r.out.matchAll(/^── (gh label lookup|git push|gh pr create --draft) \(exit/gm)].map((m) => m[1]);
    assert.deepEqual(order, ["gh label lookup", "git push", "gh pr create --draft"]);
    assert.match(fx.body(), /^## pharn-loop: demo\n/);
    assert.match(fx.body(), /the committed report/);
    // CONTROL (L60): the network classifier does flag a fetch.
    assert.equal(networkCalls([["fetch", "origin"]]).length, 1);
    assert.equal(r.doc.report, "committed");
  } finally {
    fx.done();
  }
});

test("★ STUB: a quick run (no RUN-REPORT.md) still publishes: the body is the header plus the one fixed line; report absent", () => {
  const fx = stubFixture({
    quick: true,
    doc: (sha) => greenDoc({ commit: sha, decision: "STOP_GREEN_QUICK", mode: "quick", report: "skipped-quick" }),
  });
  try {
    const r = fx.cli();
    assertDoc(r.doc);
    assert.equal(r.status, 0, r.out + r.err);
    assert.equal(r.doc.report, "absent");
    assert.equal(fx.remoteRef(), fx.sha);
    assert.ok(fx.body().endsWith(`---\n\n${NO_REPORT_LINE}\n`), fx.body());
    assert.equal(
      fx
        .readLog("gh.log")
        .at(-1)
        .at(fx.readLog("gh.log").at(-1).indexOf("--title") + 1),
      "pharn-loop: demo"
    );
  } finally {
    fx.done();
  }
});

test("★ STUB: a feature slug outside FEATURE_SLUG_RE is refused before any git or gh call; the title is never free text", () => {
  const fx = stubFixture();
  try {
    for (const f of ["Demo", "demo fix", "demo;touch PWNED", "-demo", "", "a".repeat(65)]) {
      const r = fx.cli(["--feature", f, "--branch", `pharn-loop/${f}`]);
      assert.equal(r.status, 2, JSON.stringify(f));
      assert.equal(r.doc.refusal, "usage", JSON.stringify(f));
    }
    assert.deepEqual(fx.readLog("git.log"), [], "no git call at all");
    assert.deepEqual(fx.readLog("gh.log"), [], "no gh call at all");
    assert.equal(titleOf(FEATURE), "pharn-loop: demo");
  } finally {
    fx.done();
  }
});

test("★ STUB: a blocked closeout, a stale branch, and a branch spelled another way push nothing and call no gh", () => {
  let fx = stubFixture({
    doc: () =>
      greenDoc({ exit: 3, outcome: "not committed: INCONCLUSIVE", decision: "INCONCLUSIVE", blocked: "S9", branch: null, commit: null }),
  });
  try {
    const r = fx.cli();
    assert.equal(r.status, 2);
    assert.equal(r.doc.refusal, "not-committed");
    assert.equal(fx.remoteRef(), "");
    assert.deepEqual(fx.readLog("gh.log"), []);
    assert.deepEqual(networkCalls(fx.readLog("git.log")), []);
  } finally {
    fx.done();
  }
  fx = stubFixture();
  try {
    writeFileSync(join(fx.work, "README"), "amended after the close\n");
    fx.g(fx.work, "commit", "-q", "-am", "a person's change");
    const r = fx.cli();
    assert.equal(r.doc.refusal, "stale");
    assert.equal(fx.remoteRef(), "");
    assert.deepEqual(fx.readLog("gh.log"), []);
    for (const b of ["Pharn-loop/demo", "pharn-loop/demo-", "pharn-loop/demo "]) {
      const v = fx.cli(["--feature", FEATURE, "--branch", b]);
      assert.equal(v.status, 2, b);
      assert.equal(v.doc.refusal, "usage", b);
    }
    assert.deepEqual(networkCalls(fx.readLog("git.log")), []);
    assert.deepEqual(fx.readLog("gh.log"), []);
  } finally {
    fx.done();
  }
});

test("★ STUB: inside a session or with a run open nothing is spawned; a failing label read pushes nothing", () => {
  const fx = stubFixture();
  try {
    assert.equal(fx.cli(undefined, { CLAUDECODE: "1" }).doc.refusal, "in-session");
    mkdirSync(join(fx.work, "pharn", ".run", "pharn-loop", "other"), { recursive: true });
    writeFileSync(join(fx.work, "pharn", ".run", "pharn-loop", "other", "active.json"), "{}");
    assert.equal(fx.cli().doc.refusal, "run-open");
    assert.deepEqual(fx.readLog("git.log"), [], "no git call at all before those refusals");
    rmSync(join(fx.work, "pharn", ".run", "pharn-loop", "other"), { recursive: true });
    const r = fx.cli(undefined, { STUB_LABEL_EXIT: "1" });
    assert.equal(r.doc.refusal, "gh-failed");
    assert.equal(fx.remoteRef(), "");
    assert.deepEqual(networkCalls(fx.readLog("git.log")), []);
    assert.deepEqual(fx.readLog("gh.log"), [labelArgs(REPO)]);
  } finally {
    fx.done();
  }
});

test("★ STUB: a rejected push opens no PR (exit 3); a failed PR leaves the branch pushed (exit 4); no label → no --label", () => {
  const fx = stubFixture();
  try {
    // The remote already holds the branch at an unrelated commit: a push without force is rejected.
    const other = join(fx.root, "other");
    mkdirSync(other);
    fx.g(other, "init", "-q");
    fx.g(other, "config", "user.email", "t@example.invalid");
    fx.g(other, "config", "user.name", "t");
    writeFileSync(join(other, "x"), "x\n");
    fx.g(other, "add", "-A");
    fx.g(other, "commit", "-q", "-m", "unrelated");
    fx.g(other, "push", "-q", fx.bare, `HEAD:refs/heads/${BRANCH}`);
    const before = fx.remoteRef();
    let r = fx.cli();
    assert.equal(r.status, 3, r.out);
    assert.equal(r.doc.pushed, false);
    assert.equal(fx.remoteRef(), before, "the remote branch is unchanged: nothing was forced");
    assert.deepEqual(fx.readLog("gh.log"), [labelArgs(REPO)], "no pull request after a failed push");
    fx.g(fx.bare, "update-ref", "-d", `refs/heads/${BRANCH}`);
    r = fx.cli(undefined, { STUB_PR_EXIT: "1", STUB_LABELS: LABEL_NONE });
    assert.equal(r.status, 4);
    assert.equal(r.doc.pushed, true);
    assert.equal(fx.remoteRef(), fx.sha);
    assert.deepEqual(fx.readLog("gh.log").at(-1), prArgs({ repo: REPO, branch: BRANCH, title: titleOf(FEATURE), label: false }));
  } finally {
    fx.done();
  }
});
