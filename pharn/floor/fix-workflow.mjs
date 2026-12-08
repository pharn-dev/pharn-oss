#!/usr/bin/env node
// pharn/floor/fix-workflow.mjs — the CLI the fix workflow template calls (7.34.0, CORE-537 fix-workflow). The template is
// `pharn/floor/fix-workflow.yml`; a team copies it into `.github/workflows/` by hand (pharn-cli never writes there). Each
// mode is one job's step, and the three modes change together, for one reason: the template's job contract (what job
// `fetch` hands job `fix`, and what job `fix` hands job `publish`). That is why they share a file (P3).
//
//   node pharn/floor/fix-workflow.mjs --fetch --out <abs dir>                       (job `fetch`, no model)
//   node pharn/floor/fix-workflow.mjs --handoff --out <abs dir>                     (job `fix`, after the loop)
//   node pharn/floor/fix-workflow.mjs --publish --from <abs dir> --worktree <abs dir>   (job `publish`, no model)
//
// ================================ WHY (P7 — the trigger) ================================
// No dogfood failure: epic CORE-492's goal and the delegated owner decisions in
// .dev/features/fix-entry-decision/DECISION.md — D5 (a fix run approves its own SPEC; the human gate is the draft pull
// request) and C2 (in GitHub Actions the loop's isolation check does not see the job token, so "the model never held a
// push token" must be the WORKFLOW's property). This CLI is the part of that workflow that is code.
//
// ================================ --fetch ================================
// Inputs come from the environment the template sets: PHARN_INCIDENT (the dispatch input, through `env:` only),
// PHARN_DEFAULT_BRANCH, GITHUB_REF, GITHUB_SHA, GITHUB_REPOSITORY and the runner's ACTIONS_ID_TOKEN_REQUEST_URL /
// ACTIONS_ID_TOKEN_REQUEST_TOKEN. In this order, stopping at the first refusal:
//  1. NO NETWORK YET: the id against INCIDENT_ID_RE (`bad-incident`); GITHUB_REF equal to refs/heads/<default branch>
//     (`not-default-branch`); GITHUB_SHA in SHA_RE and GITHUB_REPOSITORY in the task schema's repository grammar
//     (`bad-environment`); both OIDC variables set (`no-oidc`).
//  2. `git ls-remote --heads origin`: a head the loop could have pushed for this incident — `pharn-loop/<slug>`,
//     `pharn-loop/<slug>-<n>`, or the same for a `<slug>-<n>` feature, judged by fix-task-core.mjs `slugOf`/`isSlugOf`
//     and closeout-names-core.mjs `isLoopBranchOf`, never a re-typed string — refuses `already-published`. With the template's
//     concurrency group this makes a queued second dispatch stop here once the first has pushed, before any model runs;
//     a first run that ended blocked pushed nothing, so a later dispatch retries. A failed ls-remote refuses
//     `remote-unreadable` (fail-closed). BOUND: the `-<n>` forms also match another incident whose id is this one plus
//     `-<digits>` (`abc` and `abc-2`); that is a refusal, the safe direction.
//  3. The OIDC token for audience `pharn.dev` (pharn-ci's audience), masked with `::add-mask::`; a token outside the JWT
//     alphabet is `oidc-failed`, so it can never inject a workflow command.
//  4. `GET https://pharn.dev/api/v1/fix-tasks/<id>` with `Authorization: Bearer <token>`, no redirect, a timeout, at most
//     MAX_TASK_BYTES read (`fetch-failed`, `too-large`). ASSUMPTION (pharn-app CORE-508 is not built): the route answers
//     200 with the fix-task/1 document as its body. Another shape is refused as `task-invalid`, never loosened.
//  5. fix-task-core.mjs `checkTaskBytes` (`task-invalid`, with the core's code and pointer); the task's incident equal to
//     the input (`incident-mismatch`); its repository equal to GITHUB_REPOSITORY, ASCII case ignored
//     (`repository-mismatch`).
//  6. Writes <out>/task.json (the exact bytes) and <out>/build-ref.json — {schema, incident, ref, sha,
//     production_commit}: the ref and commit every job builds on, beside the task's production commit (DECISION.md R4:
//     the loop builds on that checkout, never on the production commit) — each by exclusive create (`write-refused`).
//
// ================================ --handoff ================================
// Finds the one pharn/.run/pharn-loop/<name>/closeout.json the loop's closeout wrote (<name> in FEATURE_SLUG_RE; read
// with O_NOFOLLOW, a regular file of at most CLOSEOUT_MAX bytes). None, or a document that is not `exit 0` +
// `committed <branch>`, is exit 3 `nothing-to-publish` (a blocked run). Two is `closeout-ambiguous`; a document outside
// the closeout shape is `closeout-malformed`. The document's feature must be the slug of PHARN_INCIDENT (the dispatch
// input, which the template passes to this step and to --publish), suffix form included, by fix-task-core.mjs
// `isSlugOf` (`not-this-incident`): so the branch published is one job `fetch`'s existing-branch check of a later
// dispatch finds, never a name the model chose. The run's isolation witness beside it, isolation.json (a regular file of at
// most WITNESS_MAX bytes), is carried too, because loop-publish's check-loop-record.mjs compares the committed record's
// `isolation` line to it (`witness-unreadable`; measured: without it the end-to-end case REDs ISOLATION_UNWITNESSED).
// Then `git bundle create <out>/branch.bundle refs/heads/<branch> ^<GITHUB_SHA>` (`bundle-failed`) and copies of the two
// documents' bytes to <out>/closeout.json and <out>/isolation.json. Its output is UNTRUSTED to job `publish`: the model
// ran in this job and could have changed these copies, the branch and the documents.
//
// ================================ --publish ================================
// Runs from job `publish`'s own checkout of the default branch. Re-reads <from>/closeout.json with the same checks
// (the incident's slug included, from this step's own PHARN_INCIDENT),
// refuses when refs/heads/<branch> already exists (`branch-exists`), fetches the bundle into that one ref
// (`bundle-unreadable`), adds <worktree> on the branch (`worktree-exists`, `worktree-failed`), places the two documents
// in <worktree>/pharn/.run/pharn-loop/<name>/ through a containment walk (`closeout-place-failed`), and spawns
// THIS checkout's loop-publish.mjs with the worktree as its cwd, exiting with its status (0 / 2 / 3 / 4). loop-publish
// re-checks the document, the branch and the committed LOOP.md, and runs check-loop-record.mjs from beside itself, so
// the floor that judges the model's branch is the default branch's, never the branch's own. Every git child here and in
// loop-publish runs with core.hooksPath=/dev/null (GIT_CONFIG_COUNT) and GIT_LFS_SKIP_SMUDGE=1, so neither a hook nor
// the git-lfs filter runs during the checkout or the push. BOUND: another filter driver the runner configured globally
// would still run (a branch can select a filter in .gitattributes but cannot define one); GitHub's images configure
// only git-lfs.
//
// ================================ EXIT CODES ================================
// 0 ok · 2 refused (one `fix-workflow: REFUSED <code>` line on stderr, then a detail) · 3 nothing to publish
// (--handoff) · --publish passes loop-publish's status through · anything else (1 included) a crash.
//
// ================================ BOUNDS (P0) ================================
// • FLOOR (tested code over regex, equality and membership): the --fetch order above (no network call before the four
//   local checks; the suite counts the git and fetch calls), the published-branch membership, the closeout shape.
// • AGREEMENT, NEVER PROVENANCE (L43): the bundle and the document come from the model's job; they can agree and still
//   be the model's choice. The person who reviews the draft is the gate.
// • ADVISORY: that the template runs these steps in this order (GitHub runs the file; the template's text is pinned by
//   fix-workflow.test.mjs); that pharn.dev and the OIDC endpoint behave as assumed; that the live dispatch ends in a
//   draft pull request — UNMEASURED until pharn-app CORE-508 serves the route and `/pharn-loop --fix` is wired
//   (CORE-655); CORE-536 makes the first headless run.
//
// NON-LLM. Node stdlib + floor modules. TRUST (P2): the dispatch input, the task, pharn.dev's response and the handoff are
// untrusted DATA. Only the checked id, the default ref, SHAs, grammar-checked branch names and closed codes are printed
// or reach an argv; refusal details quote through quote-core.mjs `shown` (total, L62); the task is never printed.

