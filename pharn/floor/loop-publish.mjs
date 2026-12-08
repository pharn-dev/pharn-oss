// pharn/floor/loop-publish.mjs — the step with no model that publishes a green /pharn-loop branch (7.28.0, CORE-535
// loop-publish): it pushes the ONE branch the run's closeout committed and opens a DRAFT pull request against the
// repository's default branch. The operator runs it, after the loop's session ended, from the project root:
//
//   node pharn/floor/loop-publish.mjs --feature <name> --branch <branch>
//
// ================================ WHY (P7 — the trigger) ================================
// No dogfood failure: epic CORE-492's goal and the owner's decisions #5 and #7 (delegated): a fix run approves its own
// SPEC, so the human gate is a draft pull request PHARN opens and never merges; and the model never holds a token that
// can push. /pharn-loop commits to a local branch and pushes nothing, so the push is a separate step with its own
// credentials. The loop's entry isolation check counts the listed GitHub credentials (check-run-isolation-core.mjs
// CREDENTIAL_CODES) but not GITHUB_TOKEN inside GitHub Actions (7.3.0): there, keeping the model's job free of a push
// token is the workflow's property (permissions:, persist-credentials: false), never this floor's.
//
// ================================ THE SEQUENCE (stops at the first refusal) ================================
//  1. argv: exactly `--feature <FEATURE_SLUG_RE member>` and `--branch <b>` with closeout-names-core.mjs `isLoopBranchOf`
//     (pharn-loop/<name> or pharn-loop/<name>-<n>), each once; anything else is `usage`. There is no option for the
//     remote, the base, the label, a force push or the draft flag: the draft cannot be turned off.
//  2. `in-session`: the environment carries CLAUDECODE non-empty (Claude Code sets it for every Bash-tool command).
//     It catches the ACCIDENTAL case — the session that just closed the run running this line — never a session that
//     unsets the variable.
//  3. `run-open`: a pharn/.run/{pharn-loop,pharn-review,pharn-ship}/<name>/active.json is present (lstat, never followed,
//     any age — a dangling link counts), or one of those three directories is not a directory.
//  4. The closeout document, pharn/.run/pharn-loop/<name>/closeout.json (loop-closeout.mjs `recordDoc`; its path,
//     schema token and green tokens are closeout-names-core.mjs's, 7.37.1): containment
//     walk, opened once with O_NOFOLLOW, a regular file of at most DOC_MAX bytes, JSON, a plain object, every field an
//     OWN property (L15). `no-closeout` (absent) · `closeout-malformed` (unreadable, another schema, a commit outside
//     SHA_RE) · `closeout-other-feature` · `not-committed` (exit not 0, or outcome not `committed <branch>`) ·
//     `branch-mismatch` (its branch is not --branch, byte for byte: a case variant or a trailing character lands here
//     before any git call — L73) · `not-green` (decision not the green token of its mode, a blocked id, a decision
//     check or freshness that was not GREEN / FRESH) · `record-red` (its record check was not GREEN — a record repaired
//     past a RED with --after-repair does not publish).
//  5. Local git only: `no-origin` (no remote.origin.url in config — read raw, so no insteadOf rewrite is applied) ·
//     `origin-unrecognized` (not a host/owner/repo URL; gh is then pinned to it with --repo, so the pull request opens
//     on the repository that received the push) · `stale` (refs/heads/<branch> is not the document's commit) ·
//     `record-changed` (the worktree LOOP.md differs from the committed one).
//  6. `record-red`: check-loop-record.mjs over that LOOP.md does not exit 0. check-loop-decision.mjs is NOT re-run: it
//     reads the run's Stop-guard marker, which the close removed; the document's close-time decision_check stands in.
//  7. The body: a fixed header from the slug, the decision token and the SHA, then RUN-REPORT.md AS COMMITTED (git
//     cat-file blob), cut at a line boundary to keep the body under BODY_CAP characters; a quick run renders no report
//     and the body says so. It reaches gh on stdin, never an argv. Title: `pharn-loop: <name>`.
//  8. Exactly three network spawns, in this order:
//     a. `labelArgs` — a READ of the one label named `agent`, before anything is pushed; it doubles as the check that
//        gh works. Since 7.37.1 (#533 publish-label-paging) it is `gh api graphql` asking `repository.label(name:)`
//        by exact name (LABEL_QUERY, every value a --raw-field, the host one `--hostname=<host>` token): the fuzzy
//        `gh label list --search agent --limit 100` it replaced could miss the label in a repository with more than
//        100 matches. `hasAgentLabel` reads the answer: `label.name === "agent"` applies it, `label: null` means
//        absent, and a non-zero exit or any other shape (an `errors` key included, even beside `data`) →
//        `gh-failed`, nothing pushed. Not the REST `labels/agent`: an absent label is a 404, which gh exits 1 on, the
//        same exit as an auth failure. A deliberate deviation from the issue's "only the push and the pull request"
//        (GATE 1): the agent label is applied only when the repository already has it, which cannot be known
//        offline. It never creates a label.
//     b. `pushArgs` — the checked SHA to refs/heads/<branch> on origin, no force flag and no other ref, so a ref moved
//        between the check and the push cannot change what is sent. Non-zero → exit 3.
//     c. `prArgs` — the pull request, always with the draft flag, --repo pinned, --head the branch, no --base (gh
//        targets the default branch), the agent label only when found. Non-zero → exit 4: pushed, no pull request.
//        Running the same line again is safe: the push of the same SHA changes nothing and the pull request is retried.
//     GIT_TERMINAL_PROMPT=0 and GH_PROMPT_DISABLED=1 are set for every child, so nothing waits on a prompt.
//
// ================================ OUTPUT AND EXIT CODES ================================
// Every step under a `── <step> (exit N)` header, child output indented as DATA; the LAST stdout line is one JSON
// document, keys exactly DOC_KEYS, `draft` always true, `report` `committed` or `absent` (null before the body is
// built; `absent` is no refusal — the body is then the header plus NO_REPORT_LINE), `pr_url` gh's last stdout line when
// it matches PR_URL_RE.
// Exit: 0 published · 2 refused, nothing pushed (`refusal` a REFUSALS member) · 3 the push failed · 4 the pull request
// failed after the push · anything else (1 included) a crash: no closing line.
//
// ================================ BOUNDS (P0) ================================
// • FLOOR (tested code over enum/regex and equality checks): nothing is pushed unless every check above passes; one
//   argv pushes one SHA to one ref with no force flag; the pull-request argv always carries the draft flag. The suite
//   runs the CLI with a stub gh and a logging git on PATH against a local bare remote and pins the three argv lists
//   and their order.
// • AGREEMENT, NEVER PROVENANCE (L43): the closeout document is git-ignored state a Bash write reaches, so a forged
//   document that agrees with the branch and the record passes. The write tools are denied it (7.3.0).
// • ADVISORY: that no model session runs this (the CLAUDECODE check is accidental-only; the marker scan reads files
//   Bash reaches); the token's scope (the operator's to set: contents and pull requests write, nothing else); that a
//   person reviews the draft before it is marked ready. Struck: "no model can push".
// • `git push` runs the repository's pre-push hook, which is project code: the three spawns are this step's own, not
//   everything a hook it triggers may do.
// • RUN-REPORT.md quotes untrusted text inside fences; GitHub renders the body as markdown, so text a fence fails to
//   contain could render a link, an image or a mention in the draft.
//
// NON-LLM. Node stdlib + floor modules; no dependency, no credential read: gh brings the operator's authentication.
// TRUST (P2): only enum tokens, the slug, the SHA, the branch, the checked origin host/owner/repo and the constant
// LABEL_QUERY reach an argv; no child output decides a branch except
// exit codes, the label JSON's `name` by equality and the PR URL by an anchored regex.

