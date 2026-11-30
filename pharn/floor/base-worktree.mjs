// pharn/floor/base-worktree.mjs — WHERE /pharn-regress's BASE checkout lives (regress-base-integrity, P2-D of the
// 2026-10-07 production-readiness audit). One axis (P3): this module changes when the placement, naming or clearing of
// the BASE worktree changes, never when a regress rule does. No CLI; stage-regress.mjs is its only caller.
//
// ===================================== THE RECORDED FAILURE (P7) =====================================
// Until 6.49.x the BASE worktree was `.pharn/pharn-regress/base` (the pre-7.0.0 path; migration note), NESTED inside the project. Node's module resolution
// walks every ancestor's `node_modules`, and npm's run-script prepends every ancestor's `node_modules/.bin` to PATH, so
// a base gate reached the HEAD tree's dependencies whenever the base did not shadow them — reproduced (audit fixture f6):
// with `--no-install`, the base `test` imported `<project>/node_modules/mydep` and the base `typecheck` ran
// `<project>/node_modules/.bin/mytool`. A dependency-induced regression was then red on BOTH sides and read
// `pre_existing`. The same walk reaches a package the HEAD tree added after a successful base install.
//
// =========================================== THE PLACEMENT ===========================================
// The checkout is a fresh `mkdtempSync` directory in the REAL temp root (`realpathSync(os.tmpdir())`), named
// `pharn-regress-base-<tag>-<6 random>` where `<tag>` is the first 12 hex of sha256(realpath of the invoking project).
// The tag binds a name to ONE project checkout, so the prefix clear below never touches another worktree's run (several
// linked worktrees of one repository share `git worktree list`). A temp root that sits inside the project (a TMPDIR
// pointing into it) would re-create the nesting, so it is refused (`placementError`), never used.
//
// THE CLEAR (`clearBaseWorktrees`), run at every fresh start and before every `worktree add`: (1) every REGISTERED
// worktree whose path is `<temp root>/<this project's prefix>*` is force-removed (`--force` twice: a kill mid-`add`
// leaves it git-locked, 6.23.0's A3/N7); (2) every entry of the temp root under this project's prefix is lstat'd — a
// symlink is unlinked, NEVER followed; a real directory owned by this uid is removed; anything else (another user's
// entry in a shared /tmp) is left alone; (3) the LEGACY nested path is cleared the same way an upgrade leftover was
// before; (4) `git worktree prune`. Every step is best-effort and never throws: an absent worktree is the normal case.
//
// RESUME (`isOurBaseDir`): the path is persisted in `pharn/.run/pharn-regress/stage.json`, which the write tools and Bash
// reach. A recorded path is used only if it is exactly `<temp root>/<this project's prefix><6 chars>`; anything else is
// `progress-malformed` to the caller, so a forged record cannot aim a removal at another directory.
//
// ================================ THE CLONE FALLBACK (7.32.0, CORE-616) ================================
// THE RECORDED FAILURE (P7): under Claude Code's Bash sandbox `<git-dir>/worktrees/` is refused, so `git worktree add`
// in the project's repository fails (`could not create directory of '.git/worktrees/…': Operation not permitted`, exit
// 128), and no `allowWrite` entry lifts it (`.dev/measurements/sandbox-probe-2026-11-29.md`, sessions G and G2). A regress
// that had to make its base checkout then stopped `unusable git-failed`. So when `worktree add` exits non-zero, the stage
// makes the checkout in a fresh directory from `createBaseDir` with `cloneBaseCheckout`: `git clone --shared
// --no-checkout` of the repository's TOP LEVEL, then a detached checkout of the base commit. That a local clone writes
// only its destination is git's behaviour, ADVISORY here: the tests check that the project's `.git/worktrees` gains
// nothing and, with an inherited `GIT_DIR`/`GIT_INDEX_FILE` naming the project, that its HEAD and index stay
// byte-identical — the clone's two git calls run without the repository-selecting variables (`gitInClone`), because
// with them the checkout rewrote the project's HEAD (PR #520 review). The branch is the exit status (P5) — git's stderr is never
// parsed — and a successful `add` takes today's path, byte for byte. The stage records which method made the checkout
// (stage-regress-core.mjs `BASE_CHECKOUTS`), and `removeBaseCheckout` removes a clone (it has no registration to remove).
//
// THE SAME TREE AT THE SAME PLACE. `git worktree add` run from the project checks out the commit's whole tree, the
// repository's top level, at the base directory, whatever subdirectory the project root is; the clone is taken from
// `git rev-parse --show-toplevel` for the same reason, so both methods put the same tracked tree at the base directory's
// root, where base-init runs the gates (`--cwd`). Neither moves to a project subdirectory: the stage runs its HEAD gates
// at the project root and its BASE gates at the checkout root, so it assumes, as before 7.32.0, that the project root is
// the repository's top level.
//
// BOUNDS OF A CLONE — what `worktree add` shared with the project and a clone does not, all ADVISORY:
// • Repository-local configuration is not carried: `.git/config` (a local `core.autocrlf`, or a `filter.*` such as an
//   LFS smudge configured only in the repository), `.git/info/attributes` and `.git/info/exclude`. Global and system
//   configuration apply to both.
// • The hooks that run differ: `worktree add` runs the project's post-checkout hook; the clone's checkout runs whatever
//   the user's `init.templateDir` put in the new `.git/hooks`. Both are the user's own configuration.
// • Submodules are not initialized, as with `worktree add`. LFS content resolves only as the global filter can from the
//   clone (unmeasured). A shallow source, or one that itself borrows objects through alternates, is unmeasured.
// • The sandbox refuses a file named `.gitmodules` anywhere (record question 2), so a base commit holding one fails its
//   checkout, as `worktree add` would.
// • The clone's `origin` is the project's path, so a base gate that fetches reads the project's repository.
// • `--shared` reads the project's objects in place for the checkout's lifetime; a `git gc --prune` that removes an object
//   only the base needs, during the run, is the one way it breaks (the base commit itself is reachable).
// • That a clone succeeds UNDER the sandbox is inferred from H2 (a scratch repository created and used under the temp
//   dir), not measured for `git clone --shared` itself; the tests simulate the refusal with an unwritable
//   `.git/worktrees` (the same git error, EACCES for EPERM).
//
// =============================================== BOUNDS ===============================================
// • ADVISORY, a tested structural property — not a floor primitive (P0): the HEAD tree is no longer an ancestor, so
//   Node/npm's ancestor walks cannot reach it. Still reachable, by design of those tools: an inherited NODE_PATH,
//   `$HOME/.node_modules` and global folders, and a `node_modules` in an ancestor of the temp root.
// • The path is ABSOLUTE and machine-local. It is handed to git and to run-gates.mjs `--cwd` as an argv element, never to
//   a shell or a renderer; a git error that quotes it is redacted (`redact`) before REGRESSION.md renders it (G10).
// • A hard kill leaves the directory and its registration behind until the next fresh start of the same project; an OS
//   temp sweep that deletes it first leaves a registration `git worktree prune` clears.
// • A RESUME checks the recorded path's shape, not that the directory still exists: a pause across a temp sweep or a
//   reboot ends in `child-refused` at the next base step, and a TMPDIR changed between invocations in
//   `progress-malformed`. Both stop; the remedy is a fresh run.