import "./runtime-floor.mjs";
import { closeSync, constants, lstatSync, mkdirSync, openSync, readdirSync, writeSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FEATURE_SLUG_RE, SHA_RE } from "./gate-run-core.mjs";
import { INCIDENT_ID_RE, MAX_TASK_BYTES, checkTaskBytes, isSlugOf, readRegular, slugOf } from "./fix-task-core.mjs";
import { SCHEMA as CLOSEOUT_SCHEMA, closeoutDocPath, isLoopBranchOf } from "./closeout-names-core.mjs";
import { containmentWalk } from "./stage-runtime.mjs";
import { shown } from "./quote-core.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

/** The publish step this CLI hands the worktree to: THIS checkout's copy, never the branch's. */
export const LOOP_PUBLISH = join(HERE, "loop-publish.mjs");

/** pharn.dev, the fix-task route and the OIDC audience (pharn-ci's). */
export const API_ORIGIN = "https://pharn.dev";
export const TASK_ROUTE = "/api/v1/fix-tasks/";
export const AUDIENCE = "pharn.dev";

/** The repository grammar of fix-task.v1.json `repository`, the form GITHUB_REPOSITORY takes. */
export const REPOSITORY_RE = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
/** An OIDC token is a JWT: three base64url segments. Anything else is refused before it is masked or sent. */
export const TOKEN_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
/** The prefix every loop branch carries (closeout-names-core.mjs isLoopBranchOf). */
export const LOOP_BRANCH_PREFIX = "pharn-loop/";

