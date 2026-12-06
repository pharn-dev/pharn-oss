// pharn/floor/fix-task.test.mjs — fix-task.mjs over scratch projects (7.29.0, CORE-534a): --intake, --witness, --render,
// --check-spec, every refusal the CLI adds, links never followed, and the ★ GUARD test — the path file the model writes
// with the Write tool is admitted by both write guards in a dev checkout and in an installed project while PHARN works.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CANDIDATE, CLI_CODES, PATH_FILE, REPO_PATH_RE, STAGED, main } from "./fix-task.mjs";
import { AC1_LINE, MAX_TASK_BYTES, renderFragments, slugOf } from "./fix-task-core.mjs";
import { CANDIDATE_REL } from "./feature-name.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, "fix-task.mjs");
const HOOKS = join(HERE, "..", "..", ".claude", "hooks");
const VALID_BYTES = readFileSync(join(HERE, "test-fixtures", "fix-task", "valid.json"));
const VALID = JSON.parse(VALID_BYTES.toString("utf8"));
const NAME = slugOf(VALID.incident);
const TASK_REL = "pharn/.run/fix-task/input.json";
const sha256 = (b) => createHash("sha256").update(b).digest("hex");

function project() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "ftc-")));
  return { root, done: () => rmSync(root, { recursive: true, force: true }) };
}
const put = (root, rel, data) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), data);
};
const cli = (root, ...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: root, encoding: "utf8" });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const REACHED = new Set();
const refusedWith = (r, code) => {
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, new RegExp(`^fix-task: REFUSED ${code}\\b`, "m"));
  REACHED.add(code);
};
/** Stage the valid task through --intake. */
function intake(root, bytes = VALID_BYTES, path = TASK_REL) {
  put(root, path, bytes);
  put(root, PATH_FILE, `${path}\n`);
  return cli(root, "--intake");
}

test("CANDIDATE is feature-name.mjs's CANDIDATE_REL, written out (no floor module imports a CLI)", () => {
  assert.equal(CANDIDATE, CANDIDATE_REL);
});

test("--intake OK — stages the bytes, writes the slug candidate, consumes path.txt, prints the id and the candidate", () => {
  const p = project();
  try {
    const r = intake(p.root);
    assert.equal(r.code, 0, r.out);
    assert.equal(r.out, `fix-task: OK incident=${VALID.incident} candidate=${NAME}\n`);
    assert.deepEqual(readFileSync(join(p.root, STAGED)), VALID_BYTES);
    assert.equal(readFileSync(join(p.root, CANDIDATE), "utf8"), `${NAME}\n`);
    assert.equal(existsSync(join(p.root, PATH_FILE)), false, "path.txt is consumed");
  } finally {
    p.done();
  }
});

test("--intake refusals: the path file missing / a link / an unsafe path / the task missing, a link, under a linked dir, too large", () => {
  const p = project();
  try {
    refusedWith(cli(p.root, "--intake"), "path-file-missing");
    put(p.root, "elsewhere.txt", `${TASK_REL}\n`);
    mkdirSync(join(p.root, "pharn/.run/fix-task"), { recursive: true });
    symlinkSync(join(p.root, "elsewhere.txt"), join(p.root, PATH_FILE));
    refusedWith(cli(p.root, "--intake"), "path-file-unsafe");
    assert.equal(existsSync(join(p.root, PATH_FILE)), false, "the link is removed, never followed");
    for (const bad of ["/etc/passwd", "../x.json", "a/../b.json", "a\\b.json", "", "a b.json", "x".repeat(1025)]) {
      put(p.root, PATH_FILE, `${bad}\n`);
      refusedWith(cli(p.root, "--intake"), "bad-task-path");
    }
    put(p.root, PATH_FILE, Buffer.from([0x61, 0xff, 0x62, 0x0a])); // not UTF-8
    refusedWith(cli(p.root, "--intake"), "bad-task-path");
    put(p.root, PATH_FILE, "nope/task.json\n");
    refusedWith(cli(p.root, "--intake"), "task-missing");
    put(p.root, "outside.json", VALID_BYTES);
    symlinkSync(join(p.root, "outside.json"), join(p.root, "linked.json"));
    put(p.root, PATH_FILE, "linked.json\n");
    refusedWith(cli(p.root, "--intake"), "task-not-regular");
    mkdirSync(join(p.root, "real"), { recursive: true });
    put(p.root, "real/t.json", VALID_BYTES);
    symlinkSync(join(p.root, "real"), join(p.root, "ldir"));
    put(p.root, PATH_FILE, "ldir/t.json\n");
    refusedWith(cli(p.root, "--intake"), "task-not-regular");
    refusedWith(intake(p.root, Buffer.alloc(MAX_TASK_BYTES + 1, 0x20)), "too-large");
    assert.equal(existsSync(join(p.root, STAGED)), false, "no refusal stages anything");
  } finally {
    p.done();
  }
});

