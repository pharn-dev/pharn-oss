#!/usr/bin/env node
// pharn/floor/fix-task.mjs — the fix task's CLI (7.29.0, CORE-534a): take a fix task in, bind it to a run, render the
// SPEC fragments a fix SPEC must hold, and check that a SPEC holds them. Every decision is fix-task-core.mjs's; this file
// reads and writes files and prints. Contract: pharn/pharn-contracts/fix-task.md.
//
// ITS CALLERS (7.35.0, CORE-655): `/pharn-loop --fix <task-file>` runs `--intake` at entry (before any model reads the
// task) and `--witness` after the snapshot (.claude/commands/pharn-loop-fix.md); `/pharn-spec --quick --model-approve`
// prints `--render` into the SPEC and runs `--check-spec` (Step 3's fix-task paragraph); loop-closeout.mjs
// `fixIncident` runs `--check-spec` again before it writes the `Pharn-Incident:` trailer. A person can still run it.
//
//   node pharn/floor/fix-task.mjs --intake
//     The task's PATH is read from `pharn/.run/fix-task/path.txt` (PATH_FILE) — written with the Write tool, so no path
//     is ever typed into a shell (the feature-name.mjs protocol). Its one line must be a repo-relative path (REPO_PATH_RE:
//     no absolute form, no `.`/`..` segment, no backslash, no control character); every component is lstat'ed with no
//     symlink, and the leaf must be a regular file of at most 64 KiB, lstat'ed, then read with O_NOFOLLOW. path.txt is
//     consumed whatever it held. On a checked task: its bytes go to `pharn/.run/fix-task/task.json` (STAGED) and the slug
//     candidate (fix-task-core.mjs slugOf) to `pharn/.run/feature-name/candidate.txt`, which `feature-name.mjs --fresh`
//     consumes unchanged; the line printed is `fix-task: OK incident=<id> candidate=<slug>`. A stale STAGED copy is
//     removed first, so a refused intake leaves none.
//   node pharn/floor/fix-task.mjs --witness --feature <name>
//     <name> must be the staged task's slug or that slug plus `-<n>`. Refuses when a witness already exists (never
//     overwrites) — except a retry of the same task (7.35.0): the witness checks, the staged bytes match its sha256 and
//     `pharn/features/<name>` does not exist yet, so the staged copy is consumed and the run is bound as before. Writes the copy to an exclusive temporary sibling, then `fix-witness.json`
//     `{schema: "fix-witness/1", incident, sha256}` (exclusive create), then renames the copy to `fix-task.json` and
//     removes STAGED. A witness that cannot be created (an overlapping run made one: `witness-exists`) or written
//     (removed again: `write-refused`) leaves the copy unchanged and STAGED in place. A crash between the witness and the
//     rename leaves a witness whose copy does not match: `--render` refuses it (`witness-mismatch` or `copy-unreadable`).
//   node pharn/floor/fix-task.mjs --render --feature <name>
//     Over the witnessed copy (fix-task-core.mjs readWitnessed: shape, sha256 and slug re-checked), print the Intent
//     fragment and the AC-1 line a fix SPEC holds verbatim (renderFragments), between fixed marker lines.
//   node pharn/floor/fix-task.mjs --check-spec --feature <name>
//     Does `pharn/features/<name>/SPEC.md` hold them: its `incident:` the witnessed id, the Intent fragment exactly once
//     (inside `## Intent`), and AC-1 the fixed line at `unit` or `integration` (checkSpecText)?
//
// Exit: 0 ok · 1 refused (each `fix-task: REFUSED <code>[ at <pointer>]`) · 2 unusable (usage, or PHARN's own state path
// is not a safe location) · 3 not a fix feature (--render: no witness; --check-spec: no witness AND no SPEC or a SPEC with
// no `incident:` line — an `incident:` line without a witness is 1, `no-witness`, and a SPEC that exists but is a link,
// not a regular file or over 4 MiB is 1, `spec-unreadable`).
//
// WRITES. Every write goes through a containment walk (stage-runtime.mjs containmentWalk: no symlink component under the
// project root), refuses an existing leaf that is not a regular file, and opens with O_NOFOLLOW, so a link planted at a
// path this CLI writes is refused, never followed. All of them are Bash-side writes under pharn/.run/, outside the write
// guards (L19), as every run-state CLI's are.
//
// TRUST (P2): the task is untrusted DATA. No task value is printed except by --render (inside the fence, and the checked
// id) and the checked id on the OK lines; a refusal names a code and a JSON pointer, never a value.