/** The most bytes of a closeout document read — loop-publish.mjs DOC_MAX, written out (no floor module imports a CLI);
 *  a test binds the two. */
export const CLOSEOUT_MAX = 65536;
/** The most bytes of the isolation witness — check-loop-record.mjs's cap, written out; a test binds the two. */
export const WITNESS_MAX = 4096;
/** The most bytes of the OIDC endpoint's JSON answer read. */
export const OIDC_MAX = 16384;
export const HTTP_TIMEOUT_MS = 30_000;
export const GIT_TIMEOUT_MS = 120_000;

export const TASK_FILE = "task.json";
export const BUILD_REF_FILE = "build-ref.json";
export const BUNDLE_FILE = "branch.bundle";
export const CLOSEOUT_FILE = "closeout.json";
export const WITNESS_FILE = "isolation.json";
export const BUILD_REF_SCHEMA = "pharn-fix-build-ref/1";

export const EXIT = Object.freeze({ OK: 0, REFUSED: 2, NOTHING: 3 });

/** Every refusal, a closed set. */
export const REFUSALS = Object.freeze([
  "usage",
  "bad-incident",
  "not-default-branch",
  "bad-environment",
  "no-oidc",
  "remote-unreadable",
  "already-published",
  "oidc-failed",
  "fetch-failed",
  "too-large",
  "task-invalid",
  "incident-mismatch",
  "repository-mismatch",
  "write-refused",
  "nothing-to-publish",
  "closeout-ambiguous",
  "closeout-malformed",
  "not-this-incident",
  "witness-unreadable",
  "bundle-failed",
  "branch-exists",
  "bundle-unreadable",
  "worktree-exists",
  "worktree-failed",
  "closeout-place-failed",
]);

/** The git configuration every git child of --publish (and of loop-publish, which inherits it) runs under: no hook, no
 *  git-lfs smudge. GIT_CONFIG_COUNT is git's own environment form of `-c`. */
export const HOOKLESS_ENV = Object.freeze({
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "core.hooksPath",
  GIT_CONFIG_VALUE_0: "/dev/null",
  GIT_LFS_SKIP_SMUDGE: "1",
  GIT_TERMINAL_PROMPT: "0",
});

const refuse = (code, detail = "") => {
  if (!REFUSALS.includes(code)) throw new Error(`internal: ${code} is not a REFUSALS member`);
  return { exit: code === "nothing-to-publish" ? EXIT.NOTHING : EXIT.REFUSED, refusal: code, detail };
};
const done = (lines = []) => ({ exit: EXIT.OK, refusal: null, detail: "", lines });

// ── argv ─────────────────────────────────────────────────────────────────────────────────────────────────────

const MODE_FLAGS = Object.freeze({ "--fetch": ["--out"], "--handoff": ["--out"], "--publish": ["--from", "--worktree"] });

