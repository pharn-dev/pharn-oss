// pharn/floor/stage-verify.test.mjs — the /pharn-verify stage script's end-to-end suite. Every test drives the REAL CLI
// as a subprocess over a REAL throwaway git repository that holds its OWN copy of the floor closure and the write
// guards — exactly what an install carries, and what the runner's injected gates need: `run-gates.mjs` spawns
// `pharn/floor/check-build-complete.mjs` and `pharn/floor/check-bash-reconcile.mjs` relative to the project.
//
// ★ WIRING (L45) extracts `.claude/commands/pharn-verify.md`'s ONE pinned fresh line and executes it with `sh -c`.
// ★ LOOP-FRESH runs the real regress AND verify scripts over one fixture and asks the real `check-loop-fresh.mjs`.
// Every ★ test names the edit that turns it red and RUNS it (L60): a mutant copy of `stage-verify.mjs` is written
// into a fixture, never into this repository.
//
// `runCli` (GRILL G6) is the one runner: on every deliberate exit it asserts that stdout is exactly one JSON document
// `validateStageExit` accepts and whose status matches the exit code; on a crash, that NO document was printed.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  rmSync,
  symlinkSync,
  copyFileSync,
  readdirSync,
  renameSync,
  realpathSync,
} from "node:fs";
import { execFileSync, spawnSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EXIT_CODE, REGISTRY, allReasonCodes, validateStageExit, statusForExitCode, substituteArgv } from "./stage-exit-core.mjs";
import { VERIFY_PATHS, PROGRESS_SCHEMA, PHASES, RESUMABLE_PHASES, validateProgress } from "./stage-verify-core.mjs";
import { validateStamp, logBasename } from "./gate-run-core.mjs";
import { fingerprint } from "./worktree-fingerprint.mjs";
import { DEFAULT_STAMPS } from "./loop-fresh-core.mjs";
import { readWork, WORK_FILE } from "./stage-work.mjs";
import { DEFAULT_BASE as COST_BASE } from "./mark-phase.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..");
const COMMAND = join(REPO, ".claude", "commands", "pharn-verify.md");
const CLI_SRC = join(HERE, "stage-verify.mjs");
const VIRTUAL_CLOCK = join(HERE, "test-fixtures", "virtual-clock", "preload.mjs");
const CHECK_LOOP_FRESH = join(HERE, "check-loop-fresh.mjs");
const FEATURE = "demo";
const FEATURE_DIR = `pharn/features/${FEATURE}`;
const REPORT = `${FEATURE_DIR}/verify-report.json`;
const RENDER = `${FEATURE_DIR}/VERIFY.md`;
const STAMP = DEFAULT_STAMPS.verify;
const sha256 = (b) => createHash("sha256").update(b).digest("hex");

// A NESTED `node --test` (a fixture's own "test" script) must not inherit this suite's coordination channel, or a
// failing assertion inside it reads back as gate exit 0 (stage-regress.test.mjs's CLEAN_ENV, same reason).
const CLEAN_ENV = { ...process.env };
delete CLEAN_ENV.NODE_TEST_CONTEXT;

/** The floor closure the fixture carries: every sibling `.mjs` named in a string literal, transitively (the regress
 *  suite's own regex), from the two stage scripts and the runner's argv-named children, whose names appear only as
 *  `pharn/floor/<name>` paths inside gate-run-core.mjs and so are not reached by the regex. */
const FLOOR_MODULES = (() => {
  const seen = new Set();
  const queue = [
    "stage-verify.mjs",
    "stage-regress.mjs",
    "check-bash-reconcile.mjs",
    "check-build-complete.mjs",
    "check-structural.mjs",
    "check-instruction-files.mjs",
  ];
  while (queue.length) {
    const m = queue.shift();
    if (seen.has(m)) continue;
    seen.add(m);
    for (const [, dep] of readFileSync(join(HERE, m), "utf8").matchAll(/["'](?:\.\/)?([a-z0-9-]+\.mjs)["']/g)) {
      if (!dep.endsWith(".test.mjs") && existsSync(join(HERE, dep))) queue.push(dep);
    }
  }
  return [...seen].sort();
})();

const HOOKS = ["protect-trusted-paths.cjs", "enforce-writes-scope.cjs", "set-writes-scope.cjs"];

function specBody() {
  return "\n## Intent\n\nwhat and why\n\n## Scope\n\nfiller\n\n## Acceptance Criteria\n\nfiller\n\n## Constraints\n\nfiller\n";
}

/** L60 — every mutation asserts its anchor was found, so a renamed line fails the test instead of passing vacuously. */
function mutate(src, from, to, where = "stage-verify.mjs") {
  assert.ok(src.includes(from), `mutation anchor not found in ${where}: ${JSON.stringify(from.slice(0, 80))}`);
  return src.replace(from, to);
}

/** The shared removal rule's one line a catch-all mutant replaces (stage-runtime.mjs's `removeIfPresent`, the one owner
 *  since the GATE 2 fix). Used by both G2 mutants: verify's here, regress's in stage-runtime.test.mjs. */
const RUNTIME_SRC = join(HERE, "stage-runtime.mjs");
const REMOVAL_RULE = '    if (e && e.code === "ENOENT") return;\n    throw e;';

/**
 * A throwaway project: a legacy (un-templated) approved SPEC, a PLAN pinning it, `src/`, its own floor closure and
 * write guards, one commit, then the build's own Step 0 (the plan-scope setter, then the reconcile anchor) and the
 * "build" edit to a declared file. Options:
 *   scripts        package.json scripts, or null for no package.json
 *   files          PLAN `## Files` lines (null: no `## Files` heading at all)
 *   committed      extra files committed with the base {path: content}
 *   floor          floor overrides {module: source} applied BEFORE the commit (a crash fixture)
 *   cliSource      a mutant stage-verify.mjs source, applied before the commit
 *   withPlan/withSpec  false to omit the artifact
 *   anchor         false to skip the setter + anchor (a fixture that refuses before any gate)
 */
function fixture(opts = {}) {
  const {
    scripts = { test: "node --test src/" },
    files = ["- `src/index.js` — the feature", "- `src/index.test.js` — its test"],
    committed = {},
    floor = {},
    cliSource = null,
    withPlan = true,
    withSpec = true,
    anchor = true,
  } = opts;
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "sv-")));
  const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "pipe", encoding: "utf8" });
  git("init", "-q", ".");
  git("config", "user.email", "t@t");
  git("config", "user.name", "t");
  writeFileSync(join(dir, ".gitignore"), "pharn/.run/\n");
  if (scripts !== null) writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "fx", version: "1.0.0", scripts }, null, 2) + "\n");
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(join(dir, "src", "index.js"), "export function add(a, b) { return a + b; }\n");
  writeFileSync(
    join(dir, "src", "index.test.js"),
    "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from './index.js';\ntest('add', () => { assert.equal(add(1, 2), 3); });\n"
  );
  mkdirSync(join(dir, FEATURE_DIR), { recursive: true });
  const body = specBody();
  const hash = sha256(body);
  if (withSpec)
    writeFileSync(join(dir, FEATURE_DIR, "SPEC.md"), `---\nspec_id: ${FEATURE}\nstate: Approved\nspec_content_hash: ${hash}\n---\n${body}`);
  if (withPlan) {
    const section = files === null ? "no files section here.\n" : `## Files\n\n${files.join("\n")}\n`;
    writeFileSync(join(dir, FEATURE_DIR, "PLAN.md"), `---\nspec_id: ${FEATURE}\nspec_content_hash: ${hash}\n---\n\n${section}`);
  }
  for (const [p, content] of Object.entries(committed)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), content);
  }
  mkdirSync(join(dir, "pharn", "floor"), { recursive: true });
  for (const m of FLOOR_MODULES) copyFileSync(join(HERE, m), join(dir, "pharn", "floor", m));
  copyFileSync(join(HERE, "reconcile-ignore.json"), join(dir, "pharn", "floor", "reconcile-ignore.json"));
  for (const [m, src] of Object.entries(floor)) writeFileSync(join(dir, "pharn", "floor", m), src);
  if (cliSource !== null) writeFileSync(join(dir, "pharn", "floor", "stage-verify.mjs"), cliSource);
  mkdirSync(join(dir, ".claude", "hooks"), { recursive: true });
  for (const h of HOOKS) copyFileSync(join(REPO, ".claude", "hooks", h), join(dir, ".claude", "hooks", h));
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  const base = git("rev-parse", "HEAD").trim();
  if (anchor) {
    const node = (args) => spawnSync(process.execPath, args, { cwd: dir, encoding: "utf8", env: CLEAN_ENV });
    const set = node([".claude/hooks/set-writes-scope.cjs", "--from-plan", `${FEATURE_DIR}/PLAN.md`]);
    assert.equal(set.status, 0, `fixture setter: ${set.stdout}${set.stderr}`);
    const anc = node(["pharn/floor/reconcile-baseline.mjs", "--anchor", "--by", "test"]);
    assert.equal(anc.status, 0, `fixture anchor: ${anc.stdout}${anc.stderr}`);
  }
  // The build's own edit to a declared file.
  writeFileSync(join(dir, "src", "index.js"), "export function add(a, b) { return a + b; }\nexport function id(x) { return x; }\n");
  return { dir, base, git };
}

function withFixture(opts, fn) {
  const fx = fixture(opts);
  try {
    return fn(fx);
  } finally {
    rmSync(fx.dir, { recursive: true, force: true });
  }
}

/** THE runner (G6). Runs the FIXTURE's own copy of the script, as an install does. */
function runCli(dir, args, { env = CLEAN_ENV, nodeArgs = [] } = {}) {
  const r = spawnSync(process.execPath, [...nodeArgs, "pharn/floor/stage-verify.mjs", ...args], { cwd: dir, encoding: "utf8", env });
  return checked(r);
}

function checked(r) {
  const status = statusForExitCode(r.status);
  const raw = (r.stdout || "") + (r.stderr || "");
  if (status === null) {
    assert.equal(r.stdout, "", `a crash (exit ${r.status}) must print NO document:\n${raw}`);
    return { code: r.status, doc: null, raw };
  }
  let doc;
  assert.doesNotThrow(() => {
    doc = JSON.parse(r.stdout);
  }, `exit ${r.status}: stdout is not exactly one JSON document:\n${raw}`);
  assert.deepEqual(validateStageExit(doc), { ok: true }, `exit ${r.status}: the object does not validate:\n${raw}`);
  assert.equal(doc.status, status, "the exit code names the status");
  assert.equal(doc.stage, "verify");
  return { code: r.status, doc, raw };
}

const fresh = (extra = []) => ["--feature", FEATURE, "--timeout-ms", "30000", ...extra];
const gateLogs = (dir) => {
  const g = join(dir, VERIFY_PATHS.gates);
  return existsSync(g) ? readdirSync(g).filter((f) => /^\d+-.+\.(out|err)$/.test(f)) : [];
};
const readReport = (dir) => JSON.parse(readFileSync(join(dir, REPORT), "utf8"));