test("--intake: a refused task prints its codes and pointers, removes a stale staged copy, and writes no candidate", () => {
  const p = project();
  try {
    put(p.root, STAGED, VALID_BYTES); // a stale copy from an earlier run
    const r = intake(p.root, Buffer.from(JSON.stringify({ ...VALID, incident: "inc`1", extra: true })));
    assert.equal(r.code, 1);
    assert.match(r.out, /^fix-task: REFUSED forbidden-character at \/incident$/m);
    assert.match(r.out, /^fix-task: REFUSED unknown-field at \/\(unknown key 10\)$/m);
    assert.doesNotMatch(r.out, /extra/, "an unknown key is never echoed");
    assert.doesNotMatch(r.out, /inc`1/, "never a value");
    assert.equal(existsSync(join(p.root, STAGED)), false);
    assert.equal(existsSync(join(p.root, CANDIDATE)), false);
  } finally {
    p.done();
  }
});

test("--intake: a link planted at the candidate path is refused (write-refused), never followed or replaced", () => {
  const p = project();
  try {
    put(p.root, "target.txt", "untouched\n");
    mkdirSync(join(p.root, dirname(CANDIDATE)), { recursive: true });
    symlinkSync(join(p.root, "target.txt"), join(p.root, CANDIDATE));
    refusedWith(intake(p.root), "write-refused");
    assert.equal(readFileSync(join(p.root, "target.txt"), "utf8"), "untouched\n");
    assert.equal(existsSync(join(p.root, STAGED)), false, "the staged copy is removed when the candidate cannot be written");
  } finally {
    p.done();
  }
});

test("--witness — binds the staged task to the run: copy + witness, staged removed; refuses a second witness, another feature, no staged task", () => {
  const p = project();
  try {
    refusedWith(cli(p.root, "--witness", "--feature", NAME), "no-staged-task");
    assert.equal(intake(p.root).code, 0);
    refusedWith(cli(p.root, "--witness", "--feature", "fix-other"), "feature-not-derived");
    const r = cli(p.root, "--witness", "--feature", `${NAME}-2`);
    assert.equal(r.code, 0, r.out);
    const dir = join(p.root, "pharn/.run/pharn-loop", `${NAME}-2`);
    assert.deepEqual(readFileSync(join(dir, "fix-task.json")), VALID_BYTES);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "fix-witness.json"), "utf8")), {
      schema: "fix-witness/1",
      incident: VALID.incident,
      sha256: sha256(VALID_BYTES),
    });
    assert.equal(existsSync(join(p.root, STAGED)), false);
    // 7.35.0 (CodeRabbit, PR #530): the SAME task again, before any feature directory exists, is a retry — bound, exit 0,
    // the staged copy consumed and the witness unchanged.
    const witnessBytes = readFileSync(join(dir, "fix-witness.json"));
    assert.equal(intake(p.root).code, 0);
    const again = cli(p.root, "--witness", "--feature", `${NAME}-2`);
    assert.equal(again.code, 0, again.out);
    assert.equal(again.out, `fix-task: WITNESSED incident=${VALID.incident} feature=${NAME}-2\n`);
    assert.equal(existsSync(join(p.root, STAGED)), false, "the retry consumes the staged copy");
    assert.deepEqual(readFileSync(join(dir, "fix-witness.json")), witnessBytes, "the witness is never rewritten");
    // Another task for the same incident is never a retry.
    const other = Buffer.from(JSON.stringify({ ...VALID, frames: [{ ...VALID.frames[0], line: 13 }, VALID.frames[1]] }));
    assert.equal(intake(p.root, other).code, 0);
    refusedWith(cli(p.root, "--witness", "--feature", `${NAME}-2`), "witness-exists");
    assert.equal(existsSync(join(p.root, STAGED)), true, "a refused retry keeps the staged copy");
    // The same task once the feature directory exists is not a retry either.
    assert.equal(intake(p.root).code, 0);
    mkdirSync(join(p.root, "pharn/features", `${NAME}-2`), { recursive: true });
    refusedWith(cli(p.root, "--witness", "--feature", `${NAME}-2`), "witness-exists");
    // Nor is a retry with no staged copy.
    rmSync(join(p.root, "pharn/features", `${NAME}-2`), { recursive: true });
    rmSync(join(p.root, STAGED));
    refusedWith(cli(p.root, "--witness", "--feature", `${NAME}-2`), "witness-exists");
  } finally {
    p.done();
  }
});

test("--render — exit 3 with no witness; the two fragments between fixed markers; a tampered copy is witness-mismatch", () => {
  const p = project();
  try {
    assert.equal(cli(p.root, "--render", "--feature", NAME).code, 3);
    assert.equal(intake(p.root).code, 0);
    assert.equal(cli(p.root, "--witness", "--feature", NAME).code, 0);
    const r = cli(p.root, "--render", "--feature", NAME);
    assert.equal(r.code, 0, r.out);
    const { intent, ac1 } = renderFragments(VALID);
    assert.ok(r.out.includes(`\n${intent}\n`), r.out);
    assert.ok(r.out.includes(`\n${ac1}\n`));
    put(p.root, `pharn/.run/pharn-loop/${NAME}/fix-task.json`, Buffer.from(JSON.stringify({ ...VALID, repository: "acme/other" })));
    refusedWith(cli(p.root, "--render", "--feature", NAME), "witness-mismatch");
  } finally {
    p.done();
  }
});

/** A templated SPEC for `name` holding the rendered fragments (overridable). */
function spec(root, name, { incident = VALID.incident, ac1 = AC1_LINE } = {}) {
  put(
    root,
    `pharn/features/${name}/SPEC.md`,
    [
      "---",
      `spec_id: ${name}`,
      "state: Draft",
      'spec_content_hash: ""',
      `spec_template: pharn-default@sha256:${"a".repeat(64)}`,
      "spec_kind: quick",
      ...(incident ? [`incident: ${incident}`] : []),
      "---",
      "",
      "## Intent",
      "",
      renderFragments(VALID).intent,
      "",
      "## Acceptance Criteria",
      "",
      ac1,
      "  - verify: integration",
      "",
    ].join("\n")
  );
}

test("--check-spec — SPEC-OK over the rendered SPEC; exit 3 for a non-fix feature; no-witness, spec-unreadable and a mismatch refused", () => {
  const p = project();
  try {
    spec(p.root, NAME, { incident: null });
    assert.equal(cli(p.root, "--check-spec", "--feature", NAME).code, 3, "no witness and no incident line");
    spec(p.root, NAME);
    refusedWith(cli(p.root, "--check-spec", "--feature", NAME), "no-witness");
    assert.equal(intake(p.root).code, 0);
    assert.equal(cli(p.root, "--witness", "--feature", NAME).code, 0);
    const ok = cli(p.root, "--check-spec", "--feature", NAME);
    assert.equal(ok.code, 0, ok.out);
    assert.match(ok.out, /^fix-task: SPEC-OK incident=inc_7Hq2 feature=fix-inc-7hq2$/m);
    spec(p.root, NAME, { ac1: AC1_LINE.replace("frame 1", "frame 2") });
    refusedWith(cli(p.root, "--check-spec", "--feature", NAME), "ac1-text");
    rmSync(join(p.root, `pharn/features/${NAME}/SPEC.md`));
    refusedWith(cli(p.root, "--check-spec", "--feature", NAME), "spec-unreadable");
    // a SPEC that is a link is refused even with no witness — never read as "no incident line" (exit 3)
    spec(p.root, "fix-other");
    symlinkSync(join(p.root, "pharn/features/fix-other/SPEC.md"), join(p.root, "linked-spec.md"));
    mkdirSync(join(p.root, "pharn/features/fix-third"), { recursive: true });
    symlinkSync(join(p.root, "linked-spec.md"), join(p.root, "pharn/features/fix-third/SPEC.md"));
    refusedWith(cli(p.root, "--check-spec", "--feature", "fix-third"), "spec-unreadable");
  } finally {
    p.done();
  }
});

test("UNUSABLE (exit 2) — a project root that cannot be resolved, and PHARN's own state path traversing a symlink", () => {
  // a RELATIVE root that does not exist (resolved against the current directory), so no temp-dir path reaches the CLI
  assert.equal(main(["node", "fix-task.mjs", "--intake"], "pharn/.run/fix-task-no-such-root-0b7e/x"), 2);
  const p = project();
  try {
    mkdirSync(join(p.root, "elsewhere"), { recursive: true });
    mkdirSync(join(p.root, "pharn"), { recursive: true });
    symlinkSync(join(p.root, "elsewhere"), join(p.root, "pharn", ".run"));
    const r = cli(p.root, "--intake");
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, /^fix-task: UNUSABLE unsafe-path — /m);
  } finally {
    p.done();
  }
});

test(
  "--intake: a candidate directory it cannot write into is write-refused (the open fails; nothing followed)",
  { skip: process.getuid?.() === 0 },
  () => {
    const p = project();
    const dir = join(p.root, dirname(CANDIDATE));
    try {
      mkdirSync(dir, { recursive: true });
      chmodSync(dir, 0o555);
      refusedWith(intake(p.root), "write-refused");
      assert.equal(existsSync(join(p.root, STAGED)), false, "the staged copy is removed");
    } finally {
      chmodSync(dir, 0o755);
      p.done();
    }
  }
);

test("usage — a mode without --feature, an extra argument, or a --feature outside FEATURE_SLUG_RE exits 2", () => {
  const p = project();
  try {
    for (const args of [[], ["--render"], ["--intake", "x"], ["--render", "--feature", "Bad Name"], ["--render", "--feature", "a", "b"]])
      assert.equal(cli(p.root, ...args).code, 2, JSON.stringify(args));
  } finally {
    p.done();
  }
});

test("✧ L29 — every CLI_CODES member was reached by a test above", () => {
  for (const c of CLI_CODES) assert.ok(REACHED.has(c), `${c} never reached`);
  assert.ok(REPO_PATH_RE.test("pharn/.run/fix-task/input.json"));
});

// ★ GUARD (GATE 1 item 3): the path file is written with the Write tool, so both write guards must admit it — in a dev
// checkout with no scope, and in an installed project while PHARN works (an open /pharn-loop marker, or a set scope).
// Each scratch project carries the repo's four hooks at their installed location (a hook judges the tree it is installed
// in). Controls in the same runs: the run's witnessed copy is denied to the write tools (run state), and an ordinary
// source path is denied while the fail-closed default holds.
test("★ GUARD — both write guards admit pharn/.run/fix-task/path.txt in a dev checkout and in an installed project while PHARN works", () => {
  const HOOK_FILES = ["enforce-writes-scope.cjs", "protect-trusted-paths.cjs", "set-writes-scope.cjs", "require-loop-record.cjs"];
  const postures = {
    "dev checkout, no scope": (root) => mkdirSync(join(root, ".dev", "floor"), { recursive: true }),
    "installed, an open /pharn-loop run": (root) => {
      writeFileSync(join(root, "pharn.config.json"), JSON.stringify({ skillsVersion: "7.29.0" }));
      put(root, "pharn/.run/pharn-loop/demo/active.json", JSON.stringify({ feature: "demo" }));
    },
    "installed, a set scope": (root) => {
      writeFileSync(join(root, "pharn.config.json"), JSON.stringify({ skillsVersion: "7.29.0" }));
      put(root, "pharn/.run/writes-scope.json", JSON.stringify({ scope: ["src/a.ts"], set_by: "test", set_at: "now" }));
    },
  };
  const env = { ...process.env };
  delete env.CLAUDE_PROJECT_DIR;
  const hook = (root, h, file_path) =>
    spawnSync(process.execPath, [join(root, ".claude", "hooks", h)], {
      input: JSON.stringify({ tool_name: "Write", tool_input: { file_path } }),
      cwd: root,
      env,
      encoding: "utf8",
    }).status;
  for (const [posture, seed] of Object.entries(postures)) {
    const p = project();
    try {
      mkdirSync(join(p.root, ".claude", "hooks"), { recursive: true });
      for (const h of HOOK_FILES) copyFileSync(join(HOOKS, h), join(p.root, ".claude", "hooks", h));
      seed(p.root);
      for (const h of ["enforce-writes-scope.cjs", "protect-trusted-paths.cjs"])
        assert.equal(hook(p.root, h, PATH_FILE), 0, `${posture}: ${h}`);
      assert.equal(
        hook(p.root, "protect-trusted-paths.cjs", "pharn/.run/pharn-loop/demo/fix-task.json"),
        2,
        `${posture}: control (run state)`
      );
      if (posture !== "installed, a set scope")
        assert.equal(hook(p.root, "enforce-writes-scope.cjs", "src/a.ts"), 2, `${posture}: control (fail-closed default)`);
    } finally {
      p.done();
    }
  }
});

// ── PR #512 review (CodeRabbit + CodeQL): the witness never half-lands, and reads go through one descriptor ──────────

/** A scratch project UNDER the repo's own gitignored pharn/.run/ (never os.tmpdir()), for the in-process `main` calls. */
function repoProject() {
  const base = join(HERE, "..", ".run");
  mkdirSync(base, { recursive: true });
  const root = realpathSync(mkdtempSync(join(base, "fix-task-test-")));
  return { root, done: () => rmSync(root, { recursive: true, force: true }) };
}
const witnessArgv = ["node", "fix-task.mjs", "--witness", "--feature", NAME];
/** Run `main` in-process and return { code, stdout }: process.stdout.write is captured for the call only. */
function captured(argv, root, io) {
  const lines = [];
  const real = process.stdout.write;
  process.stdout.write = (s) => (lines.push(String(s)), true);
  try {
    return { code: main(argv, root, io), stdout: lines.join("") };
  } finally {
    process.stdout.write = real;
  }
}
const runDir = (root) => join(root, "pharn/.run/pharn-loop", NAME);

test("--witness: a witness write that fails after its exclusive create leaves no witness, the copy unchanged, STAGED kept", () => {
  const p = repoProject();
  try {
    assert.equal(intake(p.root).code, 0);
    put(p.root, `pharn/.run/pharn-loop/${NAME}/fix-task.json`, "OLD COPY\n"); // a crashed run's leftover
    const failing = {
      writeSync: (fd, buf, off, len) => {
        if (buf.toString("utf8").includes("fix-witness/1")) throw new Error("simulated: no space left on device");
        return writeSync(fd, buf, off, len);
      },
    };
    assert.equal(main(witnessArgv, p.root, failing), 1);
    assert.equal(existsSync(join(runDir(p.root), "fix-witness.json")), false, "the half-written witness is removed");
    assert.equal(readFileSync(join(runDir(p.root), "fix-task.json"), "utf8"), "OLD COPY\n", "the copy is unchanged");
    assert.deepEqual(readFileSync(join(p.root, STAGED)), VALID_BYTES, "STAGED is kept for a re-run");
    assert.deepEqual(
      readdirSync(runDir(p.root)).filter((n) => n.endsWith(".tmp")),
      [],
      "no temporary copy is left"
    );
    // control: the same call with the real write succeeds and replaces the copy
    assert.equal(main(witnessArgv, p.root), 0);
    assert.deepEqual(readFileSync(join(runDir(p.root), "fix-task.json")), VALID_BYTES);
    assert.equal(existsSync(join(p.root, STAGED)), false);
  } finally {
    p.done();
  }
});

test("--witness: a witness that appears between the check and the exclusive create (an overlapping run) is witness-exists; the copy is unchanged", () => {
  const p = repoProject();
  try {
    assert.equal(intake(p.root).code, 0);
    put(p.root, `pharn/.run/pharn-loop/${NAME}/fix-task.json`, "OLD COPY\n");
    const other = '{"schema":"fix-witness/1","incident":"inc_7Hq2","sha256":"' + "0".repeat(64) + '"}\n';
    const racing = { onStep: (s) => s === "witness-create" && writeFileSync(join(runDir(p.root), "fix-witness.json"), other) };
    const r = captured(witnessArgv, p.root, racing);
    assert.equal(r.code, 1);
    assert.equal(r.stdout, "fix-task: REFUSED witness-exists\n", "witness-exists, never write-refused");
    assert.equal(readFileSync(join(runDir(p.root), "fix-witness.json"), "utf8"), other, "the other run's witness is untouched");
    assert.equal(readFileSync(join(runDir(p.root), "fix-task.json"), "utf8"), "OLD COPY\n", "the copy is unchanged");
    assert.deepEqual(readFileSync(join(p.root, STAGED)), VALID_BYTES, "STAGED is kept");
    assert.deepEqual(
      readdirSync(runDir(p.root)).filter((n) => n.endsWith(".tmp")),
      [],
      "no temporary copy is left"
    );
  } finally {
    p.done();
  }
});

test("--witness: a copy rename that fails (fix-task.json a directory) rolls back this call's witness and temporary copy; STAGED kept", () => {
  const p = repoProject();
  try {
    assert.equal(intake(p.root).code, 0);
    mkdirSync(join(runDir(p.root), "fix-task.json", "inner"), { recursive: true });
    const r = captured(witnessArgv, p.root);
    assert.equal(r.code, 1);
    assert.equal(r.stdout, "fix-task: REFUSED write-refused\n");
    assert.equal(existsSync(join(runDir(p.root), "fix-witness.json")), false, "the new witness is rolled back");
    assert.deepEqual(readdirSync(runDir(p.root)).sort(), ["fix-task.json"], "no temporary copy is left");
    assert.deepEqual(readFileSync(join(p.root, STAGED)), VALID_BYTES, "STAGED is kept for a retry");
    // the operator fixes the destination; the retry is not stopped by a witness with no copy
    rmSync(join(runDir(p.root), "fix-task.json"), { recursive: true });
    assert.equal(main(witnessArgv, p.root), 0);
    assert.deepEqual(readFileSync(join(runDir(p.root), "fix-task.json")), VALID_BYTES);
  } finally {
    p.done();
  }
});

test("--witness: a short write is continued to the last byte; a write that makes no progress is write-refused and leaves nothing", () => {
  const p = repoProject();
  try {
    assert.equal(intake(p.root).code, 0);
    let calls = 0;
    const short = {
      writeSync: (fd, buf, off, len) => {
        calls += 1;
        return writeSync(fd, buf, off, Math.min(len, 7));
      },
    };
    assert.equal(main(witnessArgv, p.root, short), 0);
    assert.ok(calls > 2, `the writes were short and continued: ${calls}`);
    assert.deepEqual(readFileSync(join(runDir(p.root), "fix-task.json")), VALID_BYTES, "the whole copy, not a prefix");
    const w = JSON.parse(readFileSync(join(runDir(p.root), "fix-witness.json"), "utf8"));
    assert.equal(w.sha256, sha256(VALID_BYTES));
  } finally {
    p.done();
  }
  const q = repoProject();
  try {
    assert.equal(intake(q.root).code, 0);
    const stuck = { writeSync: () => 0 };
    const r = captured(witnessArgv, q.root, stuck);
    assert.equal(r.code, 1);
    assert.equal(r.stdout, "fix-task: REFUSED write-refused\n");
    assert.deepEqual(existsSync(runDir(q.root)) ? readdirSync(runDir(q.root)) : [], [], "no copy, witness or temporary file");
    assert.deepEqual(readFileSync(join(q.root, STAGED)), VALID_BYTES, "STAGED is kept");
  } finally {
    q.done();
  }
});

test("--witness: a task staged by another intake while the witness publishes is kept; only the consumed bytes are removed", () => {
  const p = repoProject();
  try {
    assert.equal(intake(p.root).code, 0);
    const other = Buffer.from(VALID_BYTES.toString("utf8").replace("\n}", " \n}"));
    assert.notDeepEqual(other, VALID_BYTES);
    const replacing = { onStep: (s) => s === "staged-remove" && writeFileSync(join(p.root, STAGED), other) };
    assert.equal(main(witnessArgv, p.root, replacing), 0);
    assert.deepEqual(readFileSync(join(runDir(p.root), "fix-task.json")), VALID_BYTES, "the consumed task is published");
    assert.deepEqual(readFileSync(join(p.root, STAGED)), other, "the other intake's task is kept");
  } finally {
    p.done();
  }
});

test("--intake: a task path that names a directory is task-not-regular (judged on the opened descriptor)", () => {
  const p = project();
  try {
    mkdirSync(join(p.root, "a-directory.json"), { recursive: true });
    put(p.root, PATH_FILE, "a-directory.json\n");
    refusedWith(cli(p.root, "--intake"), "task-not-regular");
  } finally {
    p.done();
  }
});