/** Exactly one mode flag and its path options, each once, each an absolute path with no NUL. */
export function parseArgs(argv) {
  const bad = { ok: false };
  if (!Array.isArray(argv) || argv.length === 0) return bad;
  const [mode, ...rest] = argv;
  if (!Object.hasOwn(MODE_FLAGS, mode)) return bad;
  const want = MODE_FLAGS[mode];
  if (rest.length !== want.length * 2) return bad;
  const opts = {};
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]];
    if (!want.includes(flag) || Object.hasOwn(opts, flag)) return bad;
    if (typeof value !== "string" || value === "" || value.includes("\0") || !isAbsolute(value)) return bad;
    opts[flag] = value;
  }
  return { ok: true, mode: mode.slice(2), out: opts["--out"], from: opts["--from"], worktree: opts["--worktree"] };
}

// ── --fetch ──────────────────────────────────────────────────────────────────────────────────────────────────

const envStr = (env, k) => (env !== null && typeof env === "object" && Object.hasOwn(env, k) && typeof env[k] === "string" ? env[k] : null);
/** The checked incident id from PHARN_INCIDENT, or null. */
const incidentOf = (env) => {
  const id = envStr(env, "PHARN_INCIDENT");
  return id !== null && INCIDENT_ID_RE.test(id) ? id : null;
};

/** The four checks that run before any network call. */
export function preflight(env) {
  const id = envStr(env, "PHARN_INCIDENT");
  if (id === null || !INCIDENT_ID_RE.test(id)) return refuse("bad-incident", "the incident id is not ^[A-Za-z0-9_-]{1,64}$");
  const def = envStr(env, "PHARN_DEFAULT_BRANCH");
  const ref = envStr(env, "GITHUB_REF");
  if (def === null || def === "" || def.includes("\0") || ref !== `refs/heads/${def}`)
    return refuse("not-default-branch", `the workflow runs only on the default branch; this run is on ${shown(ref)}`);
  const sha = envStr(env, "GITHUB_SHA");
  const repository = envStr(env, "GITHUB_REPOSITORY");
  if (sha === null || !SHA_RE.test(sha) || repository === null || !REPOSITORY_RE.test(repository))
    return refuse("bad-environment", "GITHUB_SHA or GITHUB_REPOSITORY is missing or outside its grammar");
  const oidcUrl = envStr(env, "ACTIONS_ID_TOKEN_REQUEST_URL");
  const oidcToken = envStr(env, "ACTIONS_ID_TOKEN_REQUEST_TOKEN");
  if (!oidcUrl || !oidcToken) return refuse("no-oidc", "no OIDC token can be requested: the job needs `permissions: id-token: write`");
  return { ok: true, id, ref, sha, repository, oidcUrl, oidcToken };
}

/** Is `branch` one the loop could have pushed for incident `id`? `pharn-loop/<slug>[-<n>]` (isLoopBranchOf over the
 *  slug), or `pharn-loop/<slug>-<m>[-<n>]` where `<slug>-<m>` is the feature-name suffix form (isSlugOf). */
export function isFixBranchOf(id, branch) {
  if (typeof branch !== "string" || !branch.startsWith(LOOP_BRANCH_PREFIX)) return false;
  const slug = slugOf(id);
  if (isLoopBranchOf(slug, branch)) return true;
  const name = branch.slice(LOOP_BRANCH_PREFIX.length);
  if (isSlugOf(name, id)) return true;
  const m = /^(.+)-(\d+)$/.exec(name);
  return m !== null && isSlugOf(m[1], id) && isLoopBranchOf(m[1], branch);
}

/** The heads in `git ls-remote --heads` output that are this incident's loop branches. */
export function publishedBranches(stdout, id) {
  const out = [];
  for (const line of String(stdout).split("\n")) {
    const m = /^[0-9a-f]{40,64}\trefs\/heads\/(.+)$/.exec(line);
    if (m !== null && isFixBranchOf(id, m[1])) out.push(m[1]);
  }
  return out;
}

/** Read a response body, at most `cap` bytes. null when it is longer. */
async function readCapped(res, cap) {
  if (res.body === null || res.body === undefined) {
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > cap ? null : buf;
  }
  const reader = res.body.getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done: end, value } = await reader.read();
    if (end) break;
    n += value.length;
    if (n > cap) {
      await reader.cancel().catch(() => {});
      return null;
    }
    parts.push(Buffer.from(value));
  }
  return Buffer.concat(parts);
}