// ── ★ WIRING (L45) — the COMMITTED pharn-verify.md line, executed ───────────────────────────────────
test("★ WIRING — pharn-verify.md's pinned fresh line, executed verbatim, reaches done/PASS with every consumer check holding", (t) => {
  const text = readFileSync(COMMAND, "utf8");
  const pinned = text
    .split(/\r?\n/)
    .filter((l) => /^node pharn\/floor\/stage-verify\.mjs --feature <name> --timeout-ms \d+ --budget-ms \d+\s*$/.test(l));
  assert.equal(pinned.length, 1, `expected exactly one pinned fresh line in pharn-verify.md, found ${pinned.length}`);
  const m = pinned[0].match(/--timeout-ms (\d+) --budget-ms (\d+)/);
  assert.ok(Number(m[1]) < Number(m[2]) && Number(m[2]) < 600000, "N < B < 600000");
  const line = pinned[0].replaceAll("<name>", FEATURE).trim();
  assert.doesNotMatch(line, /<[a-z][^>]*>/, `an unsubstituted placeholder remains in: ${line}`);
  // The pinned window is B − N of REAL time (30 s at 540000/570000), so under machine load the fresh line can stop at
  // `5 continue`. The command's own answer to a 5 is its pinned --resume line, run until a terminal exit — the test
  // runs exactly that, so the WIRING holds at any load and also executes the resume line (load-flake-regress).
  const resumes = text.split(/\r?\n/).filter((l) => /^\s*node pharn\/floor\/stage-verify\.mjs --resume --budget-ms \d+\s*$/.test(l));
  assert.equal(resumes.length, 1, `expected exactly one pinned --resume line in pharn-verify.md, found ${resumes.length}`);
  const resume = resumes[0].trim();

  withFixture({}, ({ dir }) => {
    const start = Date.now();
    let r = checked(spawnSync("sh", ["-c", line], { cwd: dir, encoding: "utf8", env: CLEAN_ENV }));
    for (let i = 0; i < 20 && r.code === 5; i++)
      r = checked(spawnSync("sh", ["-c", resume], { cwd: dir, encoding: "utf8", env: CLEAN_ENV }));
    const wallMs = Date.now() - start;
    t.diagnostic(`★ WIRING wall time: ${wallMs} ms for the pinned line (discovered test gate + reconcile, legacy SPEC)`);
    assert.equal(r.code, 0, r.raw);
    assert.equal(r.doc.status, "done");
    const report = readReport(dir);
    assert.equal(report.verdict, "PASS", JSON.stringify(report));
    assert.equal(r.doc.verdict, report.verdict, "G14: the done object's transient verdict equals the report's");
    assert.equal(r.doc.report, REPORT);
    assert.equal(r.doc.render, RENDER);

    // C — the stamp sits at DEFAULT_STAMPS.verify and validates.
    const stampBytes = readFileSync(join(dir, STAMP));
    const stamp = JSON.parse(stampBytes);
    assert.deepEqual(validateStamp(stamp, { stage: "verify", feature: FEATURE, side: null }), { ok: true });
    // D — the report is bound to that stamp.
    assert.equal(report.gate_run.stamp_sha256, sha256(stampBytes));
    // J — every recorded log hash matches the log on disk.
    for (const run of stamp.runs) {
      const b = logBasename(run.seq, run.id);
      assert.equal(sha256(readFileSync(join(dir, VERIFY_PATHS.gates, `${b}.out`))), run.stdout_sha256, `${run.id} stdout`);
      assert.equal(sha256(readFileSync(join(dir, VERIFY_PATHS.gates, `${b}.err`))), run.stderr_sha256, `${run.id} stderr`);
    }
    // The runner-injected reconcile gate ran LAST, with --require-baseline.
    const last = stamp.runs.at(-1);
    assert.equal(last.id, "reconcile");
    assert.ok(last.argv.includes("--require-baseline"), JSON.stringify(last.argv));
    // E — the report's checker fields ARE a fresh check-verify.mjs --stamp … --ac-gate over the same stamp.
    const cv = spawnSync(process.execPath, ["pharn/floor/check-verify.mjs", "--stamp", STAMP, "--feature", FEATURE, "--ac-gate"], {
      cwd: dir,
      encoding: "utf8",
      env: CLEAN_ENV,
    });
    const live = JSON.parse(cv.stdout);
    assert.deepEqual(
      Object.keys(report),
      [...Object.keys(live), "completeness", "verifiers", "gate_reuse", "head_install", "reconcile_detail"],
      "the checker's keys, in order, then the five blocks (head_install since 6.40.0, reconcile_detail since 6.55.0)"
    );
    for (const k of Object.keys(live)) assert.deepEqual(report[k], live[k], `field ${k} is not the checker's own output`);
    // F — the stamp's final fingerprint is the live tree's, after the render wrote both artifacts.
    const fp = fingerprint(dir, { feature: FEATURE });
    assert.ok(fp.ok);
    assert.equal(stamp.fingerprint.final, fp.digest);
    // A legacy SPEC is not-applicable — said, never omitted.
    assert.equal(report.ac_gate.verdict, "NOT-APPLICABLE");
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /not-applicable \(legacy spec\)/);
    assert.ok(!existsSync(join(dir, VERIFY_PATHS.stageJson)), "the progress record is removed on done");

    // The mutant: the same line with --timeout-ms dropped must NOT reach done.
    const mutant = line.replace(/--timeout-ms \d+ /, "");
    assert.notEqual(mutant, line);
    const mr = checked(spawnSync("sh", ["-c", mutant], { cwd: dir, encoding: "utf8", env: CLEAN_ENV }));
    assert.notEqual(mr.doc && mr.doc.status, "done", `dropping --timeout-ms must not reach done: ${mr.raw}`);
  });
});

// ── ★ WIRING 6.36.0 — a project's gate exclusion, through the COMMITTED line, disclosed in the report and VERIFY.md ──
test("★ WIRING 6.36.0 — the pinned line over a project that EXCLUDES a red gate: done/PASS, gate_run.excluded and the VERIFY.md line; the control without it FAILs", () => {
  const pinned = readFileSync(COMMAND, "utf8")
    .split(/\r?\n/)
    .filter((l) => /^node pharn\/floor\/stage-verify\.mjs --feature <name> --timeout-ms \d+ --budget-ms \d+\s*$/.test(l));
  assert.equal(pinned.length, 1);
  const line = pinned[0].replaceAll("<name>", FEATURE).trim();
  const scripts = { test: "node --test src/", typecheck: 'node -e "process.exit(1)"' };
  // the control: no declaration → the red typecheck gate runs and verify FAILs on it
  withFixture({ scripts }, ({ dir }) => {
    const r = checked(spawnSync("sh", ["-c", line], { cwd: dir, encoding: "utf8", env: CLEAN_ENV }));
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "FAIL");
    assert.deepEqual(report.failing_gates, ["typecheck"]);
    assert.equal(Object.hasOwn(report.gate_run, "excluded"), false);
    assert.doesNotMatch(readFileSync(join(dir, RENDER), "utf8"), /EXCLUDED and NOT RUN/);
  });
  const committed = { "pharn.config.json": JSON.stringify({ gates: { exclude: ["typecheck", "e2e"] } }) + "\n" };
  withFixture({ scripts, committed }, ({ dir }) => {
    const r = checked(spawnSync("sh", ["-c", line], { cwd: dir, encoding: "utf8", env: CLEAN_ENV }));
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "PASS", JSON.stringify(report));
    assert.deepEqual(Object.keys(report.gates).sort(), ["instruction-growth", "reconcile", "test"]);
    assert.deepEqual(report.gate_run.excluded, { declared_in: "pharn.config.json#gates.exclude", ids: ["typecheck"] });
    const stamp = JSON.parse(readFileSync(join(dir, STAMP), "utf8"));
    assert.deepEqual(validateStamp(stamp, { stage: "verify", feature: FEATURE, side: null }), { ok: true });
    assert.deepEqual(stamp.excluded, report.gate_run.excluded, "the report's block is the stamp's");
    const md = readFileSync(join(dir, RENDER), "utf8").split("\n");
    const at = md.findIndex((l) => l.startsWith("**VERIFIED: floor gates PASS**"));
    assert.match(
      md[at + 2],
      /^\*\*1 discovered gate\(s\) EXCLUDED and NOT RUN\*\* by the project's `pharn\.config\.json` `gates\.exclude`: `typecheck`/
    );
  });
});

// ── ★ LOOP-FRESH over the REAL stage outputs ────────────────────────────────────────────────────────
test("★ LOOP-FRESH — stage-regress.mjs then stage-verify.mjs over one fixture read FRESH, A B C D J E H F G each pass", () => {
  withFixture({}, ({ dir, base }) => {
    const reg = spawnSync(
      process.execPath,
      ["pharn/floor/stage-regress.mjs", "--feature", FEATURE, "--timeout-ms", "30000", "--no-install", "--base", base],
      {
        cwd: dir,
        encoding: "utf8",
        env: CLEAN_ENV,
      }
    );
    assert.equal(reg.status, 0, reg.stdout + reg.stderr);
    const ver = runCli(dir, fresh());
    assert.equal(ver.code, 0, ver.raw);

    const loop = () =>
      spawnSync(process.execPath, [CHECK_LOOP_FRESH, "--feature", FEATURE, "--base", base, "--iter", "1", "--repo", dir], {
        encoding: "utf8",
        env: CLEAN_ENV,
      });
    const r = loop();
    const doc = JSON.parse(r.stdout);
    assert.equal(doc.verdict, "FRESH", JSON.stringify(doc));
    assert.equal(r.status, 0);
    for (const id of ["A", "B", "C", "D", "J", "E", "H", "F", "G"])
      assert.equal(doc.checks[id], "pass", `check ${id}: ${JSON.stringify(doc.checks)}`);

    // Control: a tracked edit AFTER verify turns F into a RERUN of verify.
    writeFileSync(join(dir, "src", "index.js"), "export const moved = true;\n");
    const moved = loop();
    const mdoc = JSON.parse(moved.stdout);
    assert.equal(mdoc.verdict, "RERUN", JSON.stringify(mdoc));
    assert.equal(mdoc.stage_to_rerun, "verify");
    assert.equal(mdoc.reason_code, "tree-moved-since-verify");
  });
});

// ── VERDICTS THROUGH THE SCRIPT ─────────────────────────────────────────────────────────────────────
test("verdict FAIL — a red project gate is named; done is still exit 0 (the verdict lives in the report)", () => {
  withFixture({ scripts: { test: "node --test src/", lint: "exit 1" } }, ({ dir }) => {
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "FAIL");
    assert.deepEqual(report.failing_gates, ["lint"]);
    assert.equal(r.doc.verdict, "FAIL");
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /VERIFY FAILS/);
  });
});

// ── 7.22.1 (CORE-298): the project's `gates.timeoutMs` reaches a standalone verify (L41, L84) ─────────────────────
const SLOW_GATE = "const until = Date.now() + 1500; while (Date.now() < until) {}\n";

test("CORE-298 — a declared gates.timeoutMs lets a gate run past the line's --timeout-ms; without it the gate is unmeasured", () => {
  // `--timeout-ms 400` kills the 1.5 s gate; the declared 30 s does not (margins for a loaded machine).
  const line = ["--feature", FEATURE, "--timeout-ms", "400"];
  const committed = (cfg) => ({ "slow.cjs": SLOW_GATE, ...(cfg ? { "pharn.config.json": JSON.stringify(cfg) + "\n" } : {}) });
  withFixture({ scripts: { lint: "node slow.cjs" }, committed: committed({ gates: { timeoutMs: 30000 } }) }, ({ dir }) => {
    const r = runCli(dir, line);
    assert.equal(r.code, 0, r.raw);
    assert.equal(readReport(dir).verdict, "PASS", JSON.stringify(readReport(dir)));
  });
  withFixture({ scripts: { lint: "node slow.cjs" }, committed: committed(null) }, ({ dir }) => {
    const r = runCli(dir, line);
    assert.equal(r.code, 0, r.raw);
    assert.notEqual(readReport(dir).verdict, "PASS", "the control without a declaration kills the gate at 400 ms");
  });
});

test("CORE-298 — a declaration below the line's --timeout-ms is unusable bad-gate-timeout; no gate runs, no report", () => {
  withFixture({ committed: { "pharn.config.json": JSON.stringify({ gates: { timeoutMs: 200 } }) + "\n" } }, ({ dir }) => {
    plantEarlier(dir);
    const r = runCli(dir, ["--feature", FEATURE, "--timeout-ms", "400"]);
    assert.equal(r.code, 2, r.raw);
    assert.equal(r.doc.reason_code, "bad-gate-timeout");
    assert.match(r.doc.detail, /`gates\.timeoutMs` "200" is below the pinned per-gate timeout 400 ms/);
    assert.deepEqual(gateLogs(dir), []);
    earlierGone(dir);
  });
});