import "./runtime-floor.mjs";
import { closeSync, constants, fstatSync, openSync, readSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { FEATURE_SLUG_RE, SHA_RE } from "./gate-run-core.mjs";
import { GREEN_TOKENS, SCHEMA as CLOSEOUT_SCHEMA, closeoutDocPath, isLoopBranchOf } from "./closeout-names-core.mjs";
import { containmentWalk, lstatSafe } from "./stage-runtime.mjs";
import { closingLine, echo, floorScript, runNode } from "./closeout-core.mjs";
import { shown } from "./quote-core.mjs";

export const SCHEMA = "pharn-loop-publish/1";

/** The exit-code classes. Anything else (1 included) is a crash. */
export const EXIT = Object.freeze({ PUBLISHED: 0, REFUSED: 2, PUSH_FAILED: 3, PR_FAILED: 4 });

/** Every refusal, a closed set. Each one means nothing was pushed. */
export const REFUSALS = Object.freeze([
  "usage",
  "in-session",
  "run-open",
  "no-closeout",
  "closeout-malformed",
  "closeout-other-feature",
  "not-committed",
  "branch-mismatch",
  "not-green",
  "record-red",
  "no-origin",
  "origin-unrecognized",
  "stale",
  "record-changed",
  "gh-failed",
]);

/** The closing document's keys, closed both ways. */
export const DOC_KEYS = Object.freeze([
  "schema",
  "feature",
  "branch",
  "commit",
  "exit",
  "refusal",
  "report",
  "label",
  "pushed",
  "pr_url",
  "draft",
]);

/** The commands whose open run marker refuses the step (the write guard's three run-state directories). */
export const RUN_COMMANDS = Object.freeze(["pharn-loop", "pharn-review", "pharn-ship"]);

/** The label pharn-ci reads as an agent pull request by default; applied only when the repository has it. */
export const AGENT_LABEL = "agent";

/** The label read (7.37.1): one label by exact name, never a paged search. Values arrive as GraphQL variables. */
export const LABEL_QUERY =
  "query($owner:String!,$name:String!,$label:String!){repository(owner:$owner,name:$name){label(name:$label){name}}}";

/** The most bytes of closeout.json read. */
export const DOC_MAX = 65536;

/** The most characters of the pull-request body (GitHub's own limit is 65536). */
export const BODY_CAP = 60000;

/** A pull-request URL as gh prints it. */
export const PR_URL_RE = /^https:\/\/\S+\/pull\/\d+$/;

/** The bound on one git or gh call (a push to a slow remote, a pre-push hook). Past it the call reads non-zero. */
export const TOOL_TIMEOUT_MS = 300_000;

const TOOL_MAX_BUFFER = 1 << 26;
const OWNER_RE = /^[A-Za-z0-9_.-]+$/;
const HOST_RE = /^[A-Za-z0-9.-]+$/;

const recordPath = (f) => `pharn/features/${f}/LOOP.md`;
const reportPath = (f) => `pharn/features/${f}/RUN-REPORT.md`;

// ── argv ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** `{ok: true, feature, branch}` or `{ok: false, detail}`. */
export function parseArgs(argv) {
  const out = { feature: undefined, branch: undefined };
  const seen = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a !== "--feature" && a !== "--branch") return { ok: false, detail: `unexpected argument ${shown(a)}` };
    if (seen.has(a)) return { ok: false, detail: `${a} given twice` };
    if (i + 1 >= argv.length) return { ok: false, detail: `${a} needs a value` };
    seen.add(a);
    out[a === "--feature" ? "feature" : "branch"] = argv[++i];
  }
  if (typeof out.feature !== "string" || !FEATURE_SLUG_RE.test(out.feature)) {
    return { ok: false, detail: `--feature must match ${FEATURE_SLUG_RE}` };
  }
  if (!isLoopBranchOf(out.feature, out.branch)) {
    return { ok: false, detail: `--branch must be pharn-loop/${out.feature} or pharn-loop/${out.feature}-<n>` };
  }
  return { ok: true, feature: out.feature, branch: out.branch };
}