import { createHash } from "node:crypto";
import { lstatSync, mkdtempSync, readdirSync, realpathSync, rmSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { gitSync } from "./stage-runtime.mjs";

export const NAME_STEM = "pharn-regress-base-";
const SUFFIX_RE = /^[A-Za-z0-9]{6}$/;
export const REDACTED = "<base worktree>";

/** The real temp root, or null when it cannot be resolved. */
export function tempRoot() {
  try {
    return realpathSync(tmpdir());
  } catch {
    return null;
  }
}

/** The name prefix that binds a base checkout to ONE project checkout (its realpath). */
export function namePrefix(projectReal) {
  return `${NAME_STEM}${createHash("sha256").update(projectReal).digest("hex").slice(0, 12)}-`;
}

/** Why `root` cannot hold the base checkout of `projectReal`, or null. Equal, or inside the project, re-creates the
 *  nesting this module exists to remove. Pure. */
export function placementError(projectReal, root) {
  if (typeof root !== "string" || !isAbsolute(root)) return "the temp directory could not be resolved to an absolute path";
  const rel = relative(projectReal, root);
  // Outside means `..` itself or a path that starts with `../` — a sibling named `..foo` inside the project is INSIDE.
  const outside = rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);
  if (rel === "" || !outside) {
    return `the temp directory ${JSON.stringify(root)} is inside the project, so the base checkout would be nested in it again (set TMPDIR outside the project)`;
  }
  return null;
}