// ── 6.55.0 — WHY the reconcile gate failed reaches the report and VERIFY.md (reconcile-reasons-in-reports) ─────────
test("6.55.0 — an out-of-scope write after the anchor: reconcile_detail names the escape and VERIFY.md lists it", () => {
  withFixture({}, ({ dir }) => {
    writeFileSync(join(dir, "src", "stray.js"), "export const stray = 1;\n"); // NOT in the plan's ## Files
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "FAIL");
    assert.ok(report.failing_gates.includes("reconcile"), JSON.stringify(report.failing_gates));
    const d = report.reconcile_detail;
    assert.equal(d.state, "parsed", JSON.stringify(d));
    assert.equal(d.verdict, "ESCAPE");
    assert.equal(d.exit, 1);
    assert.ok(
      d.escapes.some((e) => e.file === "src/stray.js" && typeof e.denied_by === "string"),
      JSON.stringify(d.escapes)
    );
    const md = readFileSync(join(dir, RENDER), "utf8");
    assert.match(md, /^## Reconcile$/m);
    assert.match(md, /"src\/stray\.js" {2}denied_by="writes-scope/);
  });
});

test("6.55.0 — a reconcile gate whose output is not the checker's JSON: one VERIFY.md line naming it, never a row", () => {
  const garbage = 'console.log("not json at all"); process.exit(1);\n';
  withFixture({ floor: { "check-bash-reconcile.mjs": garbage } }, ({ dir }) => {
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.deepEqual(report.reconcile_detail, { state: "not-checker-json", exit: 1 });
    const md = readFileSync(join(dir, RENDER), "utf8");
    assert.match(md, /not check-bash-reconcile\.mjs's JSON document; no row is invented/);
    assert.doesNotMatch(md, /denied_by=/);
  });
});

test("6.55.0 — a reconcile log rewritten after the run (digest mismatch) or removed (missing) is named on a resumed render", () => {
  withFixture({}, ({ dir }) => {
    writeFileSync(join(dir, "src", "stray.js"), "export const stray = 1;\n");
    assert.equal(runCli(dir, fresh()).code, 0);
    assert.equal(readReport(dir).reconcile_detail.state, "parsed");
    const park = () =>
      writeFileSync(
        join(dir, VERIFY_PATHS.stageJson),
        JSON.stringify({
          schema: PROGRESS_SCHEMA,
          feature: FEATURE,
          timeoutMs: 30000,
          budgetMs: null,
          phase: "verdict",
          verifiers: { registered: 0, verifiers: [] },
        })
      );
    const [log] = gateLogs(dir).filter((f) => /-reconcile\.out$/.test(f));
    assert.ok(log, "the reconcile gate left its stdout log");
    // a CLEAN-looking document planted over the recorded bytes is NOT believed: the stamp's digest no longer matches
    writeFileSync(join(dir, VERIFY_PATHS.gates, log), JSON.stringify({ verdict: "CLEAN", escapes: [], merged: [] }));
    park();
    assert.equal(runCli(dir, ["--resume"]).code, 0);
    assert.deepEqual(readReport(dir).reconcile_detail, { state: "log-digest-mismatch", exit: 1 });
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /no longer matches the digest the gate runner recorded/);
    rmSync(join(dir, VERIFY_PATHS.gates, log));
    park();
    assert.equal(runCli(dir, ["--resume"]).code, 0);
    assert.deepEqual(readReport(dir).reconcile_detail, { state: "log-missing", exit: 1 });
    // a symlink planted at the log path is never followed (O_NOFOLLOW): log-unreadable
    writeFileSync(join(dir, "elsewhere.json"), JSON.stringify({ verdict: "CLEAN", escapes: [], merged: [] }));
    symlinkSync(join(dir, "elsewhere.json"), join(dir, VERIFY_PATHS.gates, log));
    park();
    assert.equal(runCli(dir, ["--resume"]).code, 0);
    assert.deepEqual(readReport(dir).reconcile_detail, { state: "log-unreadable", exit: 1 });
  });
});

// ── 6.38.0 — the injected instruction-growth gate, through the real script (the plan's acceptance) ──────────────────
const GROWTH_FILES = [
  "- `src/index.js` — the feature",
  "- `src/index.test.js` — its test",
  "- `CLAUDE.md` — a convention",
  "- `pharn.config.json` — the config",
];
const CLAUDE_BASE = "# Project\n\n- use node --test\n";

test("6.38.0 ACCEPTANCE — a 5 KB section appended to CLAUDE.md fails verify, naming `instruction-growth` alone", () => {
  withFixture({ files: GROWTH_FILES, committed: { "CLAUDE.md": CLAUDE_BASE } }, ({ dir }) => {
    writeFileSync(join(dir, "CLAUDE.md"), `${CLAUDE_BASE}\n## Feature X narrative\n\n${"n".repeat(5 * 1024)}\n`);
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "FAIL");
    assert.deepEqual(report.failing_gates, ["instruction-growth"], "declared in the plan, so reconcile stays green");
    const stamp = JSON.parse(readFileSync(join(dir, STAMP), "utf8"));
    assert.deepEqual(
      stamp.runs.slice(-2).map((x) => x.id),
      ["instruction-growth", "reconcile"],
      "injected immediately before reconcile, which stays last"
    );
  });
});

test("6.38.0 ACCEPTANCE — a one-line convention edit to CLAUDE.md passes verify (the control)", () => {
  withFixture({ files: GROWTH_FILES.slice(0, 3), committed: { "CLAUDE.md": CLAUDE_BASE } }, ({ dir }) => {
    writeFileSync(join(dir, "CLAUDE.md"), `${CLAUDE_BASE}- prefer pnpm over npm\n`);
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    assert.equal(readReport(dir).verdict, "PASS", JSON.stringify(readReport(dir)));
  });
});

test("6.38.0 ACCEPTANCE ★ ANTI-GAMING — the 5 KB feature that also raises the threshold in its own tree still fails verify", () => {
  withFixture({ files: GROWTH_FILES, committed: { "CLAUDE.md": CLAUDE_BASE } }, ({ dir }) => {
    writeFileSync(join(dir, "CLAUDE.md"), `${CLAUDE_BASE}\n## Feature X narrative\n\n${"n".repeat(5 * 1024)}\n`);
    writeFileSync(join(dir, "pharn.config.json"), JSON.stringify({ budget: { instructionGrowthBytes: 1000000 } }) + "\n");
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "FAIL");
    assert.deepEqual(report.failing_gates, ["instruction-growth"]);
  });
});

// ── 7.30.0 — the total cap, judged by the same injected gate (instruction-total-budget, Linear CORE-595) ──────────────
const capConfig = (n) => JSON.stringify({ budget: { instructionTotalBytes: n } }) + "\n";

test("7.30.0 ACCEPTANCE — a one-line edit that leaves the set over the base's cap fails verify, naming `instruction-growth` alone", () => {
  const files = GROWTH_FILES.slice(0, 3);
  withFixture({ files, committed: { "CLAUDE.md": CLAUDE_BASE, "pharn.config.json": capConfig(20) } }, ({ dir }) => {
    writeFileSync(join(dir, "CLAUDE.md"), `${CLAUDE_BASE}- prefer pnpm over npm\n`);
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "FAIL");
    assert.deepEqual(report.failing_gates, ["instruction-growth"]);
  });
});

test("7.30.0 ACCEPTANCE ★ ANTI-GAMING — raising the cap in the change's own tree still fails verify (control: a cap above the total passes)", () => {
  withFixture({ files: GROWTH_FILES, committed: { "CLAUDE.md": CLAUDE_BASE, "pharn.config.json": capConfig(20) } }, ({ dir }) => {
    writeFileSync(join(dir, "CLAUDE.md"), `${CLAUDE_BASE}- prefer pnpm over npm\n`);
    writeFileSync(join(dir, "pharn.config.json"), capConfig(1000000));
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    assert.deepEqual(readReport(dir).failing_gates, ["instruction-growth"]);
  });
  withFixture(
    { files: GROWTH_FILES.slice(0, 3), committed: { "CLAUDE.md": CLAUDE_BASE, "pharn.config.json": capConfig(100000) } },
    ({ dir }) => {
      writeFileSync(join(dir, "CLAUDE.md"), `${CLAUDE_BASE}- prefer pnpm over npm\n`);
      const r = runCli(dir, fresh());
      assert.equal(r.code, 0, r.raw);
      assert.equal(readReport(dir).verdict, "PASS", JSON.stringify(readReport(dir)));
    }
  );
});

test("6.35.0 OBSERVATIONAL — the work record is written at done; a planted `pharn/.run/cost` link refuses it and changes NOTHING else", () => {
  let control;
  withFixture({}, ({ dir }) => {
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const { records } = readWork(join(dir, COST_BASE, FEATURE, WORK_FILE));
    assert.equal(records.length, 1);
    assert.equal(records[0].stage, "pharn-verify");
    assert.equal(records[0].gates.executed, records[0].gates.required, "no delivery run: every gate executed");
    // gate-durations (L84, realistic input): the real run's line is `/2`, with one integer duration per executed gate.
    assert.equal(records[0].schema, "pharn-stage-work/2");
    assert.equal(records[0].gates.durations.length, records[0].gates.executed);
    for (const d of records[0].gates.durations) assert.ok(Number.isSafeInteger(d.duration_ms) && d.duration_ms >= 0, JSON.stringify(d));
    assert.ok(
      records[0].gates.durations.some((d) => d.id === "reconcile"),
      "the ids are the stamp's gate names"
    );
    control = { code: r.code, doc: r.doc, verdict: readReport(dir).verdict, gates: readReport(dir).gates };
  });
  withFixture({}, ({ dir }) => {
    const elsewhere = realpathSync(mkdtempSync(join(tmpdir(), "sv-elsewhere-")));
    try {
      mkdirSync(join(dir, "pharn", ".run"), { recursive: true });
      symlinkSync(elsewhere, join(dir, COST_BASE));
      const r = runCli(dir, fresh());
      assert.equal(r.code, control.code, r.raw);
      assert.deepEqual(r.doc, control.doc, "the exit document is byte-for-byte the control's");
      assert.equal(readReport(dir).verdict, control.verdict);
      assert.deepEqual(readReport(dir).gates, control.gates);
      assert.match(r.raw, /stage-verify: note — the deterministic-work record for the cost ledger was not written/);
      assert.deepEqual(readdirSync(elsewhere), [], "nothing was written through the link");
    } finally {
      rmSync(elsewhere, { recursive: true, force: true });
    }
  });
});

test("verdict INCOMPLETE — a declared concrete path absent is exit-3-as-verdict, with completeness.missing naming it", () => {
  const files = ["- `src/index.js` — the feature", "- `src/index.test.js` — its test", "- `src/never-built.js` — declared, never written"];
  withFixture({ files }, ({ dir }) => {
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "INCOMPLETE", JSON.stringify(report));
    assert.deepEqual(report.completeness.missing, ["src/never-built.js"]);
    assert.equal(report.completeness.complete, false);
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /MISSING[\s\S]*src\/never-built\.js/);
  });
});

test("verdict INCONCLUSIVE — a PLAN whose ## Files holds only globs carries the checker's reason", () => {
  // The build's own setter refuses a glob-only `## Files`, so the PLAN is narrowed to globs AFTER the build anchored
  // (PLAN.md is a pipeline artifact, reconcile-exempt; its spec pin is untouched, so the chain still holds).
  withFixture({}, ({ dir }) => {
    const plan = join(dir, FEATURE_DIR, "PLAN.md");
    writeFileSync(plan, readFileSync(plan, "utf8").replace(/## Files\n\n[\s\S]*$/, "## Files\n\n- `src/**` — everything under src\n"));
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "INCONCLUSIVE", JSON.stringify(report));
    assert.match(report.reason, /build-completeness inconclusive/);
    assert.equal(report.completeness.complete, false);
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /INCONCLUSIVE: the verdict could not be reached/);
  });
});

// ── ★ A LISTING PAST 1 MiB (stage-git-maxbuffer, 6.28.3) ─────────────────────────────────────────────────────────────
// Before 6.28.3 gitSync ran at node's 1 MiB default, so phasePairs' whole-repo listing stopped this script `git-failed`
// with nothing after the colon on any repo listing more (L41: no fixture here was that big). The fixture below is that
// big, the code is the real script, and two controls pin the cause (L40, L60): phasePairs' own call at node's default buffer is
// ENOBUFS over this tree, and a mutant with ONLY gitSync's ceiling removed stops where the review saw it — now naming
// ENOBUFS. The mutant runs from a floor copied OUTSIDE the fixture, so the fixture's committed floor and its reconcile
// anchor stay exactly as the real run needs them.
const CEILING_OPT = ", maxBuffer: GIT_MAX_BUFFER";

/** Paths three 250-byte directory levels deep — 766 bytes each — until their `-z` listing passes 1.25 MiB. Nothing is
 *  written: the fixture's `committed` map writes them before its base commit. */
function bigPaths() {
  const dir = ["big", "a".repeat(250), "b".repeat(250), "c".repeat(250)].join("/");
  const paths = [];
  let bytes = 0;
  for (let i = 0; bytes <= (1 << 20) + (1 << 18); i++) {
    const p = `${dir}/${String(i).padStart(5, "0")}.txt`;
    paths.push(p);
    bytes += Buffer.byteLength(p) + 1;
  }
  return { paths, bytes };
}

