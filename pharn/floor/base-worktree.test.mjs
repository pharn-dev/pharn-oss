// pharn/floor/base-worktree.test.mjs — the BASE checkout's placement, naming, clear and resume validation
// (regress-base-integrity). The clear runs in a child process whose cwd is a throwaway repository, so its git calls
// (`worktree list/remove/prune`) never touch this checkout's own registrations. Every rule has a control (L34).

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync, realpathSync, lstatSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { NAME_STEM, REDACTED, namePrefix, placementError, createBaseDir, isOurBaseDir, redact, tempRoot } from "./base-worktree.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const MODULE = join(HERE, "base-worktree.mjs");
const CLEAN_ENV = { ...process.env };
delete CLEAN_ENV.NODE_TEST_CONTEXT;

function scratch(prefix) {
  return realpathSync(mkdtempSync(join(tmpdir(), prefix)));
}

test("namePrefix: stable for one project path, distinct across projects, and shaped stem + 12 hex + '-'", () => {
  const a = namePrefix("/work/a");
  assert.equal(a, namePrefix("/work/a"));
  assert.notEqual(a, namePrefix("/work/b"), "two checkouts of one repository get different names");
  assert.match(a, new RegExp(`^${NAME_STEM}[0-9a-f]{12}-$`));
});

test("placementError: a temp root inside (or equal to) the project is refused; a sibling or unrelated root is not", () => {
  assert.match(placementError("/work/p", "/work/p"), /inside the project/);
  assert.match(placementError("/work/p", "/work/p/tmp"), /inside the project/);
  assert.match(placementError("/work/p", null), /could not be resolved/);
  assert.equal(placementError("/work/p", "/var/tmp"), null, "CONTROL: outside");
  assert.equal(placementError("/work/p", "/work/p2"), null, "CONTROL: a sibling whose name only starts the same");
  assert.match(placementError("/work/p", "/work/p/..foo"), /inside the project/, "a directory named `..foo` inside it is inside");
  assert.equal(placementError("/work/p", "/work"), null, "CONTROL: the parent itself is outside");
});