import "./runtime-floor.mjs";
import { constants, closeSync, lstatSync, mkdirSync, openSync, realpathSync, renameSync, unlinkSync, writeSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { FEATURE_SLUG_RE } from "./gate-run-core.mjs";
import { containmentWalk } from "./stage-runtime.mjs";
import { specAcceptanceCriteria, specAcceptanceCriteriaText, specBody, specIncident, specSectionLines } from "./spec-template-core.mjs";
import {
  MAX_TASK_BYTES,
  TASK_COPY,
  WITNESS_FILE,
  WITNESS_SCHEMA,
  checkSpecText,
  checkTaskBytes,
  isSlugOf,
  readRegular,
  readWitnessed,
  renderFragments,
  runDirOf,
  slugOf,
} from "./fix-task-core.mjs";

/** Where the model writes the task's path (the Write tool). */
export const PATH_FILE = "pharn/.run/fix-task/path.txt";
/** The checked task, staged between --intake and --witness. */
export const STAGED = "pharn/.run/fix-task/task.json";
/** feature-name.mjs's CANDIDATE_REL, written out (that CLI is not imported: no floor module imports a CLI). A test binds
 *  the two. */
export const CANDIDATE = "pharn/.run/feature-name/candidate.txt";
/** The operator's task path: repo-relative, segments of a closed alphabet, no `.`/`..` segment, at most 1024 characters. */
export const REPO_PATH_RE = /^(?!(?:[^/]*\/)*\.{1,2}(?:\/|$))[A-Za-z0-9._@+()[\]-]+(?:\/[A-Za-z0-9._@+()[\]-]+)*$/;
const MAX_PATH_CHARS = 1024;
const MAX_SPEC_BYTES = 4 * 1024 * 1024;

/** The codes --intake / --witness add to fix-task-core.mjs's REFUSAL_CODES and SPEC_CHECK_CODES. */
export const CLI_CODES = Object.freeze([
  "path-file-missing",
  "path-file-unsafe",
  "bad-task-path",
  "task-missing",
  "task-not-regular",
  "no-staged-task",
  "witness-exists",
  "feature-not-derived",
  "no-witness",
  "spec-unreadable",
  "write-refused",
]);

class Unusable extends Error {}

function out(line) {
  process.stdout.write(`${line}\n`);
}
const refused = (codes) => {
  for (const c of codes) out(`fix-task: REFUSED ${typeof c === "string" ? c : `${c.code}${c.pointer ? ` at ${c.pointer}` : ""}`}`);
  return 1;
};

/** Containment of `rel`'s PARENT directory under `root` (no symlink component), or throw Unusable. The leaf itself is
 *  judged by each caller with lstat: a link or non-regular file there is a refusal or a removal, never followed. */
function contained(root, rel) {
  const parent = dirname(join(root, rel));
  if (parent === root) return;
  const walk = containmentWalk(root, parent);
  if (!walk.ok) throw new Unusable(`unsafe-path — ${rel}: ${walk.reason}`);
}

/** lstat, null on ENOENT. */
function lstatOrNull(p) {
  try {
    return lstatSync(p);
  } catch (e) {
    if (e && e.code === "ENOENT") return null;
    throw e;
  }
}

/** Write `data` to `rel` under `root`: contained, an existing leaf must be a regular file, never through a link
 *  (O_NOFOLLOW), owner-only (mode 0o600); `exclusive` creates the leaf or fails (O_EXCL — `wx`). Returns false (refused)
 *  instead of following or replacing anything else. A write that fails after the open removes the file it was writing,
 *  so no partial file is left (a witness that cannot be written leaves no witness). `io.writeSync` is a test seam. */
function safeWrite(root, rel, data, { exclusive = false, io = {} } = {}) {
  contained(root, rel);
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  contained(root, rel);
  const abs = join(root, rel);
  const st = lstatOrNull(abs);
  if (st && (!st.isFile() || exclusive)) return false;
  const flags = constants.O_WRONLY | constants.O_CREAT | constants.O_NOFOLLOW | (exclusive ? constants.O_EXCL : constants.O_TRUNC);
  let fd;
  try {
    fd = openSync(abs, flags, 0o600);
  } catch {
    return false;
  }
  const wrote = writeAndClose(fd, data, io);
  if (!wrote) unlinkSync(abs);
  return wrote;
}

/** Write every byte of `data` to `fd` and close it: true when all bytes were written, false when a write threw or made
 *  no progress. A short write is continued, never taken as done (CodeRabbit, PR #512). */
function writeAndClose(fd, data, io) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, "utf8");
  const write = io.writeSync ?? writeSync;
  try {
    let off = 0;
    while (off < buf.length) {
      const n = write(fd, buf, off, buf.length - off);
      if (!(n > 0)) return false;
      off += n;
    }
    return true;
  } catch {
    return false;
  } finally {
    closeSync(fd);
  }
}

/** renameSync, false instead of a throw. */
function renameOrFalse(from, to) {
  try {
    renameSync(from, to);
    return true;
  } catch {
    return false;
  }
}