/** Create a fresh, empty base directory for this project. `{ok: true, path}` or `{ok: false, reason}`; never throws. */
export function createBaseDir(projectReal, root = tempRoot()) {
  const why = placementError(projectReal, root);
  if (why !== null) return { ok: false, reason: why };
  try {
    return { ok: true, path: mkdtempSync(join(root, namePrefix(projectReal))) };
  } catch (e) {
    return { ok: false, reason: `could not create a directory in ${JSON.stringify(root)}: ${e && e.code ? e.code : "error"}` };
  }
}

/** Is `p` exactly a base directory this module would create for this project? Pure over its inputs. */
export function isOurBaseDir(p, projectReal, root = tempRoot()) {
  if (typeof p !== "string" || root === null || !isAbsolute(p)) return false;
  if (dirname(p) !== root) return false;
  const name = basename(p);
  const prefix = namePrefix(projectReal);
  return name.startsWith(prefix) && SUFFIX_RE.test(name.slice(prefix.length));
}

/** `p` relative to the base checkout of `projectReal` it lies in, or `p` unchanged (7.17.0, regress-per-test-product).
 *  A reporter run in the BASE checkout names its test files absolutely (vitest, Jest, Playwright), under
 *  `<temp root>/<this project's prefix><6 chars>/`, so a per-test record from that side would never share an id with the
 *  HEAD side's. When `p` is `<root>/<name>/<rest>` and `<root>/<name>` is exactly a directory this module would create
 *  for this project (`isOurBaseDir`), the answer is `<rest>`. Pure string membership — the directory need not exist any
 *  more (a retained BASE side's checkout is gone by the time its evidence is read). Anything else, a relative path
 *  included, is returned as given. Bound: a TMPDIR changed between the base run and the read leaves `p` absolute. */
export function baseCheckoutRelative(p, projectReal, root = tempRoot()) {
  if (typeof p !== "string" || root === null || !isAbsolute(p)) return p;
  const prefix = root.endsWith(sep) ? root : root + sep;
  if (!p.startsWith(prefix)) return p;
  const rest = p.slice(prefix.length);
  const cut = rest.indexOf(sep);
  if (cut <= 0 || cut === rest.length - 1) return p;
  return isOurBaseDir(join(root, rest.slice(0, cut)), projectReal, root) ? rest.slice(cut + 1) : p;
}

/** The registered worktree paths (`git worktree list --porcelain`), or [] when git cannot list them. */
function registeredWorktrees() {
  const r = gitSync(["worktree", "list", "--porcelain"]);
  if (!r.ok) return [];
  return r.stdout
    .split(/\r?\n/)
    .filter((l) => l.startsWith("worktree "))
    .map((l) => l.slice("worktree ".length));
}

/** Remove ONE temp-root entry under this project's prefix: unlink a link, remove an own real directory, skip the rest. */
function removeEntry(path) {
  try {
    const st = lstatSync(path);
    if (st.isSymbolicLink()) return unlinkSync(path);
    if (!st.isDirectory()) return undefined;
    if (typeof process.getuid === "function" && st.uid !== process.getuid()) return undefined;
    rmSync(path, { recursive: true, force: true });
  } catch {
    /* best-effort: a foreign or vanished entry is not this stage's to fail on */
  }
  return undefined;
}

/** Clear every base checkout of THIS project (registered or not) plus the legacy nested path. Never throws. */
export function clearBaseWorktrees(projectReal, legacyRel, root = tempRoot()) {
  if (root !== null) {
    const prefix = namePrefix(projectReal);
    for (const wt of registeredWorktrees()) {
      if (dirname(wt) === root && basename(wt).startsWith(prefix)) gitSync(["worktree", "remove", "--force", "--force", wt]);
    }
    let names;
    try {
      names = readdirSync(root);
    } catch {
      names = [];
    }
    for (const n of names) if (n.startsWith(prefix)) removeEntry(join(root, n));
  }
  if (typeof legacyRel === "string" && legacyRel.length > 0) {
    gitSync(["worktree", "remove", "--force", "--force", legacyRel]);
    try {
      rmSync(legacyRel, { recursive: true, force: true });
    } catch {
      /* best-effort */
    }
  }
  gitSync(["worktree", "prune"]);
}