/** Create a file that must not exist yet, never through a link. */
function writeExclusive(path, data) {
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
  try {
    writeSync(fd, data);
  } finally {
    closeSync(fd);
  }
}

const defaultGit =
  (cwd) =>
  (args, { env = {} } = {}) => {
    const r = spawnSync("git", args, {
      cwd,
      encoding: "utf8",
      timeout: GIT_TIMEOUT_MS,
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, ...HOOKLESS_ENV, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { status: typeof r.status === "number" ? r.status : null, stdout: r.stdout || "", stderr: r.stderr || "" };
  };

/** The --fetch mode. `fetchImpl` and `git` are injected by the tests, which count their calls. */
export async function fetchTask({ env = process.env, out, fetchImpl = globalThis.fetch, git = defaultGit(process.cwd()) } = {}) {
  const pre = preflight(env);
  if (!pre.ok) return pre;
  const ls = git(["ls-remote", "--heads", "origin"]);
  if (ls.status !== 0) return refuse("remote-unreadable", `git ls-remote exited ${shown(ls.status)}`);
  const found = publishedBranches(ls.stdout, pre.id);
  if (found.length > 0)
    return refuse(
      "already-published",
      `origin already has ${found.map(shown).join(", ")} for this incident; a run for it published before`
    );

  let token;
  try {
    const url = new URL(pre.oidcUrl);
    url.searchParams.set("audience", AUDIENCE);
    const res = await fetchImpl(url.href, {
      headers: { Authorization: `bearer ${pre.oidcToken}`, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    });
    if (res.status !== 200) return refuse("oidc-failed", `the OIDC endpoint answered ${shown(res.status)}`);
    const buf = await readCapped(res, OIDC_MAX);
    const value = buf === null ? null : JSON.parse(buf.toString("utf8"));
    token = value !== null && typeof value === "object" && Object.hasOwn(value, "value") ? value.value : null;
  } catch {
    return refuse("oidc-failed", "the OIDC token request failed");
  }
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return refuse("oidc-failed", "the OIDC answer holds no token");
  const lines = [`::add-mask::${token}`];

  let buf;
  try {
    const res = await fetchImpl(`${API_ORIGIN}${TASK_ROUTE}${encodeURIComponent(pre.id)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    });
    if (res.status !== 200) return { ...refuse("fetch-failed", `pharn.dev answered ${shown(res.status)}`), lines };
    buf = await readCapped(res, MAX_TASK_BYTES);
  } catch {
    return { ...refuse("fetch-failed", "the fix-task request failed"), lines };
  }
  if (buf === null) return { ...refuse("too-large", `the fix task is over ${MAX_TASK_BYTES} bytes`), lines };

  const r = checkTaskBytes(buf);
  if (!r.ok) {
    const first = r.refusals[0];
    return { ...refuse("task-invalid", `${first.code} at ${shown(first.pointer)}`), lines };
  }
  if (r.task.incident !== pre.id) return { ...refuse("incident-mismatch", "the task names another incident"), lines };
  if (r.task.repository.toLowerCase() !== pre.repository.toLowerCase())
    return { ...refuse("repository-mismatch", "the task names another repository"), lines };

  const buildRef = {
    schema: BUILD_REF_SCHEMA,
    incident: pre.id,
    ref: pre.ref,
    sha: pre.sha,
    production_commit: r.task.production_commit,
  };
  try {
    mkdirSync(out, { recursive: true });
    writeExclusive(join(out, TASK_FILE), buf);
    writeExclusive(join(out, BUILD_REF_FILE), `${JSON.stringify(buildRef, null, 2)}\n`);
  } catch {
    return { ...refuse("write-refused", `cannot create ${TASK_FILE} and ${BUILD_REF_FILE} in the output directory`), lines };
  }
  lines.push(
    `fix-workflow: fetched incident=${pre.id} sha256=${r.sha256}`,
    `fix-workflow: builds on ${pre.ref} at ${pre.sha}; the task's production commit is ${r.task.production_commit}`
  );
  return done(lines);
}

// ── the closeout document (--handoff and --publish) ─────────────────────────────────────────────────────────

/** The fields of a closeout document this CLI reads, checked as loop-publish reads them. */
export function checkDoc(doc, name) {
  const get = (k) => (doc !== null && typeof doc === "object" && !Array.isArray(doc) && Object.hasOwn(doc, k) ? doc[k] : undefined);
  if (get("schema") !== CLOSEOUT_SCHEMA) return refuse("closeout-malformed", `schema is ${shown(get("schema"))}`);
  if (typeof name !== "string" || !FEATURE_SLUG_RE.test(name) || get("feature") !== name)
    return refuse("closeout-malformed", `the document is for ${shown(get("feature"))}`);
  const branch = get("branch");
  if (get("exit") !== 0 || typeof branch !== "string" || get("outcome") !== `committed ${branch}`)
    return refuse("nothing-to-publish", `the run committed nothing (outcome ${shown(get("outcome"))})`);
  if (!isLoopBranchOf(name, branch)) return refuse("closeout-malformed", `branch ${shown(branch)} is not a loop branch of ${name}`);
  if (typeof get("commit") !== "string" || !SHA_RE.test(get("commit"))) return refuse("closeout-malformed", "the commit is not a SHA");
  return { ok: true, feature: name, branch, commit: get("commit") };
}

function parseDoc(buf) {
  try {
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return undefined;
  }
}

// ── --handoff ────────────────────────────────────────────────────────────────────────────────────────────────

/** The --handoff mode, from the project root `root`. */
export function handoff({ root = process.cwd(), env = process.env, out, git = defaultGit(root) } = {}) {
  const sha = envStr(env, "GITHUB_SHA");
  if (sha === null || !SHA_RE.test(sha)) return refuse("bad-environment", "GITHUB_SHA is missing or not a SHA");
  const id = incidentOf(env);
  if (id === null) return refuse("bad-environment", "PHARN_INCIDENT is missing or not ^[A-Za-z0-9_-]{1,64}$");
  const runs = join(root, "pharn", ".run", "pharn-loop");
  let names = [];
  try {
    names = readdirSync(runs);
  } catch (e) {
    if (!e || e.code !== "ENOENT") return refuse("closeout-malformed", "pharn/.run/pharn-loop cannot be listed");
  }
  const found = [];
  for (const name of names.sort()) {
    if (!FEATURE_SLUG_RE.test(name)) continue;
    const abs = join(root, closeoutDocPath(name));
    if (!containmentWalk(root, abs).ok) return refuse("closeout-malformed", `the path to ${name}'s closeout traverses a link`);
    const r = readRegular(abs, CLOSEOUT_MAX);
    if (r.state !== "absent") found.push({ name, r });
  }
  if (found.length === 0) return refuse("nothing-to-publish", "no closeout document: the loop did not commit a branch");
  if (found.length > 1) return refuse("closeout-ambiguous", `${found.length} closeout documents: ${found.map((f) => f.name).join(", ")}`);
  const [{ name, r }] = found;
  if (r.state !== "ok") return refuse("closeout-malformed", `${name}'s closeout is ${r.state}`);
  const c = checkDoc(parseDoc(r.buf), name);
  if (!c.ok) return c;
  if (!isSlugOf(c.feature, id)) return refuse("not-this-incident", `the run's feature ${c.feature} is not this incident's slug`);
  const w = readRegular(join(dirname(join(root, closeoutDocPath(name))), WITNESS_FILE), WITNESS_MAX);
  if (w.state !== "ok") return refuse("witness-unreadable", `${name}'s isolation witness is ${w.state}`);
  try {
    mkdirSync(out, { recursive: true });
  } catch {
    return refuse("write-refused", "cannot create the output directory");
  }
  const b = git(["bundle", "create", join(out, BUNDLE_FILE), `refs/heads/${c.branch}`, `^${sha}`]);
  if (b.status !== 0) return refuse("bundle-failed", `git bundle exited ${shown(b.status)}`);
  try {
    writeExclusive(join(out, CLOSEOUT_FILE), r.buf);
    writeExclusive(join(out, WITNESS_FILE), w.buf);
  } catch {
    return refuse("write-refused", `cannot create ${CLOSEOUT_FILE} and ${WITNESS_FILE} in the output directory`);
  }
  return done([`fix-workflow: handed off ${c.branch} at ${c.commit} (feature ${c.feature})`]);
}

// ── --publish ────────────────────────────────────────────────────────────────────────────────────────────────

const defaultSpawnPublish = (args, cwd) => {
  const r = spawnSync(process.execPath, [LOOP_PUBLISH, ...args], {
    cwd,
    stdio: "inherit",
    env: { ...process.env, ...HOOKLESS_ENV },
  });
  return typeof r.status === "number" ? r.status : 1;
};

/** The --publish mode, from job `publish`'s checkout `root`. */
export function publish({
  root = process.cwd(),
  env = process.env,
  from,
  worktree,
  git = defaultGit(root),
  spawnPublish = defaultSpawnPublish,
} = {}) {
  const id = incidentOf(env);
  if (id === null) return refuse("bad-environment", "PHARN_INCIDENT is missing or not ^[A-Za-z0-9_-]{1,64}$");
  const r = readRegular(join(from, CLOSEOUT_FILE), CLOSEOUT_MAX);
  if (r.state !== "ok")
    return refuse(r.state === "absent" ? "nothing-to-publish" : "closeout-malformed", `the handed-off closeout is ${r.state}`);
  const doc = parseDoc(r.buf);
  const name = doc !== null && typeof doc === "object" && Object.hasOwn(doc, "feature") ? doc.feature : undefined;
  const c = checkDoc(doc, name);
  if (!c.ok) return c;
  if (!isSlugOf(c.feature, id)) return refuse("not-this-incident", `the handed-off feature ${c.feature} is not this incident's slug`);
  const w = readRegular(join(from, WITNESS_FILE), WITNESS_MAX);
  if (w.state !== "ok") return refuse("witness-unreadable", `the handed-off isolation witness is ${w.state}`);
  let bundle;
  try {
    bundle = lstatSync(join(from, BUNDLE_FILE));
  } catch {
    bundle = null;
  }
  if (bundle === null || !bundle.isFile()) return refuse("bundle-unreadable", `${BUNDLE_FILE} is missing or not a regular file`);
  const ref = `refs/heads/${c.branch}`;
  if (git(["rev-parse", "--verify", "--quiet", ref]).status === 0)
    return refuse("branch-exists", `${c.branch} already exists in this checkout`);
  if (git(["fetch", "--no-tags", join(from, BUNDLE_FILE), `${ref}:${ref}`]).status !== 0)
    return refuse("bundle-unreadable", "git fetch from the bundle failed");
  let wt;
  try {
    wt = lstatSync(worktree);
  } catch {
    wt = null;
  }
  if (wt !== null) return refuse("worktree-exists", "the worktree path already exists");
  if (git(["worktree", "add", "--quiet", worktree, c.branch]).status !== 0) return refuse("worktree-failed", "git worktree add failed");
  const target = join(worktree, closeoutDocPath(c.feature));
  const witness = join(dirname(target), WITNESS_FILE);
  try {
    if (!containmentWalk(worktree, target).ok) throw new Error("link");
    mkdirSync(dirname(target), { recursive: true });
    if (!containmentWalk(worktree, target).ok || !containmentWalk(worktree, witness).ok) throw new Error("link");
    writeExclusive(target, r.buf);
    writeExclusive(witness, w.buf);
  } catch {
    return refuse("closeout-place-failed", "cannot place the closeout document and the witness in the worktree");
  }
  const status = spawnPublish(["--feature", c.feature, "--branch", c.branch], worktree);
  return { exit: status, refusal: null, detail: "", lines: [`fix-workflow: loop-publish exited ${status}`] };
}

// ── main ─────────────────────────────────────────────────────────────────────────────────────────────────────

function report(result) {
  for (const line of result.lines || []) process.stdout.write(`${line}\n`);
  if (result.refusal !== null)
    process.stderr.write(`fix-workflow: REFUSED ${result.refusal}${result.detail ? ` — ${result.detail}` : ""}\n`);
  process.exitCode = result.exit;
}

export async function main(argv = process.argv.slice(2)) {
  const a = parseArgs(argv);
  if (!a.ok) {
    report(
      refuse(
        "usage",
        "fix-workflow.mjs --fetch --out <abs dir> | --handoff --out <abs dir> | --publish --from <abs dir> --worktree <abs dir>"
      )
    );
    return;
  }
  if (a.mode === "fetch") report(await fetchTask({ out: a.out }));
  else if (a.mode === "handoff") report(handoff({ out: a.out }));
  else report(publish({ from: a.from, worktree: a.worktree }));
}

if (import.meta.main) await main();