// ── the session and the runs ─────────────────────────────────────────────────────────────────────────────────

/** Is this a Claude Code session (accidental-only: a session can unset the variable)? */
export function inSession(env) {
  const v = env !== null && typeof env === "object" ? env.CLAUDECODE : undefined;
  return typeof v === "string" && v !== "";
}

/** The open run markers under `root`, as relative paths ([] when none). lstat only, never followed; any age. */
export function openRuns(root) {
  const open = [];
  for (const cmd of RUN_COMMANDS) {
    const dir = join("pharn", ".run", cmd);
    const d = lstatSafe(join(root, dir));
    if (!d.ok) {
      open.push(dir);
      continue;
    }
    if (d.stat === null) continue;
    if (!d.stat.isDirectory()) {
      open.push(dir);
      continue;
    }
    let names;
    try {
      names = readdirSync(join(root, dir));
    } catch {
      open.push(dir);
      continue;
    }
    for (const name of names.sort()) {
      // A stray regular file in the state directory (a `.DS_Store`) is not a run — the write guard's own rule.
      const e = lstatSafe(join(root, dir, name));
      if (e.ok && e.stat !== null && e.stat.isFile()) continue;
      const marker = join(dir, name, "active.json");
      const m = lstatSafe(join(root, marker));
      if (!m.ok || m.stat !== null) open.push(marker);
    }
  }
  return open;
}