/** Remove `rel` when it is a regular file or a link (unlink never follows); absent is fine; anything else is Unusable. */
function removeLeaf(root, rel) {
  contained(root, rel);
  const st = lstatOrNull(join(root, rel));
  if (!st) return;
  if (st.isDirectory()) throw new Unusable(`unsafe-path — ${rel} is a directory`);
  unlinkSync(join(root, rel));
}

function intake(root) {
  removeLeaf(root, STAGED);
  contained(root, PATH_FILE);
  const pf = readRegular(join(root, PATH_FILE), 4096);
  if (pf.state === "absent") return refused(["path-file-missing"]);
  removeLeaf(root, PATH_FILE); // consumed whatever it held (a directory is left for a person: Unusable)
  if (pf.state !== "ok") return refused(["path-file-unsafe"]);
  let path;
  try {
    path = new TextDecoder("utf-8", { fatal: true }).decode(pf.buf);
  } catch {
    return refused(["bad-task-path"]);
  }
  if (path.endsWith("\n")) path = path.slice(0, -1);
  if (path.length === 0 || path.length > MAX_PATH_CHARS || !REPO_PATH_RE.test(path)) return refused(["bad-task-path"]);
  const walk = containmentWalk(root, join(root, path));
  if (!walk.ok) return refused(["task-not-regular"]);
  const t = readRegular(join(root, path), MAX_TASK_BYTES);
  if (t.state === "absent") return refused(["task-missing"]);
  if (t.state === "too-large") return refused([{ code: "too-large", pointer: "" }]);
  if (t.state !== "ok") return refused(["task-not-regular"]);
  const r = checkTaskBytes(t.buf);
  if (!r.ok) return refused(r.refusals);
  const slug = slugOf(r.task.incident);
  if (!safeWrite(root, STAGED, t.buf)) return refused(["write-refused"]);
  if (!safeWrite(root, CANDIDATE, `${slug}\n`)) {
    removeLeaf(root, STAGED);
    return refused(["write-refused"]);
  }
  out(`fix-task: OK incident=${r.task.incident} candidate=${slug}`);
  return 0;
}

/** 7.35.0 (CORE-655, CodeRabbit PR #530) — `<name>` already has a witness. A run that stopped before its feature
 *  directory existed (S15, S15b, an entry gate…) leaves its witness, and `feature-name.mjs --fresh` picks the same name
 *  on the retry. So the SAME task is a retry: the witness checks (readWitnessed `ok`), the staged bytes hash to its
 *  sha256 and `pharn/features/<name>` does not exist → the staged copy is consumed and the run is bound, exit 0. Any
 *  other case — another task, a bad witness, no staged copy, a feature directory — stays `witness-exists`. */
function retried(root, name) {
  const w = readWitnessed(root, name);
  const s = readRegular(join(root, STAGED), MAX_TASK_BYTES);
  contained(root, join("pharn", "features", name));
  const same = w.state === "ok" && s.state === "ok" && createHash("sha256").update(s.buf).digest("hex") === w.sha256;
  if (!same || lstatOrNull(join(root, "pharn", "features", name))) return refused(["witness-exists"]);
  removeLeaf(root, STAGED);
  out(`fix-task: WITNESSED incident=${w.incident} feature=${name}`);
  return 0;
}

function witness(root, name, io) {
  const dir = runDirOf(name);
  contained(root, join(dir, WITNESS_FILE));
  contained(root, STAGED);
  if (lstatOrNull(join(root, dir, WITNESS_FILE))) return retried(root, name);
  const s = readRegular(join(root, STAGED), MAX_TASK_BYTES);
  if (s.state === "absent") return refused(["no-staged-task"]);
  if (s.state !== "ok") return refused(["task-not-regular"]);
  const r = checkTaskBytes(s.buf);
  if (!r.ok) return refused(r.refusals);
  if (!isSlugOf(name, r.task.incident)) return refused(["feature-not-derived"]);
  // The copy goes to an exclusive temporary sibling first and is renamed into place only AFTER the witness exists, so a
  // witness that cannot be created (another --witness got there first) or written leaves the copy unchanged and STAGED in
  // place (CodeRabbit, PR #512).
  const tmp = join(dir, `${TASK_COPY}.${process.pid}.tmp`);
  removeLeaf(root, tmp);
  if (!safeWrite(root, tmp, s.buf, { exclusive: true, io })) return refused(["write-refused"]);
  (io.onStep ?? (() => {}))("witness-create");
  const w = JSON.stringify({ schema: WITNESS_SCHEMA, incident: r.task.incident, sha256: r.sha256 });
  if (!safeWrite(root, join(dir, WITNESS_FILE), `${w}\n`, { exclusive: true, io })) {
    removeLeaf(root, tmp);
    return refused([lstatOrNull(join(root, dir, WITNESS_FILE)) ? "witness-exists" : "write-refused"]);
  }
  // A rename that fails (fix-task.json a directory, say) rolls back this call's witness and temporary copy and keeps
  // STAGED, so a retry is not stopped by a witness with no copy (CodeRabbit, PR #512).
  if (!renameOrFalse(join(root, tmp), join(root, dir, TASK_COPY))) {
    removeLeaf(root, join(dir, WITNESS_FILE));
    removeLeaf(root, tmp);
    return refused(["write-refused"]);
  }
  // Remove STAGED only when it still holds the bytes this call consumed: an intake that staged another task meanwhile
  // keeps its file (CodeRabbit, PR #512).
  (io.onStep ?? (() => {}))("staged-remove");
  const again = readRegular(join(root, STAGED), MAX_TASK_BYTES);
  if (again.state === "ok" && createHash("sha256").update(again.buf).digest("hex") === r.sha256) removeLeaf(root, STAGED);
  out(`fix-task: WITNESSED incident=${r.task.incident} feature=${name}`);
  return 0;
}

