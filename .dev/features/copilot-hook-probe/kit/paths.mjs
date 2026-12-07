// CORE-630 kit: where the runs live and where the PHARN checkout under test is. Added when the kit was
// committed; the as-run kit kept its runs beside the kit folder and held the checkout path as a constant.
//
// Why a refusal and not a default: every condition writes a harness-discovered file (`.claude/settings.json`,
// `.github/hooks/*.json`) into a scratch repository below the runs root. With the root beside the kit, a run
// from a checkout of pharn-oss would create those files inside pharn-oss, where Claude Code and Copilot CLI
// find them (lessons-learned L70). So the root must be named, and must lie outside every git repository.
import fs from "node:fs";
import path from "node:path";

// The nearest directory at or above `p` that holds an entry named `.git`, or null. A linked worktree has a
// `.git` FILE, a submodule too, so the entry's type is not read. `p` need not exist: the walk starts at its
// nearest existing ancestor, resolved through symlinks. Not seen: a bare repository, and a repository named
// only by the GIT_DIR / GIT_WORK_TREE environment variables.
export function gitRootAbove(p) {
  let dir = path.resolve(p);
  while (!fs.existsSync(dir)) {
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
  dir = fs.realpathSync(dir);
  for (;;) {
    try {
      fs.lstatSync(path.join(dir, ".git"));
      return dir;
    } catch (e) {
      if (e.code !== "ENOENT" && e.code !== "ENOTDIR") throw e;
    }
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

export function runsRoot(env = process.env) {
  const v = env.PROBE_ROOT;
  if (!v) throw new Error("PROBE_ROOT is not set: name an absolute folder outside every git repository for the runs");
  if (!path.isAbsolute(v)) throw new Error("PROBE_ROOT must be an absolute path");
  const repo = gitRootAbove(v);
  if (repo) throw new Error(`PROBE_ROOT lies inside a git repository (${repo}): the scratch repositories would be discovered there`);
  return path.resolve(v);
}

export function pharnSrc(env = process.env) {
  const v = env.PHARN_SRC;
  if (!v) throw new Error("PHARN_SRC is not set: name the absolute path of the pharn-oss checkout the E conditions clone");
  if (!path.isAbsolute(v)) throw new Error("PHARN_SRC must be an absolute path");
  return path.resolve(v);
}

// For a script's top level: the value, or one `refused:` line on stderr and exit 2 (run.mjs's own refusal code).
export function orRefuse(fn) {
  try {
    return fn();
  } catch (e) {
    console.error("refused: " + e.message);
    process.exit(2);
  }
}