test("★ LISTING — a committed tree listing past 1 MiB reaches done/PASS; the mutant without gitSync's ceiling stops git-failed naming ENOBUFS", () => {
  const { paths, bytes } = bigPaths();
  assert.ok(bytes > 1 << 20, `anchor (L60): the tree alone lists ${bytes} bytes, past node's 1 MiB default`);
  withFixture({ committed: Object.fromEntries(paths.map((p) => [p, ""])) }, ({ dir }) => {
    // THE ATTRIBUTION CONTROL (L40): phasePairs' call before 6.28.3 — the same options, no ceiling — over this fixture.
    assert.throws(
      () =>
        execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
          cwd: dir,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        }),
      (e) => e.code === "ENOBUFS",
      "at node's default buffer this listing fails ENOBUFS"
    );
    // THE MUTANT: the floor closure with only gitSync's ceiling removed, outside the fixture.
    const mut = realpathSync(mkdtempSync(join(tmpdir(), "sv-mut-")));
    try {
      for (const m of FLOOR_MODULES) copyFileSync(join(HERE, m), join(mut, m));
      writeFileSync(join(mut, "stage-runtime.mjs"), mutate(readFileSync(RUNTIME_SRC, "utf8"), CEILING_OPT, "", "stage-runtime.mjs"));
      const m = checked(
        spawnSync(process.execPath, [join(mut, "stage-verify.mjs"), ...fresh()], { cwd: dir, encoding: "utf8", env: CLEAN_ENV })
      );
      assert.equal(m.code, 2, m.raw);
      assert.equal(m.doc.reason_code, "git-failed");
      assert.match(m.doc.detail, /^git ls-files -z --cached --others --exclude-standard failed: node error ENOBUFS: /);
      assert.deepEqual(gateLogs(dir), [], "the mutant stops at phasePairs, before any gate");
    } finally {
      rmSync(mut, { recursive: true, force: true });
    }
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    assert.equal(r.doc.status, "done");
    assert.equal(r.doc.verdict, "PASS");
    assert.equal(readReport(dir).verdict, "PASS");
  });
});

// ── EVAL PAIRS (EVAL_PAIR_RULE, through the real runner) ────────────────────────────────────────────
test("eval pairs — a declared capability's pair (tracked or untracked) becomes a structural: gate; nothing else does", () => {
  const pair = (cap, name) => ({ [`caps/${cap}/evals/expected/${name}.json`]: "[]\n", [`caps/${cap}/findings.json`]: "[]\n" });
  const files = [
    "- `src/index.js` — the feature",
    "- `src/index.test.js` — its test",
    "- `caps/a` — declared",
    "- `caps/c/c.md` — declared, no findings.json",
    "- `caps/d/` — declared, untracked pair",
    // No `caps/**` row since 7.22.0: the setter refuses a plan holding a glob at the build's Step 0 (an advisory Bash step, L19). "A glob
    // above the capability directory selects nothing" stays pinned by stage-verify-core.test.mjs's featureEvalPairs test.
  ];
  const committed = {
    ...pair("a", "x"),
    ...pair("b", "y"),
    "caps/c/evals/expected/z.json": "[]\n",
    "caps/c/c.md": "c\n",
    ...pair("e", "v"),
  };
  withFixture({ files, committed }, ({ dir }) => {
    for (const [p, c] of Object.entries(pair("d", "w"))) {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), c);
    }
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const stamp = JSON.parse(readFileSync(join(dir, STAMP), "utf8"));
    const structural = stamp.runs.map((x) => x.id).filter((id) => id.startsWith("structural:"));
    assert.deepEqual(structural, ["structural:caps/a/evals/expected/x.json", "structural:caps/d/evals/expected/w.json"]);
  });
});

// ── REFUSALS ────────────────────────────────────────────────────────────────────────────────────────
function assertRefused(dir, r, code) {
  assert.equal(r.code, 3, r.raw);
  assert.equal(r.doc.reason_code, code);
  assert.equal(r.doc.render, RENDER);
  const md = readFileSync(join(dir, RENDER), "utf8");
  assert.match(md, /feature NOT verified/);
  assert.ok(md.includes(`refused: \`${code}\``));
  assert.equal(existsSync(join(dir, REPORT)), false, "a refusal writes NO verify-report.json (Q3)");
  assert.equal(existsSync(join(dir, VERIFY_PATHS.gates)), false, "raised before the first slow step: no gate record at all");
}

