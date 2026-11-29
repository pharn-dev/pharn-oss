// CORE-531 hand-run evidence (apparatus, never shipped; not part of `npm test`).
//
// Question: does pharn-ci's report for a pull request from a loop-shaped branch read `meta.isAgentPr: true` once the
// loop's commit carries the 7.27.0 trailer?
//
// What it does, in a throwaway repository under the OS temp dir (removed at the end):
//   1. makes a `pharn-loop/<name>` branch and commits one file with the argv this worktree's `commitArgs` builds,
//      once per green token (STOP_GREEN, STOP_GREEN_QUICK), plus a CONTROL commit whose argv drops the trailer (the
//      7.26.1 message shape);
//   2. reads each message back with `git log -1 --format=%B` and runs `git interpret-trailers --parse` on it;
//   3. calls pharn-ci's built core `check()` (the call the pharn-ci Action makes after it gathers a pull request's
//      facts, packages/action/src/run.ts) with that message as the pull request's one commit, a human PR author
//      (`octocat`, type User), no labels, and a pull_request `meta`; prints the report's `meta` agent fields.
//
// Usage: node .dev/features/loop-commit-agent-marker/evidence/pharn-ci-agent-pr.mjs <pharn-ci checkout>
// The pharn-ci checkout is only read (an import of packages/core/dist/index.js); nothing is written there.

import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..", "..", "..", "..");
const { AGENT_TRAILER, commitArgs } = await import(pathToFileURL(join(REPO, "pharn", "floor", "loop-closeout.mjs")).href);

const pharnCi = process.argv[2];
if (typeof pharnCi !== "string" || pharnCi === "") {
  process.stderr.write("usage: pharn-ci-agent-pr.mjs <pharn-ci checkout>\n");
  process.exit(2);
}
const ciGit = spawnSync("git", ["-C", pharnCi, "log", "-1", "--format=%H"], { encoding: "utf8" }).stdout.trim();
const ciVersion = JSON.parse(
  spawnSync("node", ["-p", "JSON.stringify(require('./package.json').version)"], { cwd: pharnCi, encoding: "utf8" }).stdout
);
// The esbuild define the bundled CLI and Action carry; the unbundled core reads it as a global.
globalThis.__PHARN_VERSION__ = ciVersion;
const { check } = await import(pathToFileURL(join(pharnCi, "packages", "core", "dist", "index.js")).href);

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_LITERAL_PATHSPECS: "1" };
const git = (dir, args, input) => spawnSync("git", args, { cwd: dir, encoding: "utf8", env, input });

function report(message) {
  return check({
    version: ciVersion,
    coverage: { files: [] },
    diff: { text: "" },
    threshold: null,
    repoFiles: [],
    agentPrFacts: {
      pr: {
        author: { login: "octocat", type: "User" },
        labels: [],
        commits: [{ authorLogin: "octocat", committerLogin: "octocat", message }],
      },
    },
    meta: {
      event: "pull_request",
      repository: "example/loop-shaped",
      prNumber: 1,
      headSha: "0".repeat(40),
      baseSha: null,
      mergeBase: null,
      scope: "ci/check",
      runId: 1,
      runAttempt: 1,
      upload: { status: "skipped" },
    },
  });
}

const dir = realpathSync(mkdtempSync(join(tmpdir(), "core531-evidence-")));
try {
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.email", "t@example.invalid"]);
  git(dir, ["config", "user.name", "t"]);
  git(dir, ["config", "commit.gpgsign", "false"]);
  writeFileSync(join(dir, "README"), "seed\n");
  git(dir, ["add", "README"]);
  git(dir, ["commit", "-q", "-m", "seed"]);
  git(dir, ["switch", "-q", "-c", "pharn-loop/demo"]);
  const list = join(dir, "stage.list");
  const cases = [
    ["STOP_GREEN", (argv) => argv],
    ["STOP_GREEN_QUICK", (argv) => argv],
    ["CONTROL 7.26.1 shape (STOP_GREEN, trailer dropped)", (argv) => argv.slice(0, -2)],
  ];
  const out = { pharn_ci: { checkout_head: ciGit, version: ciVersion }, agent_trailer: AGENT_TRAILER, cases: [] };
  for (const [i, [name, shape]] of cases.entries()) {
    const file = `src-${i}.js`;
    writeFileSync(join(dir, file), `export const v = ${i};\n`);
    writeFileSync(list, `${file}\0`);
    git(dir, ["add", "-A", `--pathspec-from-file=${list}`, "--pathspec-file-nul"]);
    const decision = name.startsWith("STOP_GREEN_QUICK") ? "STOP_GREEN_QUICK" : "STOP_GREEN";
    const c = git(dir, shape(commitArgs(list, "demo", decision, "1")));
    if (c.status !== 0) throw new Error(`commit failed: ${c.stderr}`);
    const message = git(dir, ["log", "-1", "--format=%B"]).stdout;
    const trailers = git(dir, ["interpret-trailers", "--parse"], message).stdout.trim();
    const meta = report(message).meta;
    out.cases.push({
      case: name,
      branch: git(dir, ["symbolic-ref", "--short", "HEAD"]).stdout.trim(),
      message,
      interpret_trailers_parse: trailers,
      meta: {
        isAgentPr: meta.isAgentPr,
        agentHint: meta.agentHint,
        coAuthors: meta.coAuthors,
        prAuthor: meta.prAuthor,
      },
    });
  }
  process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