function render(root, name) {
  const w = readWitnessed(root, name);
  if (w.state === "absent") {
    out(`fix-task: NONE — no witnessed fix task for ${name}`);
    return 3;
  }
  if (w.state !== "ok") return refused([w.code]);
  const { intent, ac1 } = renderFragments(w.task);
  out(`fix-task: RENDER incident=${w.incident}`);
  out("----- intent fragment: copy into ## Intent verbatim -----");
  out(intent);
  out("----- AC-1 line: the first criterion verbatim, then its verify line (unit or integration) -----");
  out(ac1);
  out("----- end -----");
  return 0;
}

function checkSpec(root, name) {
  const rel = join("pharn", "features", name, "SPEC.md");
  const sp = readRegular(join(root, rel), MAX_SPEC_BYTES);
  const w = readWitnessed(root, name);
  // A SPEC that exists but cannot be read safely (a link, not a regular file, over 4 MiB) is refused, never read as
  // "no incident line": the other readers of the line follow links and have no cap (GATE-2 review finding 5).
  if (sp.state !== "ok" && sp.state !== "absent") return refused(["spec-unreadable"]);
  const text = sp.state === "ok" ? sp.buf.toString("utf8") : null;
  const incident = text === null ? { present: false, valid: true, id: null } : specIncident(text);
  if (w.state === "absent") {
    if (incident.present) return refused(["no-witness"]);
    out(`fix-task: NONE — ${name} is not a fix feature (no witness, no incident line)`);
    return 3;
  }
  if (w.state !== "ok") return refused([w.code]);
  if (text === null) return refused(["spec-unreadable"]);
  const body = specBody(text);
  const levels = new Map(specAcceptanceCriteria(text).items.map((i) => [i.id, i.level]));
  const acItems = specAcceptanceCriteriaText(text).items.map((i) => ({ id: i.id, level: levels.get(i.id) ?? null, lines: i.lines }));
  const r = checkSpecText({ incident, body, intentLines: specSectionLines(text, "intent"), acItems, task: w.task });
  if (!r.ok) return refused(r.codes);
  out(`fix-task: SPEC-OK incident=${w.incident} feature=${name}`);
  return 0;
}

const USAGE = "usage: fix-task.mjs --intake | (--witness | --render | --check-spec) --feature <name>";

/** The CLI, testable: returns the exit code. `root` is the project root (the current directory); `io` is a test seam
 *  (`writeSync`, `onStep`) the command line never sets. */
export function main(argv, root = process.cwd(), io = {}) {
  const args = argv.slice(2);
  const mode = args[0];
  let real;
  try {
    real = realpathSync(root);
  } catch {
    out(`fix-task: UNUSABLE — the project root is not readable`);
    return 2;
  }
  try {
    if (mode === "--intake" && args.length === 1) return intake(real);
    if (["--witness", "--render", "--check-spec"].includes(mode) && args.length === 3 && args[1] === "--feature") {
      const name = args[2];
      if (!FEATURE_SLUG_RE.test(name)) {
        out(`fix-task: UNUSABLE — --feature must match ${FEATURE_SLUG_RE}`);
        return 2;
      }
      if (mode === "--witness") return witness(real, name, io);
      if (mode === "--render") return render(real, name);
      return checkSpec(real, name);
    }
    out(`fix-task: ${USAGE}`);
    return 2;
  } catch (e) {
    if (!(e instanceof Unusable)) throw e;
    out(`fix-task: UNUSABLE ${e.message}`);
    return 2;
  }
}

if (import.meta.main) process.exitCode = main(process.argv);
