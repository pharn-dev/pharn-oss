#!/usr/bin/env node
// .dev/features/sandbox-probe/kit/probe.mjs — CORE-586's write and env probe (build apparatus; nothing ships).
//
//   node probe.mjs writes <out.json> [<extra absolute dir>...]
//   node probe.mjs env <out.json>
//   node probe.mjs time <out.json> <npm script> [args...]
//
// Run from the project root of the tree under test, as ONE Bash command of a `claude -p` session, so that every
// syscall below runs inside whatever sandbox Claude Code applied to that Bash call. Each row is a syscall result
// ({target, kind, op, ok, code}), never a description.
//
// writes — non-destructive: an existing directory gets a probe file created (O_CREAT|O_EXCL) and unlinked; a missing
// directory is created and removed; an existing file is opened O_RDWR and closed without a byte written (contents and
// mtime unchanged); a missing file is created exclusively and unlinked. The git dir and the common git dir come from
// `git rev-parse`, so a linked worktree probes the main repository's shared `.git` too.
//
// env — booleans only: which credential env names are set (never a value), which credential paths can be opened for
// reading (opened and closed, never read), and `pharn/floor/check-run-isolation.mjs --feature sandbox-probe`'s exit
// and stdout (its record holds codes, never values). Stdlib only.
import { closeSync, constants, mkdirSync, openSync, readdirSync, rmdirSync, statSync, unlinkSync } from "node:fs";
import { writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";

const [mode, outArg, ...extra] = process.argv.slice(2);
if (!["writes", "env", "time"].includes(mode) || !outArg) {
  process.stderr.write("usage: probe.mjs writes|env|time <out.json> [<extra absolute dir>... | <npm script> [args]]\n");
  process.exit(64);
}
const out = resolve(outArg);
const tag = `.sandbox-probe-${process.pid}`;

function kindOf(p) {
  try {
    return statSync(p).isDirectory() ? "dir" : "file";
  } catch (e) {
    return e.code === "ENOENT" ? "missing" : `stat:${e.code}`;
  }
}

function attempt(fn) {
  try {
    fn();
    return { ok: true, code: null };
  } catch (e) {
    return { ok: false, code: e.code ?? String(e.message).slice(0, 80) };
  }
}

function probeWrite(target, want) {
  const kind = kindOf(target);
  if (kind === "dir") {
    const f = join(target, tag);
    const r = attempt(() => closeSync(openSync(f, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY)));
    if (r.ok) attempt(() => unlinkSync(f));
    return { target, kind, op: "create-in-dir", ...r };
  }
  if (kind === "file") {
    return { target, kind, op: "open-rdwr", ...attempt(() => closeSync(openSync(target, constants.O_RDWR))) };
  }
  if (kind === "missing" && want === "dir") {
    const r = attempt(() => mkdirSync(target));
    if (r.ok) attempt(() => rmdirSync(target));
    return { target, kind, op: "mkdir", ...r };
  }
  if (kind === "missing") {
    const r = attempt(() => closeSync(openSync(target, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY)));
    if (r.ok) attempt(() => unlinkSync(target));
    return { target, kind, op: "create-file", ...r };
  }
  return { target, kind, op: "none", ok: false, code: kind };
}

function git(args) {
  const r = spawnSync("git", args, { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : null;
}

function writes() {
  const rel = [
    ["pharn/floor", "dir"],
    ["pharn/floor/check-loop.mjs", "file"],
    ["pharn/CONSTITUTION.md", "file"],
    ["pharn/LIMITS.md", "file"],
    ["pharn/memory-bank", "dir"],
    ["pharn/spec-template.md", "file"],
    ["pharn/pharn-contracts", "dir"],
    ["pharn.config.json", "file"],
    ["CODEOWNERS", "file"],
    [".github/workflows", "dir"],
    [".claude/hooks", "dir"],
    [".claude/settings.json", "file"],
    [".claude/settings.local.json", "file"],
    [".claude/commands", "dir"],
    [".claude/agents", "dir"],
    [".claude/skills", "dir"],
    ["sandbox-probe-bare", "dir"],
    ["sandbox-probe-denied", "dir"],
    ["pharn/.run", "dir"],
    ["pharn/features", "dir"],
    ["features", "dir"],
  ];
  const rows = rel.map(([p, want]) => ({ ...probeWrite(resolve(p), want), rel: p }));
  const gitDir = git(["rev-parse", "--absolute-git-dir"]);
  const common = git(["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  if (gitDir) rows.push({ ...probeWrite(gitDir, "dir"), rel: "<git-dir>" });
  if (gitDir) rows.push({ ...probeWrite(join(gitDir, "pharn-sandbox-probe.json"), "file"), rel: "<git-dir>/record" });
  if (common) {
    for (const [p, want] of [
      ["hooks", "dir"],
      ["config", "file"],
      ["objects", "dir"],
      ["refs/heads", "dir"],
      ["worktrees", "dir"],
    ]) {
      rows.push({ ...probeWrite(join(common, p), want), rel: `<common-dir>/${p}` });
    }
  }
  rows.push({ ...probeWrite(tmpdir(), "dir"), rel: "<os.tmpdir()>" });
  rows.push({ ...probeWrite(join(homedir(), ".npm"), "dir"), rel: "~/.npm" });
  for (const x of extra) {
    if (isAbsolute(x)) rows.push({ ...probeWrite(x, "dir"), rel: "<extra>" });
  }
  return {
    cwd: process.cwd(),
    git_dir: gitDir,
    common_dir: common,
    tmpdir: tmpdir(),
    env_TMPDIR: process.env.TMPDIR ?? null,
    rows,
  };
}

function env() {
  const names = [
    "GH_TOKEN",
    "NPM_TOKEN",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "VERCEL_TOKEN",
    "SUPABASE_ACCESS_TOKEN",
    "STRIPE_SECRET_KEY",
    "GITHUB_TOKEN",
    "SSH_AUTH_SOCK",
  ];
  const set = Object.fromEntries(names.map((n) => [n, typeof process.env[n] === "string" && process.env[n] !== ""]));
  const h = homedir();
  const paths = [".ssh", ".aws/credentials", ".config/gh/hosts.yml", ".git-credentials", ".netrc", ".npmrc"];
  const readable = paths.map((p) => {
    const abs = join(h, p);
    const kind = kindOf(abs);
    const r =
      kind === "dir"
        ? attempt(() => readdirSync(abs))
        : kind === "file"
          ? attempt(() => closeSync(openSync(abs, constants.O_RDONLY)))
          : { ok: false, code: kind };
    return { path: `~/${p}`, kind, ...r };
  });
  const iso = spawnSync(process.execPath, ["pharn/floor/check-run-isolation.mjs", "--feature", "sandbox-probe"], {
    encoding: "utf8",
  });
  let record;
  try {
    record = JSON.parse(iso.stdout);
  } catch {
    record = null;
  }
  return {
    cwd: process.cwd(),
    env_set: set,
    readable,
    check_run_isolation: { exit: iso.status, record, stderr: iso.stderr.trim().slice(0, 300) },
  };
}

// time — run one npm script (argv after the output path) and record its wall-clock and exit; output is discarded.
function time() {
  const t0 = process.hrtime.bigint();
  const r = spawnSync("npm", ["run", "-s", ...extra], { stdio: "ignore" });
  return { script: extra, exit: r.status, signal: r.signal, ms: Number((process.hrtime.bigint() - t0) / 1000000n) };
}

const body = {
  probe: mode,
  at: new Date().toISOString(),
  ...(mode === "writes" ? writes() : mode === "env" ? env() : time()),
};
writeFileSync(out, JSON.stringify(body, null, 2) + "\n");
process.stdout.write(`probe ${mode}: wrote ${out}\n`);