test("createBaseDir: a fresh empty directory in the root, named for the project; refused when the root is inside it", () => {
  const root = scratch("bw-root-");
  try {
    const made = createBaseDir("/work/p", root);
    assert.equal(made.ok, true, made.reason);
    assert.equal(dirname(made.path), root);
    assert.ok(basename(made.path).startsWith(namePrefix("/work/p")));
    assert.ok(lstatSync(made.path).isDirectory());
    assert.ok(isOurBaseDir(made.path, "/work/p", root), "what createBaseDir makes, isOurBaseDir accepts");
    const nested = createBaseDir(root, join(root, "inner"));
    assert.equal(nested.ok, false);
    assert.match(nested.reason, /inside the project/);
    const missing = createBaseDir("/work/p", join(root, "absent", "deeper"));
    assert.equal(missing.ok, false, "an mkdtemp failure is a result, never a throw");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("isOurBaseDir: only <root>/<this project's prefix><6 chars> — every near miss is refused", () => {
  const root = "/tmp/root";
  const ok = `${root}/${namePrefix("/work/p")}AbC123`;
  assert.equal(isOurBaseDir(ok, "/work/p", root), true, "CONTROL");
  for (const bad of [
    `${root}/${namePrefix("/work/other")}AbC123`, // another project's checkout
    `${root}/${namePrefix("/work/p")}AbC12`, // short suffix
    `${root}/${namePrefix("/work/p")}AbC1234`, // long suffix
    `${root}/${namePrefix("/work/p")}AbC12!`, // bad character
    `${root}/sub/${namePrefix("/work/p")}AbC123`, // not directly in the root
    `/elsewhere/${namePrefix("/work/p")}AbC123`, // another root
    "relative/path",
    "/",
    null,
    42,
  ]) {
    assert.equal(isOurBaseDir(bad, "/work/p", root), false, String(bad));
  }
  assert.equal(isOurBaseDir(ok, "/work/p", null), false, "no root resolvable → nothing is ours");
});

test("redact: every occurrence of the checkout path becomes the placeholder; other text is untouched", () => {
  const p = join(tempRoot(), `${namePrefix("/work/p")}AbC123`);
  assert.equal(redact(`fatal: '${p}' is locked; see ${p}/x`, p), `fatal: '${REDACTED}' is locked; see ${REDACTED}/x`);
  assert.equal(redact("no path here", p), "no path here", "CONTROL");
  assert.equal(redact(undefined, p), undefined);
});

test("clearBaseWorktrees: removes this project's registered and stray checkouts and the legacy path; unlinks a planted link without following it; leaves other projects' entries", () => {
  const repo = scratch("bw-repo-");
  const root = scratch("bw-tmp-");
  const victim = scratch("bw-victim-");
  try {
    const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", stdio: "pipe" });
    git("init", "-q", ".");
    git("config", "user.email", "t@t");
    git("config", "user.name", "t");
    writeFileSync(join(repo, "f.txt"), "x\n");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    const prefix = namePrefix(repo);
    const registered = join(root, `${prefix}Reg001`);
    git("worktree", "add", "--detach", registered, "HEAD");
    git("worktree", "lock", registered); // a kill mid-add leaves it locked: needs the double force
    const stray = join(root, `${prefix}Str001`);
    mkdirSync(stray);
    writeFileSync(join(stray, "junk"), "x");
    writeFileSync(join(victim, "keep.txt"), "must survive\n");
    const link = join(root, `${prefix}Lnk001`);
    symlinkSync(victim, link, "dir");
    const foreign = join(root, `${namePrefix("/some/other/project")}For001`);
    mkdirSync(foreign);
    const legacy = join(repo, "pharn", ".run", "pharn-regress", "base");
    mkdirSync(legacy, { recursive: true });
    writeFileSync(join(legacy, "old"), "x");

    const r = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { clearBaseWorktrees } from ${JSON.stringify(MODULE)}; clearBaseWorktrees(process.argv[1], "pharn/.run/pharn-regress/base", process.argv[2]);`,
        repo,
        root,
      ],
      { cwd: repo, encoding: "utf8", env: CLEAN_ENV }
    );
    assert.equal(r.status, 0, r.stderr);
    assert.ok(!existsSync(registered), "the locked registered checkout is removed");
    assert.doesNotMatch(git("worktree", "list", "--porcelain"), new RegExp(prefix), "and its registration is gone");
    assert.ok(!existsSync(stray), "an unregistered leftover is removed");
    assert.throws(() => lstatSync(link), /ENOENT/, "the planted link is unlinked");
    assert.equal(readFileSync(join(victim, "keep.txt"), "utf8"), "must survive\n", "…and never followed");
    assert.ok(existsSync(foreign), "another project's entry is left alone");
    assert.ok(!existsSync(legacy), "the legacy nested checkout is cleared");
  } finally {
    for (const d of [repo, root, victim]) rmSync(d, { recursive: true, force: true });
  }
});

test("clearBaseWorktrees never throws: no git repository, an absent root", () => {
  const notRepo = scratch("bw-norepo-");
  try {
    const r = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `import { clearBaseWorktrees } from ${JSON.stringify(MODULE)}; clearBaseWorktrees(process.argv[1], "pharn/.run/pharn-regress/base", process.argv[1] + "/absent");`,
        notRepo,
      ],
      { cwd: notRepo, encoding: "utf8", env: CLEAN_ENV }
    );
    assert.equal(r.status, 0, r.stderr);
  } finally {
    rmSync(notRepo, { recursive: true, force: true });
  }
});

test("★ baseCheckoutRelative (7.17.0): a captured vitest report's paths, re-rooted in this project's base checkout, read as repo-relative", async () => {
  const { baseCheckoutRelative } = await import("./base-worktree.mjs");
  const { parseResults } = await import("./per-test-results-formats.mjs");
  const root = scratch("bwt-root-");
  const project = "/work/proj";
  try {
    // vitest 5.0.1's own report (captured at /work/proj), its files moved under the base checkout name for `project`.
    const checkout = join(root, `${namePrefix(project)}Zx81Qa`);
    const raw = readFileSync(join(HERE, "test-fixtures", "test-results", "vitest-red.json"), "utf8").replaceAll(project, checkout);
    const parsed = parseResults("vitest-json", JSON.parse(raw), [project]);
    assert.ok(parsed.ok && parsed.entries.length > 0, "precondition: the capture parses and holds tests (L34)");
    const files = [...new Set(parsed.entries.map((e) => e.file))];
    assert.ok(
      files.every((f) => f.startsWith(checkout)),
      "precondition: the project root alone leaves them absolute"
    );
    assert.deepEqual(
      files.map((f) => baseCheckoutRelative(f, project, root)),
      ["tests/ac/demo.unit.test.js", "tests/ac/other.unit.test.js"]
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("baseCheckoutRelative (7.17.0): every near miss is returned unchanged — another project, a bad suffix, outside the root, relative", async () => {
  const { baseCheckoutRelative } = await import("./base-worktree.mjs");
  const root = "/tmp-root";
  const mine = join(root, `${namePrefix("/work/a")}Ab3dE9`);
  assert.equal(baseCheckoutRelative(join(mine, "src/x.test.js"), "/work/a", root), "src/x.test.js");
  for (const p of [
    join(root, `${namePrefix("/work/b")}Ab3dE9`, "src/x.test.js"), // another project's checkout
    join(root, `${namePrefix("/work/a")}Ab3dE`, "src/x.test.js"), // a 5-char suffix
    join(root, `${namePrefix("/work/a")}Ab3dE9x`, "src/x.test.js"), // a 7-char suffix
    join("/elsewhere", `${namePrefix("/work/a")}Ab3dE9`, "src/x.test.js"), // not under the root
    `${mine}/`, // the checkout itself, nothing under it
    mine,
    "src/x.test.js", // already relative
  ]) {
    assert.equal(baseCheckoutRelative(p, "/work/a", root), p, p);
  }
  assert.equal(baseCheckoutRelative(join(mine, "src/x.test.js"), "/work/a", null), join(mine, "src/x.test.js"), "no temp root");
  assert.equal(baseCheckoutRelative(null, "/work/a", root), null, "a non-string is returned as given");
});

// ── 7.32.0 (CORE-616) — the clone fallback ──────────────────────────────────────────────────────────────────────────
/** A scratch repository with two commits (the first is the base) and a `sub/` directory. Returns {repo, base}. */
function twoCommitRepo() {
  const repo = scratch("bw-clone-repo-");
  const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  git("init", "-q", ".");
  git("config", "user.email", "t@t");
  git("config", "user.name", "t");
  mkdirSync(join(repo, "sub"));
  writeFileSync(join(repo, "a.txt"), "base\n");
  writeFileSync(join(repo, "sub", "b.txt"), "b\n");
  git("add", "-A");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD").trim();
  writeFileSync(join(repo, "a.txt"), "head\n");
  writeFileSync(join(repo, "head-only.txt"), "x\n");
  git("add", "-A");
  git("commit", "-qm", "head");
  return { repo, base };
}

const gitOut = (dir, ...a) => spawnSync("git", ["-C", dir, ...a], { encoding: "utf8" });
const tracked = (dir) => gitOut(dir, "ls-files").stdout.split("\n").filter(Boolean).sort();

test("★ cloneBaseCheckout: the base commit's tree, detached and clean, with nothing new under the project's .git/worktrees", async () => {
  const { cloneBaseCheckout } = await import("./base-worktree.mjs");
  const { repo, base } = twoCommitRepo();
  const root = scratch("bw-clone-root-");
  try {
    const dir = createBaseDir(repo, root);
    assert.equal(dir.ok, true, dir.reason);
    assert.deepEqual(cloneBaseCheckout(dir.path, repo, base, root), { ok: true });
    assert.equal(readFileSync(join(dir.path, "a.txt"), "utf8"), "base\n", "the BASE content, not the newer commit's");
    assert.ok(!existsSync(join(dir.path, "head-only.txt")), "a file only the newer commit holds is absent");
    assert.deepEqual(tracked(dir.path), ["a.txt", "sub/b.txt"]);
    assert.equal(gitOut(dir.path, "rev-parse", "HEAD").stdout.trim(), base);
    assert.equal(gitOut(dir.path, "symbolic-ref", "-q", "HEAD").status, 1, "HEAD is detached (symbolic-ref -q exits 1)");
    assert.equal(gitOut(dir.path, "status", "--porcelain").stdout, "", "a clean checkout");
    assert.ok(!existsSync(join(repo, ".git", "worktrees")), "the project's .git/worktrees was never created");
    assert.match(
      readFileSync(join(dir.path, ".git", "objects", "info", "alternates"), "utf8"),
      /\.git\/objects/,
      "objects are shared, not copied"
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(repo, { recursive: true, force: true });
  }
});

test("★ cloneBaseCheckout from a project SUBDIRECTORY: the same top-level tree `git worktree add` run from there checks out (GATE-1 directive 1)", async () => {
  const { cloneBaseCheckout } = await import("./base-worktree.mjs");
  const { repo, base } = twoCommitRepo();
  const project = join(repo, "sub");
  const root = scratch("bw-clone-root-");
  try {
    const dir = createBaseDir(project, root);
    assert.deepEqual(cloneBaseCheckout(dir.path, project, base, root), { ok: true });
    const wt = join(root, "wt-control");
    const add = spawnSync("git", ["worktree", "add", "--detach", "--quiet", wt, base], { cwd: project, encoding: "utf8" });
    assert.equal(add.status, 0, add.stderr);
    assert.deepEqual(tracked(dir.path), tracked(wt), "both methods put the repository's top-level tree at the base directory");
    assert.deepEqual(tracked(dir.path), ["a.txt", "sub/b.txt"]);
    // MUTANT (the source the grill flagged): cloning the subdirectory itself is refused by git — not a top-level tree.
    const mutant = createBaseDir(project, root);
    const r = spawnSync("git", ["clone", "--shared", "--no-checkout", "--quiet", "--", project, mutant.path], { encoding: "utf8" });
    assert.notEqual(r.status, 0, "cloning the subdirectory path is not the same as cloning its repository");
  } finally {
    spawnSync("git", ["worktree", "prune"], { cwd: repo });
    rmSync(root, { recursive: true, force: true });
    rmSync(repo, { recursive: true, force: true });
  }
});

test("★ cloneBaseCheckout with an inherited GIT_DIR naming the project: the project's HEAD and index are untouched; the clone is at the base (PR #520 review)", async () => {
  const { cloneBaseCheckout } = await import("./base-worktree.mjs");
  const { repo, base } = twoCommitRepo();
  const root = scratch("bw-clone-root-");
  const saved = { GIT_DIR: process.env.GIT_DIR, GIT_INDEX_FILE: process.env.GIT_INDEX_FILE };
  try {
    const headBefore = readFileSync(join(repo, ".git", "HEAD"), "utf8");
    const revBefore = gitOut(repo, "rev-parse", "HEAD").stdout;
    const indexBefore = readFileSync(join(repo, ".git", "index"));
    const dir = createBaseDir(repo, root);
    // A stage started from inside a git hook inherits these; they override `-C` repository discovery.
    process.env.GIT_DIR = join(repo, ".git");
    process.env.GIT_INDEX_FILE = join(repo, ".git", "index");
    const r = cloneBaseCheckout(dir.path, repo, base, root);
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    assert.deepEqual(r, { ok: true });
    assert.equal(readFileSync(join(repo, ".git", "HEAD"), "utf8"), headBefore, "the project's HEAD still names its branch");
    assert.equal(gitOut(repo, "rev-parse", "HEAD").stdout, revBefore);
    assert.ok(readFileSync(join(repo, ".git", "index")).equals(indexBefore), "the project's index is byte-identical");
    assert.equal(gitOut(dir.path, "rev-parse", "HEAD").stdout.trim(), base, "the clone itself is at the base");
    assert.equal(readFileSync(join(dir.path, "a.txt"), "utf8"), "base\n");
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    rmSync(root, { recursive: true, force: true });
    rmSync(repo, { recursive: true, force: true });
  }
});

test("cloneBaseCheckout refuses a directory isOurBaseDir rejects (no git call reaches it); a bad commit is a redacted result, never a throw", async () => {
  const { cloneBaseCheckout } = await import("./base-worktree.mjs");
  const { repo, base } = twoCommitRepo();
  const root = scratch("bw-clone-root-");
  try {
    const foreign = join(root, "not-a-base-dir");
    mkdirSync(foreign);
    const refused = cloneBaseCheckout(foreign, repo, base, root);
    assert.equal(refused.ok, false);
    assert.match(refused.detail, /not this project's base directory/);
    assert.ok(!existsSync(join(foreign, ".git")), "nothing was cloned into a foreign directory");
    const other = createBaseDir("/work/another", root);
    assert.equal(cloneBaseCheckout(other.path, repo, base, root).ok, false, "another project's base directory is refused too");

    const dir = createBaseDir(repo, root);
    const bad = cloneBaseCheckout(dir.path, repo, "0".repeat(40), root);
    assert.equal(bad.ok, false);
    assert.match(bad.detail, /checkout --detach 0{40} in the clone failed/);
    assert.ok(!bad.detail.includes(dir.path), `the absolute checkout path is redacted: ${bad.detail}`);
    const notRepo = scratch("bw-clone-norepo-");
    try {
      const d2 = createBaseDir(notRepo, root);
      const r2 = cloneBaseCheckout(d2.path, notRepo, base, root);
      assert.equal(r2.ok, false);
      assert.match(r2.detail, /rev-parse --show-toplevel failed/);
    } finally {
      rmSync(notRepo, { recursive: true, force: true });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(repo, { recursive: true, force: true });
  }
});

test("removeBaseCheckout: removes an own clone; unlinks a link at a well-shaped path without following it; refuses a foreign path", async () => {
  const { cloneBaseCheckout, removeBaseCheckout } = await import("./base-worktree.mjs");
  const { repo, base } = twoCommitRepo();
  const root = scratch("bw-clone-root-");
  try {
    const dir = createBaseDir(repo, root);
    assert.deepEqual(cloneBaseCheckout(dir.path, repo, base, root), { ok: true });
    assert.deepEqual(removeBaseCheckout(dir.path, repo, root), { ok: true, error: null });
    assert.ok(!existsSync(dir.path));
    assert.deepEqual(removeBaseCheckout(dir.path, repo, root), { ok: true, error: null }, "an already-absent clone is not a failure");

    const target = scratch("bw-clone-target-");
    writeFileSync(join(target, "keep.txt"), "k\n");
    const linkAt = `${dir.path.slice(0, -6)}Zz9Yy8`;
    symlinkSync(target, linkAt);
    assert.equal(removeBaseCheckout(linkAt, repo, root).ok, true);
    assert.ok(!existsSync(linkAt), "the link is gone");
    assert.equal(readFileSync(join(target, "keep.txt"), "utf8"), "k\n", "its target was never followed");
    rmSync(target, { recursive: true, force: true });

    const foreign = join(root, "elsewhere");
    mkdirSync(foreign);
    assert.deepEqual(removeBaseCheckout(foreign, repo, root), { ok: false, error: "not this project's base directory" });
    assert.ok(existsSync(foreign), "a foreign path is never touched");

    // A well-shaped path holding something the clear's rule leaves alone (a regular file, not a directory or a link): it
    // stays, and the result says so, never `ok` over a path that is still there.
    const fileAt = `${dir.path.slice(0, -6)}Ff7Gg6`;
    writeFileSync(fileAt, "not a checkout\n");
    assert.deepEqual(removeBaseCheckout(fileAt, repo, root), { ok: false, error: "the cloned base checkout could not be removed" });
    assert.ok(existsSync(fileAt), "the entry the rule skips is left in place");
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(repo, { recursive: true, force: true });
  }
});