test("refused missing-artifact / chain-red / plan-files-unparseable — VERIFY.md rendered, no report, no gate run", () => {
  withFixture({ withSpec: false, anchor: false }, ({ dir }) => assertRefused(dir, runCli(dir, fresh()), "missing-artifact"));
  withFixture({ anchor: false }, ({ dir }) => {
    const spec = join(dir, FEATURE_DIR, "SPEC.md");
    writeFileSync(spec, readFileSync(spec, "utf8") + "\nextra drifted content\n");
    const r = runCli(dir, fresh());
    assertRefused(dir, r, "chain-red");
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /```text\nRED — /, "the checker's own message is quoted as DATA");
  });
  withFixture({ files: null, anchor: false }, ({ dir }) => assertRefused(dir, runCli(dir, fresh()), "plan-files-unparseable"));
});

// ── 6.40.0: THE HEAD INSTALL CHECK (regress-head-install-drift) — the same function regress runs, before any gate ──
const npmPackages = (version) => ({
  "": { name: "fx" },
  "node_modules/dep": { version, resolved: `file:dep-${version}.tgz`, integrity: `sha512-${version}` },
});
const NPM_COMMITTED = {
  ".gitignore": "pharn/.run/\nnode_modules/\n", // G5: an ignored node_modules, as in every real project
  "package-lock.json": JSON.stringify({ name: "fx", lockfileVersion: 3, requires: true, packages: npmPackages("2.0.0") }),
};
function plantRecord(dir, version) {
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  writeFileSync(
    join(dir, "node_modules", ".package-lock.json"),
    JSON.stringify({ name: "fx", lockfileVersion: 3, requires: true, packages: npmPackages(version) })
  );
}

test("6.40.0 — a drifted install, or none at all, is refused head-install-drift before any gate, with --gates too; the control is done/PASS", () => {
  withFixture({ committed: NPM_COMMITTED }, ({ dir }) => {
    plantRecord(dir, "1.0.0");
    for (const extra of [[], ["--gates", "node --test src/::test"]]) {
      const r = runCli(dir, fresh(extra));
      assertRefused(dir, r, "head-install-drift");
      const md = readFileSync(join(dir, RENDER), "utf8");
      assert.match(md, /Remedy: run `npm ci` in the project root, then re-run\./);
      assert.match(md, /- changed "node_modules\/dep": lockfile "2\.0\.0", installed "1\.0\.0"/);
    }
    rmSync(join(dir, "node_modules"), { recursive: true });
    const none = runCli(dir, fresh());
    assertRefused(dir, none, "head-install-drift");
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /there is no node_modules directory/);
    // the control: npm's record matches the lockfile
    plantRecord(dir, "2.0.0");
    const ok = runCli(dir, fresh());
    assert.equal(ok.code, 0, ok.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "PASS", JSON.stringify(report));
    assert.deepEqual(report.head_install, {
      state: "clean",
      why: null,
      family: "npm",
      lockfile: "package-lock.json",
      counts: { changed: 0, missing: 0, extraneous: 0, missing_unchecked: 0 },
    });
    assert.deepEqual(
      Object.keys(report).slice(-2),
      ["head_install", "reconcile_detail"],
      "the merged blocks, last (6.55.0: reconcile_detail)"
    );
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /^HEAD install: checked — /m);
  });
});

test("6.40.0 — a project with no lockfile is not checked: the gates run as before and the report says so", () => {
  withFixture({}, ({ dir }) => {
    const r = runCli(dir, fresh());
    assert.equal(r.code, 0, r.raw);
    const report = readReport(dir);
    assert.equal(report.verdict, "PASS");
    assert.equal(report.head_install.state, "not-checked");
    assert.equal(report.head_install.why, "no-lockfile");
    assert.match(readFileSync(join(dir, RENDER), "utf8"), /^HEAD install: NOT CHECKED \(`no-lockfile`\)/m);
  });
});

// ── STALE OUTPUT, BRANCH BY BRANCH (GRILL G16) ──────────────────────────────────────────────────────
function plantEarlier(dir) {
  writeFileSync(join(dir, REPORT), '{"verdict":"PASS","stale":true}\n');
  writeFileSync(join(dir, RENDER), "STALE-EARLIER-RENDER\n");
  mkdirSync(join(dir, VERIFY_PATHS.root), { recursive: true });
  writeFileSync(
    join(dir, VERIFY_PATHS.stageJson),
    JSON.stringify({
      schema: PROGRESS_SCHEMA,
      feature: FEATURE,
      timeoutMs: 30000,
      budgetMs: null,
      phase: "verdict",
      verifiers: { registered: 0, verifiers: [] },
    })
  );
}

const earlierGone = (dir) => {
  assert.equal(existsSync(join(dir, REPORT)), false, "the earlier report must be gone");
  assert.ok(
    !existsSync(join(dir, RENDER)) || !readFileSync(join(dir, RENDER), "utf8").includes("STALE-EARLIER-RENDER"),
    "the earlier render must be gone"
  );
  assert.equal(existsSync(join(dir, VERIFY_PATHS.stageJson)), false, "the earlier progress record must be gone");
};

test("G16 — every stop after the slug and containment removed the earlier report, render AND progress record", () => {
  const cases = [
    [
      "chain-red",
      { anchor: false },
      (dir) => writeFileSync(join(dir, FEATURE_DIR, "SPEC.md"), readFileSync(join(dir, FEATURE_DIR, "SPEC.md"), "utf8") + "\ndrift\n"),
      fresh(),
      3,
    ],
    ["missing-artifact", { withPlan: false, anchor: false }, () => {}, fresh(), 3],
    ["no-gates", { scripts: null }, () => {}, fresh(), 4],
    ["a bad --timeout-ms (the N1 difference from regress)", {}, () => {}, ["--feature", FEATURE, "--timeout-ms", "50"], 2],
    ["child-refused", {}, () => {}, fresh(["--gates", "true::reconcile"]), 2],
  ];
  for (const [label, opts, prep, args, code] of cases) {
    withFixture(opts, ({ dir }) => {
      prep(dir);
      plantEarlier(dir);
      const r = runCli(dir, args);
      assert.equal(r.code, code, `${label}: ${r.raw}`);
      earlierGone(dir);
    });
  }
});

test("G16 — a pre-slug usage-error and a path-containment refusal remove NOTHING (the residual G1 answers)", () => {
  withFixture({}, ({ dir }) => {
    plantEarlier(dir);
    const r = runCli(dir, ["--feature", "Not_A_Slug", "--timeout-ms", "30000"]);
    assert.equal(r.code, 2);
    assert.equal(r.doc.reason_code, "usage-error");
    assert.equal(r.doc.feature, null);
    assert.ok(
      existsSync(join(dir, REPORT)) && existsSync(join(dir, RENDER)) && existsSync(join(dir, VERIFY_PATHS.stageJson)),
      "all three survive together"
    );
  });
  withFixture({}, ({ dir }) => {
    writeFileSync(join(dir, REPORT), '{"verdict":"PASS","stale":true}\n');
    writeFileSync(join(dir, RENDER), "STALE-EARLIER-RENDER\n");
    const outside = realpathSync(mkdtempSync(join(tmpdir(), "sv-outside-")));
    try {
      writeFileSync(join(outside, "stage.json"), "{}");
      symlinkSync(outside, join(dir, VERIFY_PATHS.root));
      const r = runCli(dir, fresh());
      assert.equal(r.code, 2);
      assert.equal(r.doc.reason_code, "path-containment");
      assert.ok(
        existsSync(join(dir, REPORT)) && existsSync(join(dir, RENDER)) && existsSync(join(outside, "stage.json")),
        "nothing was removed"
      );
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });
});

test("G16 — a --resume that runs a gate and then meets a runner refusal leaves that gate's log", () => {
  withFixture({}, ({ dir }) => {
    let r = runCli(dir, fresh(["--gates", "true::a,true::b", "--budget-ms", "1"]));
    assert.equal(r.code, 5, r.raw);
    writeFileSync(join(dir, "src", "index.js"), "export const between = 1;\n"); // a tree edit BETWEEN gates
    r = runCli(dir, ["--resume", "--budget-ms", "600000"]);
    assert.equal(r.code, 2, r.raw);
    assert.equal(r.doc.reason_code, "child-refused");
    assert.match(r.doc.detail, /tree-changed-between-gates/);
    assert.ok(
      gateLogs(dir).some((f) => f.startsWith("1-b.")),
      `gate b ran in the resume and its log stays: ${gateLogs(dir)}`
    );
    assert.equal(existsSync(join(dir, REPORT)), false);
  });
});

// ── G2 — a removal that fails is a CRASH, never a verdict ───────────────────────────────────────────
test("★ G2 — an unremovable earlier report crashes (exit 1, no document, no gate log); the catch-all mutant runs gates", () => {
  const plantDir = (dir) => {
    mkdirSync(join(dir, REPORT, "occupied"), { recursive: true });
    writeFileSync(join(dir, REPORT, "occupied", "f"), "x");
  };
  withFixture({}, ({ dir }) => {
    plantDir(dir);
    const r = runCli(dir, fresh());
    assert.equal(r.code, 1, r.raw);
    assert.equal(r.doc, null);
    assert.deepEqual(gateLogs(dir), [], "the crash comes before any gate");
  });
  // The mutant: the shared rule's ENOENT test replaced by a catch-all, in the fixture's own stage-runtime.mjs.
  const catchAll = mutate(readFileSync(RUNTIME_SRC, "utf8"), REMOVAL_RULE, "    return;", "stage-runtime.mjs");
  withFixture({ floor: { "stage-runtime.mjs": catchAll } }, ({ dir }) => {
    plantDir(dir);
    const r = runCli(dir, fresh());
    assert.equal(r.code, 1, "the mutant still dies — at the render's rename, AFTER running every gate");
    assert.ok(gateLogs(dir).length > 0, "the mutant ran gates: the test above is what the catch-all turns red");
  });
});

// ── THE QUESTION ────────────────────────────────────────────────────────────────────────────────────
test("question no-gates — exit 4, resume.argv is the invocation's argv, nothing ran, and the emitted round trip reaches done", () => {
  withFixture({ scripts: null }, ({ dir }) => {
    const args = fresh();
    const q = runCli(dir, args);
    assert.equal(q.code, 4, q.raw);
    assert.equal(q.doc.reason_code, "no-gates");
    assert.deepEqual(q.doc.resume.argv, args, "A2/N3: the original argv, unchanged");
    assert.ok(!q.doc.resume.argv.includes("--gates"));
    assert.equal(existsSync(join(dir, VERIFY_PATHS.gates)), false, "init wrote nothing");
    assert.deepEqual(gateLogs(dir), []);
    const nr = runCli(dir, ["--resume"]);
    assert.equal(nr.code, 2);
    assert.equal(nr.doc.reason_code, "no-progress", "nothing before the drain leaves a record");
    // N5 — the EMITTED object's own resume.argv and option, through the SHIPPED substituteArgv.
    const opt = q.doc.options.find((o) => o.argv !== null);
    const done = runCli(dir, [...q.doc.resume.argv, ...substituteArgv(opt.argv, "true::stub")]);
    assert.equal(done.code, 0, done.raw);
    assert.equal(done.doc.status, "done");
    assert.equal(readReport(dir).gate_run.source, "explicit");
  });
});

// ── CONTAINMENT AND RESUME ──────────────────────────────────────────────────────────────────────────
test("path-containment — a symlinked pharn/.run, a dangling one, a symlinked pharn/.run/pharn-verify and a symlinked feature dir", () => {
  const outsideOf = () => realpathSync(mkdtempSync(join(tmpdir(), "sv-link-")));
  const cases = [
    [
      "a symlinked pharn/.run",
      (dir, out) => {
        rmSync(join(dir, "pharn", ".run"), { recursive: true, force: true });
        mkdirSync(join(dir, "pharn"), { recursive: true });
        symlinkSync(out, join(dir, "pharn", ".run"));
      },
    ],
    [
      "a dangling pharn/.run",
      (dir) => {
        rmSync(join(dir, "pharn", ".run"), { recursive: true, force: true });
        mkdirSync(join(dir, "pharn"), { recursive: true });
        symlinkSync(join(dir, "nowhere"), join(dir, "pharn", ".run"));
      },
    ],
    [
      "a symlinked pharn/.run/pharn-verify",
      (dir, out) => {
        mkdirSync(join(dir, "pharn", ".run"), { recursive: true });
        symlinkSync(out, join(dir, VERIFY_PATHS.root));
      },
    ],
    [
      "a symlinked feature directory",
      (dir, out) => {
        renameSync(join(dir, FEATURE_DIR), join(out, "moved"));
        symlinkSync(join(out, "moved"), join(dir, FEATURE_DIR));
      },
    ],
  ];
  for (const [label, link] of cases) {
    withFixture({ anchor: false }, ({ dir }) => {
      const out = outsideOf();
      try {
        const before = readdirSync(out, { recursive: true }).sort();
        link(dir, out);
        const r = runCli(dir, fresh());
        assert.equal(r.code, 2, `${label}: ${r.raw}`);
        assert.equal(r.doc.reason_code, "path-containment", label);
        assert.deepEqual(
          readdirSync(out, { recursive: true })
            .sort()
            .filter((p) => !p.startsWith("moved")),
          before,
          `${label}: nothing written through the link`
        );
        if (existsSync(join(out, "moved"))) {
          assert.ok(!existsSync(join(out, "moved", "VERIFY.md")) && !existsSync(join(out, "moved", "verify-report.json")), label);
        }
      } finally {
        rmSync(out, { recursive: true, force: true });
      }
    });
  }
});

test("--resume re-walks containment — a feature directory swapped for a link between continue and resume is refused", () => {
  withFixture({}, ({ dir }) => {
    const r = runCli(dir, fresh(["--gates", "true::a,true::b", "--budget-ms", "1"]));
    assert.equal(r.code, 5, r.raw);
    const out = realpathSync(mkdtempSync(join(tmpdir(), "sv-swap-")));
    try {
      renameSync(join(dir, FEATURE_DIR), join(out, "moved"));
      symlinkSync(join(out, "moved"), join(dir, FEATURE_DIR));
      const res = runCli(dir, ["--resume", "--budget-ms", "600000"]);
      assert.equal(res.code, 2, res.raw);
      assert.equal(res.doc.reason_code, "path-containment");
      assert.ok(
        !existsSync(join(out, "moved", "VERIFY.md")) && !existsSync(join(out, "moved", "verify-report.json")),
        "nothing written through the link"
      );
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

test("★ G9 — a feature directory swapped for a link DURING the drain is refused at the render; the no-walk mutant writes through", () => {
  const run = (cliSource) => {
    const out = realpathSync(mkdtempSync(join(tmpdir(), "sv-indrain-")));
    const target = join(out, "demo");
    const committed = { "swap.sh": `#!/bin/sh\nmv ${FEATURE_DIR} '${target}' && ln -s '${target}' ${FEATURE_DIR}\n` };
    try {
      return withFixture({ committed, cliSource }, ({ dir }) => {
        const r = runCli(dir, fresh(["--gates", "sh swap.sh::swap"]));
        return { r, wroteThrough: existsSync(join(target, "verify-report.json")) || existsSync(join(target, "VERIFY.md")) };
      });
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  };
  const real = run(null);
  assert.equal(real.r.code, 2, real.r.raw);
  assert.equal(real.r.doc.reason_code, "path-containment");
  assert.equal(real.wroteThrough, false, "nothing written through the swapped-in link");

  const noWalk = mutate(
    readFileSync(CLI_SRC, "utf8"),
    "function writeIntoFeature(feature, relPath, bytes) {\n  containmentGuard(feature);\n",
    "function writeIntoFeature(feature, relPath, bytes) {\n"
  );
  const mutant = run(noWalk);
  assert.equal(mutant.wroteThrough, true, "the mutant (no pre-write walk) writes through the link — what the walk prevents");
});

test("--resume refusals: no record, a malformed one, every non-resumable phase, and the argv forms", () => {
  withFixture({ anchor: false }, ({ dir }) => {
    let r = runCli(dir, ["--resume"]);
    assert.equal(r.doc.reason_code, "no-progress");
    mkdirSync(join(dir, VERIFY_PATHS.root), { recursive: true });
    writeFileSync(join(dir, VERIFY_PATHS.stageJson), "{not json");
    r = runCli(dir, ["--resume"]);
    assert.equal(r.doc.reason_code, "progress-malformed");
    const rec = (phase) => ({
      schema: PROGRESS_SCHEMA,
      feature: FEATURE,
      timeoutMs: 30000,
      budgetMs: null,
      phase,
      verifiers: { registered: 0, verifiers: [] },
    });
    const outside = PHASES.filter((p) => !RESUMABLE_PHASES.includes(p));
    assert.equal(outside.length, 6, "non-vacuity: every non-resumable phase is tested (G11)");
    for (const phase of outside) {
      writeFileSync(join(dir, VERIFY_PATHS.stageJson), JSON.stringify(rec(phase)));
      r = runCli(dir, ["--resume"]);
      assert.equal(r.doc.reason_code, "progress-malformed", phase);
      assert.equal(r.doc.feature, FEATURE, "a named slug is carried on the refusal");
    }
    for (const argv of [
      ["--resume", "--gates", "x"],
      ["--resume", "--budget-ms"],
      ["--resume", "--budget-ms", "100", "100"],
    ]) {
      r = runCli(dir, argv);
      assert.equal(r.code, 2);
      assert.equal(r.doc.reason_code, "usage-error", JSON.stringify(argv));
    }
  });
});

// ── G11 — the checkpointed set IS the resumable set ─────────────────────────────────────────────────
const CHECKPOINT_RE = /\bcheckpoint\(\s*state\s*,\s*"([a-z-]+)"\s*\)/g;

test("★ G11 — the phase literals passed to the checkpoint writer are exactly RESUMABLE_PHASES", () => {
  const lits = [...readFileSync(CLI_SRC, "utf8").matchAll(CHECKPOINT_RE)].map((m) => m[1]);
  assert.deepEqual([...new Set(lits)].sort(), [...RESUMABLE_PHASES].sort());
});

test("★ G11 discriminates — a third checkpoint literal fails the same comparison", () => {
  const src = `${readFileSync(CLI_SRC, "utf8")}\ncheckpoint(state, "render");\n`;
  const lits = [...src.matchAll(CHECKPOINT_RE)].map((m) => m[1]);
  assert.notDeepEqual([...new Set(lits)].sort(), [...RESUMABLE_PHASES].sort());
});

// ── G8 — a resume parked at verdict reproduces the report over an UNCHANGED tree, and only then ──────
test("G8 — a record parked at verdict after a completed run resumes to a byte-identical report; a moved AC file changes it", () => {
  withFixture({}, ({ dir }) => {
    assert.equal(runCli(dir, fresh()).code, 0);
    const first = readFileSync(join(dir, REPORT));
    const park = () => {
      const rec = {
        schema: PROGRESS_SCHEMA,
        feature: FEATURE,
        timeoutMs: 30000,
        budgetMs: null,
        phase: "verdict",
        verifiers: { registered: 0, verifiers: [] },
      };
      assert.deepEqual(validateProgress(rec), { ok: true });
      writeFileSync(join(dir, VERIFY_PATHS.stageJson), JSON.stringify(rec));
    };
    park();
    let r = runCli(dir, ["--resume"]);
    assert.equal(r.code, 0, r.raw);
    assert.deepEqual(readFileSync(join(dir, REPORT)), first, "the same stamp over an unchanged tree reproduces the report byte for byte");
    // Control (the narrowed bound): the AC gate reads live files — an AC mapping appearing beside a legacy SPEC.
    writeFileSync(join(dir, FEATURE_DIR, "AC-TESTS.md"), "---\nspec_id: demo\n---\n\n## Files\n\n## Mapping\n");
    park();
    r = runCli(dir, ["--resume"]);
    assert.equal(r.code, 0, r.raw);
    assert.notDeepEqual(readFileSync(join(dir, REPORT)), first, "a moved tree may compose a different report — the bound, demonstrated");
    assert.equal(readReport(dir).verdict, "FAIL");
  });
});

// ── ARGV (M7) ───────────────────────────────────────────────────────────────────────────────────────
test("M7 — a bad --timeout-ms, a trailing --budget-ms, an unknown flag and a positional are each usage-error up front", () => {
  withFixture({ anchor: false }, ({ dir }) => {
    for (const args of [
      ["--feature", FEATURE, "--timeout-ms", "50"],
      ["--feature", FEATURE, "--timeout-ms", "1234567890"],
      ["--feature", FEATURE, "--timeout-ms", "30000", "--budget-ms"],
      ["--feature", FEATURE, "--timeout-ms", "30000", "--bogus"],
      ["--feature", FEATURE, "--timeout-ms", "30000", "stray"],
      ["--feature", FEATURE, "--timeout-ms", "30000", "--gates", ""],
    ]) {
      const r = runCli(dir, args);
      assert.equal(r.code, 2, JSON.stringify(args));
      assert.equal(r.doc.reason_code, "usage-error", JSON.stringify(args));
      assert.equal(r.doc.feature, FEATURE);
      assert.equal(existsSync(join(dir, VERIFY_PATHS.gates)), false);
    }
    assert.match(runCli(dir, ["--feature", FEATURE, "--timeout-ms", "30000", "--budget-ms"]).doc.detail, /--budget-ms requires a value/);
  });
});

// ── ★ THE BUDGET ────────────────────────────────────────────────────────────────────────────────────
test("★ budget — --budget-ms 1 advances exactly ONE slow step per invocation and reaches the unbudgeted run's verdict", () => {
  withFixture({}, ({ dir }) => {
    const gates = ["--gates", "true::a,true::b,true::c"];
    const unbudgeted = runCli(dir, fresh(gates));
    assert.equal(unbudgeted.code, 0, unbudgeted.raw);
    const want = readReport(dir);
    assert.deepEqual(Object.keys(want.gates).sort(), ["a", "b", "c", "instruction-growth", "reconcile"], "none of the gates is skipped");

    let r = runCli(dir, fresh([...gates, "--budget-ms", "1"]));
    const ran = [];
    while (r.code === 5) {
      assert.equal(r.doc.phase, "drain");
      ran.push(JSON.parse(readFileSync(join(dir, VERIFY_PATHS.gates, "state.json"), "utf8")).runs.length);
      assert.ok(ran.length < 10, "the budget loop never converges");
      r = runCli(dir, ["--resume", "--budget-ms", "1"]);
    }
    assert.equal(r.code, 0, r.raw);
    assert.deepEqual(ran, [1, 2, 3, 4], "each invocation advanced exactly one slow step; the fifth ran reconcile and finished");
    const got = readReport(dir);
    for (const k of ["verdict", "failing_gates", "gates", "ac_gate"]) assert.deepEqual(got[k], want[k], `${k} diverged`);
  });
});

test("★ budget clock — the opening work counts: a slow first `git ls-files` exhausts a 2 s window; the old-clock mutant does not", () => {
  // THE CLOCK IS INJECTED (load-flake-regress): the stage process runs with the virtual-clock preload, so ONLY the first
  // `git ls-files` (the stage's own pairs listing, before init) costs time — 3 s of it — and nothing else costs any. The
  // old PATH shim slept for real, so the mutant's work AFTER the opening call had to fit a real 2 s window, which machine
  // load broke (the recorded batch flake at ~:1112). The decision under test is still the code's alone.
  const run = (budgetMs, cliSource = null) =>
    withFixture({ cliSource }, ({ dir }) =>
      runCli(dir, fresh(["--gates", "true::a,true::b", "--budget-ms", String(budgetMs)]), {
        nodeArgs: ["--import", `${pathToFileURL(VIRTUAL_CLOCK).href}?git=ls-files&ms=3000&once=1`],
      })
    );
  const stopped = run(32000);
  assert.equal(stopped.code, 5, stopped.raw);
  assert.equal(stopped.doc.phase, "drain");
  const control = run(90000);
  assert.equal(control.code, 0, `a 60 s window runs through: ${control.raw}`);

  const oldClock = mutate(
    readFileSync(CLI_SRC, "utf8"),
    '  const state = { feature, timeoutMs: cfg.timeoutMs, budgetMs: cfg.budgetMs, phase: "drain", verifiers };\n  return runPhases(state, makeBudget(state, invocationStart));',
    '  const state = { feature, timeoutMs: cfg.timeoutMs, budgetMs: cfg.budgetMs, phase: "drain", verifiers };\n  return runPhases(state, makeBudget(state, Date.now()));'
  );
  const mutant = run(32000, oldClock);
  assert.equal(mutant.code, 0, "the old-clock mutant never charges the opening work, so it runs through — the edit this test catches");
});

// ── ★ KILL MID-DRAIN ────────────────────────────────────────────────────────────────────────────────
// CORE-349: the gate `sh slow.sh` runs in its own process group, so the SIGKILL of the stage's group never reaches it,
// and it exits only when it next sees `slow-release`. Where `--resume` returned at once (the mutant), `rmSync` removed
// the fixture inside the gate's poll window and the shell looped forever — one leaked process per `npm test`. Each run of
// the gate now records its pid, and every recorded gate is SIGKILLed before the fixture goes.
const SLOW_PIDS = "pharn/.run/slow-pids";

/** Is `pid` still this fixture's gate? Only while its command reads exactly `sh slow.sh`: a stale pid may be reused. */
function isSlowGate(pid) {
  const r = spawnSync("ps", ["-o", "command=", "-p", String(pid)], { encoding: "utf8" });
  return r.status === 0 && r.stdout.trim() === "sh slow.sh";
}

/** The pids `slow.sh` recorded in `dir`; [] when it recorded none. */
function slowGatePids(dir) {
  const file = join(dir, SLOW_PIDS);
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split(/\s+/).filter(Boolean).map(Number);
}

/** SIGKILL every recorded gate still running (its group and itself), wait up to 5 s, return the pids still alive. */
async function reapSlowGates(dir) {
  const signal = (target) => {
    try {
      process.kill(target, "SIGKILL");
    } catch (e) {
      if (e.code !== "ESRCH") throw e;
    }
  };
  let live = slowGatePids(dir).filter(isSlowGate);
  for (const pid of live) {
    signal(-pid);
    signal(pid);
  }
  const t0 = Date.now();
  while (live.length > 0 && Date.now() - t0 < 5000) {
    await new Promise((res) => setTimeout(res, 50));
    live = live.filter(isSlowGate);
  }
  return live;
}

async function killMidDrain(cliSource) {
  const committed = {
    "slow.sh": `#!/bin/sh\necho $$ >> ${SLOW_PIDS}\n: > pharn/.run/slow-started\nwhile [ ! -f pharn/.run/slow-release ]; do sleep 0.1; done\nexit 0\n`,
  };
  const fx = fixture({ committed, cliSource });
  try {
    const child = spawn(process.execPath, ["pharn/floor/stage-verify.mjs", ...fresh(["--gates", "sh slow.sh::slow,true::b"])], {
      cwd: fx.dir,
      env: CLEAN_ENV,
      stdio: "ignore",
      detached: true,
    });
    const t0 = Date.now();
    while (!existsSync(join(fx.dir, "pharn/.run/slow-started")) && Date.now() - t0 < 60000) await new Promise((res) => setTimeout(res, 50));
    assert.ok(existsSync(join(fx.dir, "pharn/.run/slow-started")), "the slow gate never started within 60 s");
    process.kill(-child.pid, "SIGKILL"); // the stage's whole process group, as a harness kill would
    await new Promise((res) => (child.exitCode !== null || child.signalCode !== null ? res() : child.once("exit", res)));
    const phase = existsSync(join(fx.dir, VERIFY_PATHS.stageJson))
      ? JSON.parse(readFileSync(join(fx.dir, VERIFY_PATHS.stageJson), "utf8")).phase
      : null;
    const recorded = slowGatePids(fx.dir).length;
    const orphans = await reapSlowGates(fx.dir); // before the release: the orphaned gate is still looping here
    writeFileSync(join(fx.dir, "pharn/.run/slow-release"), ""); // lets the resume's re-run of the gate exit
    let r;
    for (let i = 0; i < 40; i++) {
      r = runCli(fx.dir, ["--resume", "--budget-ms", "600000"]);
      const busy = r.code === 2 && r.doc && r.doc.reason_code === "child-refused" && /parallel calls are refused/.test(r.doc.detail);
      if (!busy) break;
      await new Promise((res) => setTimeout(res, 250));
    }
    return { phase, r, recorded, orphans };
  } finally {
    await reapSlowGates(fx.dir); // the resume's re-run, and any gate a failed assertion above left running
    rmSync(fx.dir, { recursive: true, force: true });
  }
}

test("★ Kill — a SIGKILL while a gate runs leaves the record at drain, and --resume reaches done; dropping the drain checkpoint loses it", async () => {
  const real = await killMidDrain(null);
  assert.equal(real.phase, "drain", "the drain-top checkpoint was persisted before the gate ran");
  assert.equal(real.r.code, 0, real.r.raw);
  assert.equal(real.r.doc.status, "done");
  assert.ok(real.recorded >= 1, "slow.sh recorded no pid, so the orphan check below would be vacuous");
  assert.deepEqual(real.orphans, [], "a killed run's gate outlived the reap: it would loop forever once the fixture goes");

  const noCheckpoint = mutate(readFileSync(CLI_SRC, "utf8"), '    checkpoint(state, "drain");\n', "");
  const mutant = await killMidDrain(noCheckpoint);
  assert.equal(mutant.phase, null, "the mutant persisted nothing before the kill");
  assert.equal(mutant.r.code, 2);
  assert.equal(mutant.r.doc.reason_code, "no-progress", "…so its resume has nothing to resume — the edit this test catches");
  assert.ok(mutant.recorded >= 1, "slow.sh recorded no pid in the mutant run");
  assert.deepEqual(mutant.orphans, [], "the mutant run's gate outlived the reap");
});

// ── VERIFIERS (counted, never run) ──────────────────────────────────────────────────────────────────
test("verifiers — one registered verifier is counted with the deferral note; the verdict equals the zero-verifier control", () => {
  const verdictOf = (committed) =>
    withFixture({ committed }, ({ dir }) => {
      const r = runCli(dir, fresh());
      assert.equal(r.code, 0, r.raw);
      return { report: readReport(dir), md: readFileSync(join(dir, RENDER), "utf8") };
    });
  const none = verdictOf({});
  const one = verdictOf({ "caps/v/verifier.md": "---\nrole: verifier\n---\n\nA verifier.\n" });
  assert.equal(none.report.verifiers.registered, 0);
  assert.equal(one.report.verifiers.registered, 1);
  assert.match(one.report.verifiers.note, /deferred/);
  assert.match(one.md, /1 verifier\(s\) registered — the live verifier runner is deferred/);
  assert.equal(one.report.verdict, none.report.verdict, "a registered verifier never flips the verdict");
});

// ── CRASH PATHS — a crash is never read as a verdict ────────────────────────────────────────────────
test("crash — a throwing check-build-complete.mjs is child-crashed before any gate, never an INCOMPLETE report", () => {
  withFixture({ floor: { "check-build-complete.mjs": 'throw new Error("boom");\n' } }, ({ dir }) => {
    const r = runCli(dir, fresh());
    assert.equal(r.code, 2, r.raw);
    assert.equal(r.doc.reason_code, "child-crashed");
    assert.match(r.doc.detail, /check-build-complete\.mjs/);
    assert.equal(existsSync(join(dir, REPORT)), false, "no INCOMPLETE report");
    assert.deepEqual(gateLogs(dir), [], "no gate ran");
  });
});

test("crash — a check-verify.mjs that throws after printing nothing is child-crashed, never FAIL (exit 1 is FAIL's code)", () => {
  withFixture({ floor: { "check-verify.mjs": 'throw new Error("boom");\n' } }, ({ dir }) => {
    const r = runCli(dir, fresh());
    assert.equal(r.code, 2, r.raw);
    assert.equal(r.doc.reason_code, "child-crashed");
    assert.equal(existsSync(join(dir, REPORT)), false);
  });
  withFixture({}, ({ dir }) => assert.equal(runCli(dir, fresh()).code, 0, "the control reaches done"));
});

// ── ★ CLOSURE over the emitted reason codes ─────────────────────────────────────────────────────────
const REASON_CODE_CALL_RE = /\b(?:emitUnusable|emitQuestion|writeRefusedAndEmit)\(\s*[^,]+,\s*"([a-z][a-z-]*)"/g;

test("★ CLOSURE — every reason_code literal stage-verify.mjs emits is a registered verify code, and every code has an emitter", () => {
  const lits = [...readFileSync(CLI_SRC, "utf8").matchAll(REASON_CODE_CALL_RE)].map((m) => m[1]);
  assert.ok(lits.length > 0, "the scan must find something");
  const registered = new Set(allReasonCodes("verify"));
  for (const l of lits) assert.ok(registered.has(l), `stage-verify.mjs emits '${l}', not in the verify registry`);
  assert.deepEqual([...new Set(lits)].sort(), [...registered].sort());
  assert.equal(REGISTRY.verify.refused.length, 4); // head-install-drift since 6.40.0
  assert.equal(Object.keys(REGISTRY.verify.question).length, 1);
  assert.equal(REGISTRY.verify.unusable.length, 9); // bad-gate-timeout since 7.22.1 (CORE-298)
  assert.deepEqual(Object.keys(EXIT_CODE).sort(), ["continue", "done", "question", "refused", "unusable"]);
});

test("★ CLOSURE discriminates — an injected variant spelling fails the scan", () => {
  const lits = [...'emitUnusable(cfg.feature, "child-crashd", "x");'.matchAll(REASON_CODE_CALL_RE)].map((m) => m[1]);
  assert.deepEqual(lits, ["child-crashd"]);
  assert.equal(new Set(allReasonCodes("verify")).has("child-crashd"), false);
});

// ── HEAD→VERIFY GATE REUSE (6.34.0, verify-head-gate-reuse) — through the REAL stage scripts ─────────────────────────
// Every gate script appends its id and the stage it ran under (read from PHARN_TEST_RESULTS, whose value is that gate's
// own path under the stage's `<out>`) to a counter OUTSIDE the fixture, so "not spawned" is MEASURED (requirement 17).
const REGRESS_COMMAND = join(REPO, ".claude", "commands", "pharn-regress.md");
const COUNTED = (gate, tail = "") =>
  `node -e "const p=process.env.PHARN_TEST_RESULTS||'';require('fs').appendFileSync(process.env.SV_COUNTER, '${gate} '+(/pharn-verify/.test(p)?'verify':/base-gates/.test(p)?'base':'head')+'\\n')${tail}"`;
const REUSE_FIXTURE_SCRIPTS = Object.freeze({
  test: `${COUNTED("test")} && node --test src/`,
  lint: COUNTED("lint"),
  typecheck: COUNTED("typecheck"),
  build: COUNTED("build"),
});

function withReuseFixture(opts, fn) {
  return withFixture({ scripts: REUSE_FIXTURE_SCRIPTS, ...opts }, (fx) => {
    const counter = `${fx.dir}.counter`;
    writeFileSync(counter, "");
    const env = { ...CLEAN_ENV, SV_COUNTER: counter };
    try {
      return fn({ ...fx, counter, env });
    } finally {
      rmSync(counter, { force: true });
    }
  });
}

/** /pharn-loop Step 1a's marker — the delivery run the reuse is bound to. */
function openDeliveryRun(dir, body = '{"schema":"pharn-loop-active/1"}\n') {
  mkdirSync(join(dir, "pharn", ".run", "pharn-loop", FEATURE), { recursive: true });
  writeFileSync(join(dir, "pharn", ".run", "pharn-loop", FEATURE, "active.json"), body);
}

function runRegress(fx, extra = []) {
  const r = spawnSync(
    process.execPath,
    ["pharn/floor/stage-regress.mjs", "--feature", FEATURE, "--timeout-ms", "30000", "--no-install", "--base", fx.base, ...extra],
    { cwd: fx.dir, encoding: "utf8", env: fx.env }
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return r;
}

/** Counter lines of one stage since `from`. */
function spawned(fx, stage, from = 0) {
  return readFileSync(fx.counter, "utf8")
    .split("\n")
    .filter(Boolean)
    .slice(from)
    .filter((l) => l.endsWith(` ${stage}`))
    .map((l) => l.split(" ")[0]);
}
const counterLen = (fx) => readFileSync(fx.counter, "utf8").split("\n").filter(Boolean).length;

function loopFresh(fx) {
  const r = spawnSync(process.execPath, [CHECK_LOOP_FRESH, "--feature", FEATURE, "--base", fx.base, "--iter", "1", "--repo", fx.dir], {
    encoding: "utf8",
    env: CLEAN_ENV,
  });
  return JSON.parse(r.stdout);
}

/** One delivery: regress then verify; returns what VERIFY spawned, its report, stamp and the freshness reading. */
function deliver(fx, { run = true, editBetween = null, verifyExtra = [] } = {}) {
  if (run) openDeliveryRun(fx.dir);
  runRegress(fx);
  if (editBetween) editBetween(fx);
  const from = counterLen(fx);
  const v = runCli(fx.dir, fresh(verifyExtra), { env: fx.env });
  assert.equal(v.code, 0, v.raw);
  return {
    verifySpawned: spawned(fx, "verify", from),
    report: readReport(fx.dir),
    stamp: JSON.parse(readFileSync(join(fx.dir, STAMP), "utf8")),
    fresh: loopFresh(fx),
    render: readFileSync(join(fx.dir, RENDER), "utf8"),
    // 6.35.0: the cost ledger's deterministic-work records this delivery left (regress's, then verify's).
    work: readWork(join(fx.dir, COST_BASE, FEATURE, WORK_FILE)),
  };
}

test("★ REUSE A — inside one delivery run, VERIFY records typecheck and build from REGRESS/HEAD and spawns neither", () => {
  withReuseFixture({}, (fx) => {
    const d = deliver(fx);
    assert.deepEqual(d.verifySpawned.sort(), ["lint", "test"], "only the never-reused gates were spawned by verify");
    assert.deepEqual(
      d.report.gate_reuse.reused.map((r) => r.id),
      ["typecheck", "build"]
    );
    for (const r of d.report.gate_reuse.reused) assert.deepEqual([r.stage, r.side], ["regress", "head"]);
    assert.deepEqual(validateStamp(d.stamp, { stage: "verify", feature: FEATURE, side: null }), { ok: true });
    for (const id of ["typecheck", "build"]) {
      const r = d.stamp.runs.find((x) => x.id === id);
      assert.equal(r.ran, false, "truthful: verify did not execute it");
      assert.equal(r.reason, "reused");
    }
    assert.equal(d.report.verdict, "PASS");
    assert.match(d.render, /REUSED, NOT RE-EXECUTED by this verify run/);
    assert.equal(d.fresh.verdict, "FRESH", JSON.stringify(d.fresh));
  });
});

test("★ REUSE — FRESH-vs-REUSE EQUIVALENCE (mandatory): same coverage, exits, verdict, completeness, AC and freshness", () => {
  const runOne = (withRun) => withReuseFixture({}, (fx) => deliver(fx, { run: withRun }));
  const freshPath = runOne(false); // no delivery run: nothing is offered, every gate is executed by verify
  const reusePath = runOne(true);
  assert.deepEqual(freshPath.report.gate_reuse.reused, [], "the control really executed everything");
  assert.deepEqual(freshPath.verifySpawned.sort(), ["build", "lint", "test", "typecheck"]);
  assert.ok(reusePath.report.gate_reuse.reused.length > 0, "the reuse path really reused something (L34: never vacuous)");
  assert.ok(reusePath.verifySpawned.length < freshPath.verifySpawned.length);
  // Coverage: the same required set and the same run ids, in the same order.
  assert.deepEqual(reusePath.stamp.required, freshPath.stamp.required);
  assert.deepEqual(
    reusePath.stamp.runs.map((r) => r.id),
    freshPath.stamp.runs.map((r) => r.id)
  );
  // Results and the verdict.
  for (const k of ["gates", "verdict", "failing_gates", "completeness", "ac_gate", "verifiers"]) {
    assert.deepEqual(reusePath.report[k], freshPath.report[k], `report.${k}`);
  }
  // Freshness: both read FRESH with the same per-check outcome.
  assert.equal(freshPath.fresh.verdict, "FRESH");
  assert.equal(reusePath.fresh.verdict, "FRESH");
  assert.deepEqual(reusePath.fresh.checks, freshPath.fresh.checks);
  // Provenance MAY differ, and only there: the reused entries say so.
  assert.ok(reusePath.stamp.runs.some((r) => r.reason === "reused"));
  assert.ok(freshPath.stamp.runs.every((r) => r.ran === true));
  // 6.35.0 — the work record tells the two apart, and its counts are the stamp's: FRESH executed every required gate,
  // REUSE executed the rest and reused the two verify did not spawn. Nothing dropped, one record per stage.
  for (const p of [freshPath, reusePath]) {
    assert.deepEqual(p.work.dropped, []);
    assert.deepEqual(
      p.work.records.map((w) => w.stage),
      ["pharn-regress", "pharn-verify"]
    );
  }
  const { durations: fd, ...fv } = freshPath.work.records[1].gates;
  const { durations: rd, ...rv } = reusePath.work.records[1].gates;
  assert.deepEqual(fv, { required: freshPath.stamp.runs.length, executed: freshPath.stamp.runs.length, reused: 0, no_files: 0 });
  assert.deepEqual(rv, { required: reusePath.stamp.runs.length, executed: reusePath.stamp.runs.length - 2, reused: 2, no_files: 0 });
  // gate-durations: one duration per process each path SPAWNED — the two reused gates have none on the REUSE path.
  assert.equal(fd.length, fv.executed);
  assert.equal(rd.length, rv.executed);
  const spawnedIds = (stamp) => stamp.runs.filter((r) => r.ran === true).map((r) => r.id);
  assert.deepEqual(
    rd.map((d) => d.id),
    spawnedIds(reusePath.stamp)
  );
  assert.equal(fv.executed - rv.executed, freshPath.verifySpawned.length - reusePath.verifySpawned.length, "avoided = not spawned");
});

test("REUSE of a completed RED — the same FAIL verdict as a fresh run, and the red gate is not re-spawned", () => {
  const scripts = { ...REUSE_FIXTURE_SCRIPTS, typecheck: COUNTED("typecheck", ";process.exit(1)") };
  const freshPath = withReuseFixture({ scripts }, (fx) => deliver(fx, { run: false }));
  const reusePath = withReuseFixture({ scripts }, (fx) => deliver(fx, { run: true }));
  assert.equal(freshPath.report.verdict, "FAIL");
  assert.deepEqual(reusePath.report.verdict, "FAIL");
  assert.deepEqual(reusePath.report.failing_gates, freshPath.report.failing_gates);
  assert.deepEqual(reusePath.report.failing_gates, ["typecheck"]);
  assert.ok(!reusePath.verifySpawned.includes("typecheck"));
});

test("REUSE D/E — a gate REGRESS skipped (style) and a VERIFY-only gate (e2e) are executed by verify", () => {
  const scripts = { ...REUSE_FIXTURE_SCRIPTS, "test:e2e": COUNTED("test:e2e") };
  withReuseFixture({ scripts }, (fx) => {
    const d = deliver(fx);
    // regress/head skipped lint (no style config touched) and never discovers test:e2e.
    assert.ok(!spawned(fx, "head").includes("lint"));
    assert.ok(!spawned(fx, "head").includes("test:e2e"));
    assert.ok(d.verifySpawned.includes("lint"), "D: the skipped style gate runs at verify");
    assert.ok(d.verifySpawned.includes("test:e2e"), "E: the verify-only gate runs");
    assert.deepEqual(
      d.report.gate_reuse.reused.map((r) => r.id),
      ["typecheck", "build"]
    );
    assert.equal(d.report.verdict, "PASS");
  });
});

test("REUSE F — the tree changed between regress and verify: nothing is reused, every gate runs", () => {
  withReuseFixture({}, (fx) => {
    const d = deliver(fx, {
      editBetween: () => writeFileSync(join(fx.dir, "src", "index.js"), "export function add(a, b) { return b + a; }\n"),
    });
    assert.deepEqual(d.report.gate_reuse.reused, []);
    assert.deepEqual(d.verifySpawned.sort(), ["build", "lint", "test", "typecheck"]);
    assert.equal(d.report.verdict, "PASS");
  });
});

test("REUSE H — no marker, a planted stamp (quick mode: no regress in the run), a rewritten stamp, a removed offer: all run, all done", () => {
  // (1) A regress run OUTSIDE any delivery run publishes no offer; a run opened afterwards (as `--quick` does, where no
  //     regress runs at all) finds a stamp under pharn/.run/ that nothing offered — the grill's B2 plant. Nothing is reused.
  withReuseFixture({}, (fx) => {
    runRegress(fx);
    openDeliveryRun(fx.dir);
    const from = counterLen(fx);
    const v = runCli(fx.dir, fresh(), { env: fx.env });
    assert.equal(v.code, 0, v.raw);
    assert.deepEqual(readReport(fx.dir).gate_reuse.reused, []);
    assert.deepEqual(spawned(fx, "verify", from).sort(), ["build", "lint", "test", "typecheck"]);
  });
  // (2) The stamp rewritten after the offer bound it (a write-tool edit of `pharn/.run/`): source-unbound, nothing reused.
  withReuseFixture({}, (fx) => {
    const d = deliver(fx, {
      editBetween: () => {
        const p = join(fx.dir, "pharn/.run/pharn-regress/head/stamp.json");
        const s = JSON.parse(readFileSync(p, "utf8"));
        writeFileSync(p, JSON.stringify(s)); // same content, other bytes
      },
    });
    assert.deepEqual(d.report.gate_reuse.reused, []);
    assert.equal(d.report.verdict, "PASS");
  });
  // (3) The offer removed: nothing is offered.
  withReuseFixture({}, (fx) => {
    const d = deliver(fx, {
      editBetween: () => {
        const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], { cwd: fx.dir, encoding: "utf8" }).trim();
        rmSync(join(gitDir, "pharn-regress-head-offer.json"));
      },
    });
    assert.deepEqual(d.report.gate_reuse.reused, []);
    assert.equal(d.report.verdict, "PASS");
  });
  // (4) A NEW run (the marker rewritten) never inherits the previous run's offer.
  withReuseFixture({}, (fx) => {
    const d = deliver(fx, { editBetween: () => openDeliveryRun(fx.dir, '{"schema":"pharn-loop-active/1","n":2}\n') });
    assert.deepEqual(d.report.gate_reuse.reused, []);
  });
});

test("REUSE resume — a budgeted verify that pauses and resumes records each reused entry exactly once", () => {
  withReuseFixture({}, (fx) => {
    openDeliveryRun(fx.dir);
    runRegress(fx);
    let r = runCli(fx.dir, fresh(["--budget-ms", "0"]), { env: fx.env });
    let rounds = 0;
    while (r.code === EXIT_CODE.continue && rounds < 20) {
      r = runCli(fx.dir, ["--resume", "--budget-ms", "0"], { env: fx.env });
      rounds++;
    }
    assert.equal(r.code, 0, r.raw);
    assert.ok(rounds >= 2, `the run really paused (${rounds} resumes)`);
    const stamp = JSON.parse(readFileSync(join(fx.dir, STAMP), "utf8"));
    const ids = stamp.runs.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, "no double-counted entry");
    assert.deepEqual(
      stamp.runs.filter((x) => x.reason === "reused").map((x) => x.id),
      ["typecheck", "build"]
    );
    assert.deepEqual(validateStamp(stamp, { stage: "verify", feature: FEATURE, side: null }), { ok: true });
    assert.equal(readReport(fx.dir).verdict, "PASS");
  });
});

test("★ WIRING (reuse, L45) — the COMMITTED pharn-regress.md and pharn-verify.md lines, run in one delivery run, reuse", () => {
  const pinnedLine = (file, re) => {
    const lines = readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((l) => re.test(l));
    assert.equal(lines.length, 1, `exactly one pinned fresh line in ${file}`);
    return lines[0].replaceAll("<name>", FEATURE).trim();
  };
  const regressLine = pinnedLine(
    REGRESS_COMMAND,
    /^node pharn\/floor\/stage-regress\.mjs --feature <name> --timeout-ms \d+ --budget-ms \d+\s*$/
  );
  const verifyLine = pinnedLine(COMMAND, /^node pharn\/floor\/stage-verify\.mjs --feature <name> --timeout-ms \d+ --budget-ms \d+\s*$/);
  // Each command answers a `5 continue` with its pinned --resume line; the pinned window is 30 s of REAL time, so under
  // machine load one fresh call can stop at 5 (measured: this test failed 3 of 3 under the load-flake-regress stress).
  const regressResume = pinnedLine(REGRESS_COMMAND, /^\s*node pharn\/floor\/stage-regress\.mjs --resume --budget-ms \d+\s*$/);
  const verifyResume = pinnedLine(COMMAND, /^\s*node pharn\/floor\/stage-verify\.mjs --resume --budget-ms \d+\s*$/);
  const drained = (line, resume, opts) => {
    let r = spawnSync("sh", ["-c", line], opts);
    for (let i = 0; i < 20 && r.status === 5; i++) r = spawnSync("sh", ["-c", resume], opts);
    return r;
  };
  withReuseFixture({}, (fx) => {
    openDeliveryRun(fx.dir);
    // The fixture has no lockfile and no origin; the committed line resolves its own base (a dirty tree -> HEAD) and
    // its install question is answered with --no-install exactly as the command's question round-trip would.
    const opts = { cwd: fx.dir, encoding: "utf8", env: fx.env };
    const reg = drained(`${regressLine} --no-install`, regressResume, opts);
    assert.equal(reg.status, 0, reg.stdout + reg.stderr);
    const from = counterLen(fx);
    const ver = checked(drained(verifyLine, verifyResume, opts));
    assert.equal(ver.code, 0, ver.raw);
    assert.deepEqual(
      readReport(fx.dir).gate_reuse.reused.map((r) => r.id),
      ["typecheck", "build"]
    );
    assert.ok(!spawned(fx, "verify", from).includes("typecheck"), "the committed lines reach the reuse path");
  });
});

test("the virtual-clock preload refuses a configuration it cannot honour, so a budget test never runs on the real clock", () => {
  for (const query of ["", "?git=ls-files", "?git=ls-files&ms=0", "?ms=3000"]) {
    const r = spawnSync(process.execPath, ["--import", `${pathToFileURL(VIRTUAL_CLOCK).href}${query}`, "-e", ""], {
      encoding: "utf8",
      env: CLEAN_ENV,
    });
    assert.notEqual(r.status, 0, `query ${JSON.stringify(query)} must not load`);
    assert.match(r.stderr, /virtual-clock preload: needs \?git=/, query);
  }
});

// ── 7.18.0 (head-test-single-run, CORE-89) — ONE execution of `test` serves regress and verify ─────────────────────────
// The project declares testResults.test (pharn-json); its `test` script counts its spawn and writes a results record to
// PHARN_TEST_RESULTS: the outside test `src/index.test.js` passes, and a test in a file INSIDE the feature passes or (with
// SV_RED=1) fails, exiting 1. Through the REAL stage scripts, nothing passed by hand (L41): stage-regress decides the
// whole-suite run from the config itself.
const RESULTS_WRITER =
  "const fs=require('fs');const red=process.env.SV_RED==='1';fs.writeFileSync(process.env.PHARN_TEST_RESULTS," +
  "JSON.stringify({schema:'pharn-test-results/1',suite_errors:0,tests:[{file:'src/index.test.js',path:['add'],status:'passed'}," +
  "{file:'src/new.test.js',path:['AC-1: new behaviour'],status:red?'failed':'passed'}]}));process.exit(red?1:0);\n";
const WHOLE_SUITE_OPTS = (extra = {}) => ({
  scripts: { ...REUSE_FIXTURE_SCRIPTS, test: `${COUNTED("test")} && node results.cjs` },
  committed: { "results.cjs": RESULTS_WRITER, "pharn.config.json": JSON.stringify({ testResults: { test: "pharn-json" } }) + "\n" },
  ...extra,
});
const regressHeadStamp = (fx) => JSON.parse(readFileSync(join(fx.dir, DEFAULT_STAMPS.regressHead), "utf8"));

test("★ CORE-89 (AC 2) — with testResults.test declared, `test` runs ONCE at HEAD across regress and verify; verify says reused", () => {
  withReuseFixture(WHOLE_SUITE_OPTS(), (fx) => {
    const d = deliver(fx);
    assert.deepEqual(
      spawned(fx, "head").filter((g) => g === "test"),
      ["test"],
      "one HEAD execution of test"
    );
    assert.ok(!d.verifySpawned.includes("test"), `verify did not execute test: ${d.verifySpawned}`);
    // The HEAD run was the whole suite, its comparison set recorded beside it.
    const head = regressHeadStamp(fx).runs.find((r) => r.id === "test");
    assert.deepEqual(head.files, []);
    assert.deepEqual(head.compare_files, ["src/index.test.js"]);
    assert.equal(typeof head.results_sha256, "string");
    // Verify recorded it as reused, with the source's digest, and the copied file is the one the stamp binds.
    assert.ok(
      d.report.gate_reuse.reused.some((r) => r.id === "test"),
      JSON.stringify(d.report.gate_reuse)
    );
    const vt = d.stamp.runs.find((r) => r.id === "test");
    assert.equal(vt.reason, "reused");
    assert.equal(vt.ran, false);
    assert.equal(vt.results_sha256, head.results_sha256);
    assert.deepEqual(validateStamp(d.stamp, { stage: "verify", feature: FEATURE, side: null }), { ok: true });
    assert.equal(d.report.verdict, "PASS");
    assert.match(d.render, /REUSED, NOT RE-EXECUTED by this verify run/);
    assert.match(d.render, /`test` was NOT re-executed: this verify has no independent second sample of the suite/);
    // AC 6 — check-loop-fresh re-derives both verdicts over this delivery (E) and binds the copied results file (J).
    assert.equal(d.fresh.verdict, "FRESH", JSON.stringify(d.fresh));
  });
});

test("★ CORE-89 (AC 3) — FRESH-vs-REUSE: the verdict, gates and AC gate are equal, green and with a RED test inside the feature", () => {
  for (const red of [false, true]) {
    const run = (withRun) =>
      withReuseFixture(WHOLE_SUITE_OPTS(), (fx) => deliver({ ...fx, env: { ...fx.env, SV_RED: red ? "1" : "0" } }, { run: withRun }));
    const freshPath = run(false); // no delivery run: nothing offered, verify executes test itself
    const reusePath = run(true);
    assert.ok(freshPath.verifySpawned.includes("test"), "the control really executed test at verify");
    assert.ok(!reusePath.verifySpawned.includes("test"), "the reuse path did not");
    for (const k of ["gates", "verdict", "failing_gates", "completeness", "ac_gate"]) {
      assert.deepEqual(reusePath.report[k], freshPath.report[k], `red=${red}: report.${k}`);
    }
    assert.equal(reusePath.report.verdict, red ? "FAIL" : "PASS");
    if (red) assert.deepEqual(reusePath.report.failing_gates, ["test"]);
    assert.equal(reusePath.fresh.verdict, freshPath.fresh.verdict, `red=${red}: freshness`);
  }
});

test("CORE-89 (Q3) — a HEAD red owned only by a test INSIDE the feature is not a regression: regress is clean, verify FAILs it", () => {
  withReuseFixture(WHOLE_SUITE_OPTS(), (fx) => {
    const d = deliver({ ...fx, env: { ...fx.env, SV_RED: "1" } });
    const rr = JSON.parse(readFileSync(join(fx.dir, FEATURE_DIR, "regression-report.json"), "utf8"));
    assert.equal(rr.verdict, "no-regressions", JSON.stringify(rr));
    assert.equal(rr.per_test.head_run, "whole-suite");
    assert.deepEqual(rr.per_test.ignored.head, 1);
    assert.equal(d.report.verdict, "FAIL");
  });
});

test("CORE-89 (AC 5) — without testResults, HEAD runs the outside subset (no compare_files) and verify executes test itself", () => {
  withReuseFixture({}, (fx) => {
    const d = deliver(fx);
    const head = regressHeadStamp(fx).runs.find((r) => r.id === "test");
    assert.deepEqual(head.files, ["src/index.test.js"]);
    assert.equal(Object.hasOwn(head, "compare_files"), false);
    assert.ok(d.verifySpawned.includes("test"));
    assert.ok(!d.report.gate_reuse.reused.some((r) => r.id === "test"));
    assert.doesNotMatch(d.render, /no independent second sample/);
  });
});

test("CORE-89 (AC 6) — check-loop-fresh J binds the COPIED results file of a reused `test`: editing it stops the loop", () => {
  withReuseFixture(WHOLE_SUITE_OPTS(), (fx) => {
    const d = deliver(fx);
    assert.equal(d.fresh.verdict, "FRESH", JSON.stringify(d.fresh));
    const vt = d.stamp.runs.find((r) => r.id === "test");
    assert.equal(vt.reason, "reused");
    const copy = join(fx.dir, VERIFY_PATHS.gates, `${vt.seq}-test.test-results.json`);
    // The copy sits under verify's own results name and hashes to the digest the reused entry records.
    assert.equal(createHash("sha256").update(readFileSync(copy)).digest("hex"), vt.results_sha256);
    writeFileSync(copy, '{"edited":true}');
    const after = loopFresh(fx);
    assert.equal(after.verdict, "STOP", JSON.stringify(after));
    assert.ok(JSON.stringify(after).includes("output-hash-mismatch"), JSON.stringify(after));
  });
});