// ── the closeout document ────────────────────────────────────────────────────────────────────────────────────

/** `{state: "absent"}`, `{state: "malformed", why}` or `{state: "ok", doc}`. Never throws. */
export function readCloseoutDoc(root, feature) {
  const rel = closeoutDocPath(feature);
  const walk = containmentWalk(root, join(root, rel));
  if (!walk.ok) return { state: "malformed", why: walk.reason };
  const s = lstatSafe(join(root, rel));
  if (!s.ok) return { state: "malformed", why: "closeout.json cannot be read" };
  if (s.stat === null) return { state: "absent" };
  let fd;
  try {
    fd = openSync(join(root, rel), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch {
    return { state: "malformed", why: "closeout.json cannot be opened (a symlink is never followed)" };
  }
  let text;
  try {
    if (!fstatSync(fd).isFile()) return { state: "malformed", why: "closeout.json is not a regular file" };
    const buf = Buffer.alloc(DOC_MAX + 1);
    let n = 0;
    for (;;) {
      const got = readSync(fd, buf, n, buf.length - n, null);
      n += got;
      if (got === 0 || n >= buf.length) break;
    }
    if (n > DOC_MAX) return { state: "malformed", why: `closeout.json is over ${DOC_MAX} bytes` };
    text = buf.subarray(0, n).toString("utf8");
  } catch {
    return { state: "malformed", why: "closeout.json cannot be read" };
  } finally {
    closeSync(fd);
  }
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return { state: "malformed", why: "closeout.json is not JSON" };
  }
  if (doc === null || typeof doc !== "object" || Array.isArray(doc)) return { state: "malformed", why: "closeout.json is not an object" };
  return { state: "ok", doc };
}

/** The content checks over a parsed closeout document, in order. `{ok: true, commit, decision, mode}` or
 *  `{ok: false, refusal, detail}`. Own-property reads only (L15); total over any parsed JSON (L62). */
export function checkCloseout(doc, { feature, branch }) {
  const get = (k) => (doc !== null && typeof doc === "object" && Object.hasOwn(doc, k) ? doc[k] : undefined);
  const no = (refusal, detail) => ({ ok: false, refusal, detail });
  if (get("schema") !== CLOSEOUT_SCHEMA) return no("closeout-malformed", `schema is ${shown(get("schema"))}, not ${CLOSEOUT_SCHEMA}`);
  if (get("feature") !== feature) return no("closeout-other-feature", `the document is for ${shown(get("feature"))}`);
  const docBranch = get("branch");
  if (get("exit") !== 0 || typeof docBranch !== "string" || get("outcome") !== `committed ${docBranch}`) {
    return no("not-committed", `the closeout did not commit: outcome ${shown(get("outcome"))}, exit ${shown(get("exit"))}`);
  }
  if (docBranch !== branch) return no("branch-mismatch", `the closeout committed ${shown(docBranch)}, not ${shown(branch)}`);
  const mode = get("mode");
  const decision = get("decision");
  const greenOfMode = typeof mode === "string" && Object.hasOwn(GREEN_TOKENS, mode) ? GREEN_TOKENS[mode] : null;
  if (greenOfMode === null || decision !== greenOfMode)
    return no("not-green", `decision ${shown(decision)} is not the green token of mode ${shown(mode)}`);
  if (get("blocked") !== null) return no("not-green", `the record carries a blocked id ${shown(get("blocked"))}`);
  if (get("decision_check") !== "GREEN") return no("not-green", `the close-time decision check read ${shown(get("decision_check"))}`);
  if (get("freshness") !== "FRESH") return no("not-green", `the close-time freshness read ${shown(get("freshness"))}`);
  if (get("record_check") !== "GREEN") return no("record-red", `the close-time record check read ${shown(get("record_check"))}`);
  const commit = get("commit");
  if (typeof commit !== "string" || !SHA_RE.test(commit)) return no("closeout-malformed", `commit ${shown(commit)} is not a SHA`);
  return { ok: true, commit, decision, mode };
}

// ── the repository ───────────────────────────────────────────────────────────────────────────────────────────

/** `host/owner/repo` from a remote URL (https, ssh, git or scp form), or null. */
export function originRepo(url) {
  if (typeof url !== "string") return null;
  const u = url.trim();
  const m =
    u.match(/^(?:https?|ssh|git):\/\/(?:[^@/\s]+@)?([^/:\s]+)(?::\d+)?\/([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/) ||
    u.match(/^(?:[^@/\s:]+@)?([^/:\s]+):([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/);
  if (m === null) return null;
  const [, host, owner, repo] = m;
  if (!HOST_RE.test(host) || !OWNER_RE.test(owner) || !OWNER_RE.test(repo)) return null;
  if ([owner, repo].some((s) => s === "." || s === "..")) return null;
  return `${host}/${owner}/${repo}`;
}

// ── the three network argv lists ─────────────────────────────────────────────────────────────────────────────

/** `repo` is originRepo's `host/owner/repo` (each part already HOST_RE / OWNER_RE-checked). `--raw-field`, never the
 *  typed `--field` (which reads `@<file>`); the host is one `--hostname=` token, so no value can be parsed as a flag. */
export function labelArgs(repo) {
  const [host, owner, name] = repo.split("/");
  return [
    "api",
    "graphql",
    `--hostname=${host}`,
    "--raw-field",
    `query=${LABEL_QUERY}`,
    "--raw-field",
    `owner=${owner}`,
    "--raw-field",
    `name=${name}`,
    "--raw-field",
    `label=${AGENT_LABEL}`,
  ];
}
export function pushArgs(commit, branch) {
  return ["push", "--porcelain", "origin", `${commit}:refs/heads/${branch}`];
}
export function prArgs({ repo, branch, title, label }) {
  return [
    "pr",
    "create",
    "--repo",
    repo,
    "--draft",
    "--head",
    branch,
    "--title",
    title,
    "--body-file",
    "-",
    ...(label ? ["--label", AGENT_LABEL] : []),
  ];
}
export const titleOf = (feature) => `pharn-loop: ${feature}`;

/** A plain JSON object (not null, not an array). */
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Does gh's GraphQL answer hold the agent label? true: `data.repository.label.name` is exactly AGENT_LABEL; false:
 *  `data.repository.label` is null (no such label); null for anything else — not JSON, an `errors` key (even beside
 *  `data`), a missing or null `data` / `repository`, a `label` that is neither null nor an object. Own properties
 *  only (L15). */
export function hasAgentLabel(stdout) {
  let v;
  try {
    v = JSON.parse(stdout);
  } catch {
    return null;
  }
  if (!isObject(v) || Object.hasOwn(v, "errors") || !Object.hasOwn(v, "data")) return null;
  const data = v.data;
  if (!isObject(data) || !Object.hasOwn(data, "repository")) return null;
  const repository = data.repository;
  if (!isObject(repository) || !Object.hasOwn(repository, "label")) return null;
  const label = repository.label;
  if (label === null) return false;
  if (!isObject(label)) return null;
  return Object.hasOwn(label, "name") && label.name === AGENT_LABEL;
}

/** The pull request's URL: gh's last non-empty stdout line when it matches PR_URL_RE, else null. */
export function prUrl(stdout) {
  const lines = (typeof stdout === "string" ? stdout : "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const last = lines.length ? lines[lines.length - 1] : "";
  return PR_URL_RE.test(last) ? last : null;
}

/** The one fixed line a body carries when no RUN-REPORT.md was committed (CORE-533 decision note, PR #510). */
export const NO_REPORT_LINE = "No RUN-REPORT.md: a quick run renders none.";

/** The pull-request body: a fixed header, then the committed report (or NO_REPORT_LINE), within BODY_CAP. */
export function prBody({ feature, decision, commit, report }) {
  const header =
    `## ${titleOf(feature)}\n\n` +
    `Opened as a draft by \`pharn/floor/loop-publish.mjs\` from the green \`/pharn-loop\` run of \`${feature}\`: ` +
    `decision \`${decision}\`, commit \`${commit}\`.\n\n` +
    "The SPEC was approved by the model, not by a person. Review this pull request before marking it ready or merging it.\n\n" +
    "---\n\n";
  if (typeof report !== "string") return `${header}${NO_REPORT_LINE}\n`;
  const room = BODY_CAP - header.length - 200;
  if (report.length <= room) return header + report;
  const cut = report.lastIndexOf("\n", room);
  const kept = report.slice(0, cut > 0 ? cut : room);
  return `${header}${kept}\n\n_RUN-REPORT.md was cut here at ${kept.length} characters; the full file is \`${reportPath(feature)}\` on this branch._\n`;
}

// ── the tools ────────────────────────────────────────────────────────────────────────────────────────────────

/** The environment every child gets: the caller's, with prompts off. */
export function childEnv(env) {
  return { ...env, GIT_TERMINAL_PROMPT: "0", GH_PROMPT_DISABLED: "1" };
}

/** A runner for `cmd` as an argument vector. Never throws; `status` a number, or null (spawn error, signal, timeout). */
export function toolRunner(cmd, env) {
  return (args, { input } = {}) => {
    let r;
    try {
      r = spawnSync(cmd, args, {
        encoding: "utf8",
        input,
        stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
        env,
        timeout: TOOL_TIMEOUT_MS,
        killSignal: "SIGTERM",
        maxBuffer: TOOL_MAX_BUFFER,
      });
    } catch (e) {
      return { status: null, stdout: "", stderr: "", error: e && typeof e.message === "string" ? e.message : "spawn failed" };
    }
    return {
      status: typeof r.status === "number" ? r.status : null,
      stdout: typeof r.stdout === "string" ? r.stdout : "",
      stderr: typeof r.stderr === "string" ? r.stderr : "",
      error: r.error && typeof r.error.message === "string" ? r.error.message : null,
    };
  };
}

// ── the publish ──────────────────────────────────────────────────────────────────────────────────────────────

function emptyDoc(feature, branch) {
  const doc = {};
  for (const k of DOC_KEYS) doc[k] = null;
  Object.assign(doc, { schema: SCHEMA, feature, branch, pushed: false, draft: true });
  return doc;
}

/**
 * The whole step after argv. `env`, `git`, `gh`, `run` and `log` are parameters so the tests can record every call;
 * the CLI passes the real ones. Returns the closing document; its `exit` is the process exit.
 */
export function publish({ feature, branch, root = process.cwd(), env = process.env, git, gh, run, log = () => {} }) {
  const cenv = childEnv(env);
  const gitCall = git ?? toolRunner("git", cenv);
  const ghCall = gh ?? toolRunner("gh", cenv);
  const runCheck = run ?? ((script, args) => runNode(script, args, { cwd: root, env: cenv }));
  const doc = emptyDoc(feature, branch);
  const refuse = (refusal, detail) => {
    log(`── refused (${refusal}): ${detail} — nothing was pushed\n`);
    doc.exit = EXIT.REFUSED;
    doc.refusal = refusal;
    return doc;
  };

  if (inSession(env)) return refuse("in-session", "CLAUDECODE is set: this is a Claude Code session; run this line yourself, outside it");
  const open = openRuns(root);
  if (open.length > 0) {
    return refuse(
      "run-open",
      `a PHARN run is open (${open.map((p) => JSON.stringify(p)).join(", ")}); close it with its own close line first`
    );
  }

  const read = readCloseoutDoc(root, feature);
  if (read.state === "absent") return refuse("no-closeout", `no ${closeoutDocPath(feature)}: the closeout never finished for this feature`);
  if (read.state !== "ok") return refuse("closeout-malformed", read.why);
  const c = checkCloseout(read.doc, { feature, branch });
  if (!c.ok) return refuse(c.refusal, c.detail);
  doc.commit = c.commit;

  const url = gitCall(["config", "--get", "remote.origin.url"]);
  if (url.status !== 0) return refuse("no-origin", "the repository has no remote.origin.url");
  const repo = originRepo(url.stdout);
  if (repo === null) return refuse("origin-unrecognized", `origin ${shown(url.stdout.trim())} is not a host/owner/repo URL`);
  const tip = gitCall(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}^{commit}`]);
  if (tip.status !== 0 || tip.stdout.trim() !== c.commit) {
    return refuse("stale", `refs/heads/${branch} is ${shown(tip.stdout.trim() || "absent")}, not the closeout's commit ${c.commit}`);
  }
  const same = gitCall(["diff", "--quiet", c.commit, "--", recordPath(feature)]);
  if (same.status !== 0) return refuse("record-changed", `${recordPath(feature)} differs from the one committed in ${c.commit}`);
  const rc = runCheck(floorScript("check-loop-record.mjs"), [recordPath(feature)]);
  echo(log, { id: "check-loop-record.mjs" }, rc);
  if (rc.status !== 0) return refuse("record-red", "check-loop-record.mjs did not exit 0 on the committed record");

  const rep = gitCall(["cat-file", "blob", `${c.commit}:${reportPath(feature)}`]);
  doc.report = rep.status === 0 ? "committed" : "absent";
  const body = prBody({ feature, decision: c.decision, commit: c.commit, report: rep.status === 0 ? rep.stdout : null });

  const lab = ghCall(labelArgs(repo));
  echo(log, { id: "gh label lookup" }, lab);
  const found = lab.status === 0 ? hasAgentLabel(lab.stdout) : null;
  if (found === null)
    return refuse("gh-failed", "gh could not look up the repository's agent label; check that gh is installed and authenticated");
  doc.label = found ? "applied" : "absent";

  const push = gitCall(pushArgs(c.commit, branch));
  echo(log, { id: "git push" }, push);
  if (push.status !== 0) {
    log("── the push failed: nothing was published\n");
    doc.label = null;
    doc.exit = EXIT.PUSH_FAILED;
    return doc;
  }
  doc.pushed = true;

  const pr = ghCall(prArgs({ repo, branch, title: titleOf(feature), label: found }), { input: body });
  echo(log, { id: "gh pr create --draft" }, pr);
  if (pr.status !== 0) {
    log(`── the branch was pushed, but no pull request was opened; running this line again retries it\n`);
    doc.label = null;
    doc.exit = EXIT.PR_FAILED;
    return doc;
  }
  doc.pr_url = prUrl(pr.stdout);
  doc.exit = EXIT.PUBLISHED;
  return doc;
}

/** The CLI. `run` is the publish function, a parameter so the suite can drive the crash path in-process. */
export function main(argv, { run = publish } = {}) {
  const log = (s) => process.stdout.write(s);
  const p = parseArgs(argv);
  if (!p.ok) {
    process.stderr.write(`loop-publish: ${p.detail}\nusage: node pharn/floor/loop-publish.mjs --feature <name> --branch <branch>\n`);
    const doc = emptyDoc(null, null);
    doc.exit = EXIT.REFUSED;
    doc.refusal = "usage";
    log(closingLine(doc));
    process.exitCode = EXIT.REFUSED;
    return;
  }
  try {
    const doc = run({ feature: p.feature, branch: p.branch, log });
    log(closingLine(doc));
    process.exitCode = doc.exit;
  } catch (e) {
    process.stderr.write(`loop-publish: crashed: ${e && typeof e.message === "string" ? e.message : "unknown error"}\n`);
    process.exitCode = 1;
  }
}

if (import.meta.main) main(process.argv.slice(2));