/** The variables that select a repository, its index or its objects, and so override `-C`'s discovery (git's own
 *  documentation). A stage started from inside a git hook inherits them; with `GIT_DIR` naming the project, the clone's
 *  `checkout --detach` rewrote the PROJECT's HEAD (measured: `base-worktree.test.mjs`, PR #520 review). The clone's two
 *  calls run without them, so they act on the clone alone. */
const REPO_SELECTING_ENV = Object.freeze([
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_INDEX_FILE",
  "GIT_COMMON_DIR",
  "GIT_OBJECT_DIRECTORY",
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_PREFIX",
]);

/** `gitSync` for a git call on the clone, with REPO_SELECTING_ENV absent from the environment it inherits. It goes through
 *  `gitSync` itself (its spawn, ceiling and failure detail — the one git spawn `stage-runtime.test.mjs`'s ★ GIT CEILING
 *  lists for it), so the variables are removed from `process.env` for the synchronous call and restored after it; no
 *  other code runs in between. */
function gitInClone(args) {
  const saved = [];
  for (const k of REPO_SELECTING_ENV) {
    if (Object.hasOwn(process.env, k)) {
      saved.push([k, process.env[k]]);
      delete process.env[k];
    }
  }
  try {
    return gitSync(args);
  } finally {
    for (const [k, v] of saved) process.env[k] = v;
  }
}

/** Make the base checkout at `dir` by cloning (7.32.0, CORE-616): `git clone --shared --no-checkout` of the repository's
 *  top level (`git -C <projectReal> rev-parse --show-toplevel`), then a detached checkout of `sha`. `dir` must be exactly
 *  a directory `createBaseDir` makes for this project (`isOurBaseDir`), else nothing runs. `{ok: true}` or
 *  `{ok: false, detail}`, the detail built from `gitFailureDetail` and redacted (`redact`); never throws. Every value
 *  reaches git as an argv element, never a shell. */
export function cloneBaseCheckout(dir, projectReal, sha, root = tempRoot()) {
  if (!isOurBaseDir(dir, projectReal, root)) return { ok: false, detail: "the clone target is not this project's base directory" };
  const top = gitSync(["-C", projectReal, "rev-parse", "--show-toplevel"]);
  if (!top.ok) return { ok: false, detail: redact(`git rev-parse --show-toplevel failed: ${top.detail}`, dir) };
  const source = top.stdout.replace(/\r?\n$/, "");
  const cl = gitInClone(["clone", "--shared", "--no-checkout", "--quiet", "--", source, dir]);
  if (!cl.ok) return { ok: false, detail: redact(`git clone --shared --no-checkout failed: ${cl.detail}`, dir) };
  const co = gitInClone(["-C", dir, "checkout", "--detach", "--quiet", sha]);
  if (!co.ok) return { ok: false, detail: redact(`git checkout --detach ${sha} in the clone failed: ${co.detail}`, dir) };
  return { ok: true };
}

/** Remove a cloned base checkout (7.32.0). A path `isOurBaseDir` rejects is refused, never touched; otherwise the clear's
 *  own rule (`removeEntry`: a link is unlinked, never followed; only a real directory this uid owns is removed). `ok` is
 *  "nothing is left at the path" (lstat). Never throws. */
export function removeBaseCheckout(path, projectReal, root = tempRoot()) {
  if (!isOurBaseDir(path, projectReal, root)) return { ok: false, error: "not this project's base directory" };
  removeEntry(path);
  try {
    lstatSync(path);
  } catch (e) {
    if (e && e.code === "ENOENT") return { ok: true, error: null };
  }
  return { ok: false, error: "the cloned base checkout could not be removed" };
}

/** Replace every spelling of the base path in `text` (its realpath, and the unresolved temp root form) with REDACTED. */
export function redact(text, p) {
  if (typeof text !== "string" || typeof p !== "string" || p.length === 0) return text;
  let out = text.split(p).join(REDACTED);
  const raw = tmpdir();
  const root = tempRoot();
  if (root !== null && raw !== root && p.startsWith(root + sep)) out = out.split(join(raw, p.slice(root.length + 1))).join(REDACTED);
  return out;
}
