// pharn/floor/fix-workflow.test.mjs — behaviour pins for the fix workflow template and its CLI (7.34.0, CORE-537).
//
// Three kinds of test. (1) THE TEMPLATE: pharn/floor/fix-workflow.yml read by a strict YAML-subset reader written here
// (stdlib only, no dependency and no JSON twin of the file, L35). The reader THROWS on any construct it does not handle,
// so a template edit that leaves the subset fails loudly instead of being read wrong. Over the parsed document: the
// trigger, the concurrency group, every job's permissions, the model job's token surface, the action pins, the job
// contract between the three CLI modes. Each permission rule has a negative control over a mutated copy (L60).
// (2) THE CLI, INJECTED: --fetch with a recording `git` and `fetch` (the suite counts both: an invalid id makes zero
// calls), the existing-branch check over a scratch repository whose origin is a local bare remote, --handoff and
// --publish with real git over scratch repositories and a recording loop-publish. (3) ★ END TO END: the CLI itself,
// --handoff then --publish, into the REAL loop-publish.mjs with a stub `gh` first on PATH, pushing to a bare remote.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  API_ORIGIN,
  AUDIENCE,
  BUILD_REF_FILE,
  BUILD_REF_SCHEMA,
  BUNDLE_FILE,
  CLOSEOUT_FILE,
  CLOSEOUT_MAX,
  EXIT,
  HOOKLESS_ENV,
  LOOP_PUBLISH,
  REFUSALS,
  TASK_FILE,
  TASK_ROUTE,
  WITNESS_FILE,
  WITNESS_MAX,
  checkDoc,
  fetchTask,
  handoff,
  isFixBranchOf,
  parseArgs,
  preflight,
  publish,
  publishedBranches,
} from "./fix-workflow.mjs";
import { DOC_MAX } from "./loop-publish.mjs";
import { DOC_KEYS, SCHEMA as CLOSEOUT_SCHEMA } from "./loop-closeout.mjs";
import { MAX_TASK_BYTES, slugOf } from "./fix-task-core.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const CLI = join(HERE, "fix-workflow.mjs");
const TEMPLATE_PATH = join(HERE, "fix-workflow.yml");
const TEMPLATE = readFileSync(TEMPLATE_PATH, "utf8");
const VALID = readFileSync(join(HERE, "test-fixtures", "fix-task", "valid.json"));
const ID = "inc_7Hq2"; // valid.json's incident
const SLUG = slugOf(ID);
const BRANCH = `pharn-loop/${SLUG}`;
const SHA = "b".repeat(40);
// A fake JWT (header {"alg":"RS256"}, payload {"sub":"repo"}). Joined at run time so no line holds a JWT-shaped
// literal: CI's history secret scan (gitleaks, rule `jwt`) flags one, fake or not.
const TOKEN = ["eyJhbGciOiJSUzI1NiJ9", "eyJzdWIiOiJyZXBvIn0", "c2lnbmF0dXJl"].join(".");
const ISO = '{"outcome":"ISOLATED","evidence":["fs:dockerenv"],"accepted_host_execution":false}';
const COPY_COMMAND = "mkdir -p .github/workflows && cp pharn/floor/fix-workflow.yml .github/workflows/pharn-fix.yml";

// ── the strict YAML-subset reader ────────────────────────────────────────────────────────────────────────────

/** Block mappings, block sequences of scalars or mappings (`- key: v` with the rest of the mapping two columns in), `|`
 *  literal scalars, plain / double / single-quoted scalars, `{}`, and `#` comments. Anything else throws. */
function parseYaml(text) {
  const lines = text.split("\n").map((raw, i) => {
    if (raw.includes("\t")) throw new Error(`line ${i + 1}: a tab`);
    if (raw.endsWith("\r")) throw new Error(`line ${i + 1}: a CR`);
    const indent = raw.length - raw.trimStart().length;
    const body = raw.trim();
    return { n: i + 1, raw, indent, text: body, blank: body === "" || body.startsWith("#") };
  });
  let pos = 0;
  const peek = () => {
    while (pos < lines.length && lines[pos].blank) pos++;
    return pos < lines.length ? lines[pos] : null;
  };
  const fail = (line, why) => {
    throw new Error(`line ${line.n}: ${why}: ${JSON.stringify(line.raw)}`);
  };

  function scalar(s, line) {
    if (s.startsWith('"')) {
      const m = /^"((?:[^"\\]|\\["\\])*)"(?:\s+#.*)?$/.exec(s);
      if (m === null) fail(line, "a double-quoted scalar outside the subset");
      return m[1].replace(/\\(["\\])/g, "$1");
    }
    if (s.startsWith("'")) {
      const m = /^'((?:[^']|'')*)'(?:\s+#.*)?$/.exec(s);
      if (m === null) fail(line, "a single-quoted scalar outside the subset");
      return m[1].replace(/''/g, "'");
    }
    const plain = s.replace(/\s+#.*$/, "");
    if (plain === "{}") return {};
    if (/^[&*!|>[\]{}%@`,?]/.test(plain) || /^-(\s|$)/.test(plain)) fail(line, "a plain scalar starting with an indicator");
    if (plain.includes(": ") || plain.endsWith(":")) fail(line, "a plain scalar holding ': '");
    if (/^(yes|no|on|off|y|n|~|null|Null|NULL|True|TRUE|False|FALSE)$/.test(plain)) fail(line, "an ambiguous plain scalar");
    if (plain === "true") return true;
    if (plain === "false") return false;
    if (/^-?\d+$/.test(plain)) return Number(plain);
    if (/^[-+]?(\d*\.\d+|\d+\.)$|^0[xo]/.test(plain)) fail(line, "a non-integer number");
    return plain;
  }

  function literal(keyIndent) {
    const out = [];
    let contentIndent = null;
    while (pos < lines.length) {
      const l = lines[pos];
      if (l.raw.trim() === "") {
        out.push("");
        pos++;
        continue;
      }
      if (l.indent <= keyIndent) break;
      if (contentIndent === null) contentIndent = l.indent;
      if (l.indent < contentIndent) fail(l, "a literal line less indented than its first line");
      out.push(l.raw.slice(contentIndent));
      pos++;
    }
    while (out.length > 0 && out.at(-1) === "") out.pop();
    if (out.length === 0) throw new Error("an empty literal scalar");
    return `${out.join("\n")}\n`;
  }

  function node(minIndent) {
    const l = peek();
    if (l === null || l.indent < minIndent) return null;
    return l.text === "-" || l.text.startsWith("- ") ? seq(l.indent) : map(l.indent);
  }

  function map(ind) {
    const out = {};
    for (let l = peek(); l !== null && l.indent >= ind; l = peek()) {
      if (l.indent > ind) fail(l, "an unexpected indent");
      if (l.text.startsWith("- ") || l.text === "-") fail(l, "a sequence item where a key was expected");
      const m = /^([A-Za-z0-9_-]+):(?: +(.*))?$/.exec(l.text);
      if (m === null) fail(l, "a key outside the subset");
      const [, key, rest = ""] = m;
      if (Object.hasOwn(out, key)) fail(l, `a duplicate key ${key}`);
      pos++;
      if (rest === "" || rest.startsWith("#")) out[key] = node(ind + 1);
      else if (rest === "|") out[key] = literal(ind);
      else out[key] = scalar(rest, l);
    }
    return out;
  }

  function seq(ind) {
    const out = [];
    for (let l = peek(); l !== null && l.indent >= ind; l = peek()) {
      if (l.indent > ind) fail(l, "an unexpected indent");
      if (!(l.text.startsWith("- ") || l.text === "-")) break;
      const rest = l.text === "-" ? "" : l.text.slice(2).trimStart();
      if (rest === "") fail(l, "an empty sequence item");
      if (/^[A-Za-z0-9_-]+:(?: |$)/.test(rest)) {
        // `- key: v`: the item is a mapping whose keys sit in the first key's own column, so `-   a: 1` followed by
        // a key two columns past the dash is an unexpected indent, as it is to YAML.
        const keyCol = ind + l.text.length - rest.length;
        lines[pos] = { ...l, indent: keyCol, text: rest };
        out.push(map(keyCol));
      } else {
        pos++;
        out.push(scalar(rest, l));
      }
    }
    return out;
  }

  if (/^---|^\.\.\./m.test(text)) throw new Error("a document marker");
  const doc = map(0);
  if (peek() !== null) fail(peek(), "trailing content");
  return doc;
}

test("YAML reader: the subset it reads, and a throw on each construct outside it", () => {
  assert.deepEqual(
    parseYaml("a: 1\nb:\n  c: \"2\" # note\n  d: 'x''y'\ne:\n  - f: g\n    h: true\n  - plain\ni: |\n  one\n  two\nj: {}\n"),
    {
      a: 1,
      b: { c: "2", d: "x'y" },
      e: [{ f: "g", h: true }, "plain"],
      i: "one\ntwo\n",
      j: {},
    }
  );
  for (const bad of [
    "a: &x 1\n",
    "a: *x\n",
    "a: !!str 1\n",
    "a: [1, 2]\n",
    "a: {b: 1}\n",
    "a: 1\na: 2\n",
    "a:\n\tb: 1\n",
    "a: >\n  x\n",
    'a: "\\n"\n',
    "a: yes\n",
    "a: b: c\n",
    "---\na: 1\n",
    "a: 1.5\n",
    "a:\n  b: 1\n   c: 2\n",
    "? a\n",
    "a:\n  -   b: 1\n    c: 2\n",
  ])
    assert.throws(() => parseYaml(bad), undefined, JSON.stringify(bad));
  // Extra spaces after the dash are YAML: the item's keys then sit in its first key's column (the control).
  assert.deepEqual(parseYaml("a:\n  -   b: 1\n      c: 2\n"), { a: [{ b: 1, c: 2 }] });
});

// ── (1) the template ─────────────────────────────────────────────────────────────────────────────────────────

const WF = parseYaml(TEMPLATE);
const JOBS = ["fetch", "fix", "publish"];
const isMap = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const stepsOf = (wf, job) => wf.jobs[job].steps;
const runsOf = (wf, job) => stepsOf(wf, job).flatMap((s) => (typeof s.run === "string" ? [s.run.trim()] : []));
function stringsOf(v) {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(stringsOf);
  if (isMap(v)) return Object.entries(v).flatMap(([k, x]) => [k, ...stringsOf(x)]);
  return [];
}

/** The permission and token rules (AC c), as a list of violations; [] on the shipped template. */
const ALLOWED_WRITES = new Set(["fetch.id-token", "publish.contents", "publish.pull-requests"]);
function violations(wf) {
  const v = [];
  if (!isMap(wf.permissions) || Object.keys(wf.permissions).length !== 0) v.push("top-level permissions are not {}");
  for (const [name, job] of Object.entries(wf.jobs)) {
    if (!isMap(job.permissions)) {
      v.push(`${name}: no permissions map`);
      continue;
    }
    for (const [scope, level] of Object.entries(job.permissions)) {
      if (!["read", "write", "none"].includes(level)) v.push(`${name}.${scope}: level ${String(level)}`);
      if (level === "write" && !ALLOWED_WRITES.has(`${name}.${scope}`)) v.push(`${name}.${scope}: write`);
      if (scope === "id-token" && name !== "fetch" && level !== "none") v.push(`${name}: id-token`);
    }
  }
  const fix = wf.jobs.fix;
  if (JSON.stringify(fix.permissions) !== JSON.stringify({ contents: "read" })) v.push("fix: permissions are not {contents: read}");
  for (const env of [fix.env, ...fix.steps.map((s) => s.env)]) {
    if (!isMap(env)) continue;
    for (const k of Object.keys(env)) if (k === "GITHUB_TOKEN" || k === "GH_TOKEN") v.push(`fix: env ${k}`);
  }
  for (const s of stringsOf(fix)) if (/github\.token|secrets\.GITHUB_TOKEN/.test(s)) v.push(`fix: references ${s}`);
  for (const step of fix.steps)
    if (
      typeof step.uses === "string" &&
      step.uses.startsWith("actions/checkout@") &&
      (!isMap(step.with) || step.with["persist-credentials"] !== false)
    )
      v.push("fix: a checkout persists credentials");
  return v;
}

test("template (c): the shipped permissions and token surface hold every rule", () => {
  assert.deepEqual(violations(WF), []);
  assert.deepEqual(WF.permissions, {});
  assert.deepEqual(WF.jobs.fetch.permissions, { contents: "read", "id-token": "write" });
  assert.deepEqual(WF.jobs.fix.permissions, { contents: "read" });
  assert.deepEqual(WF.jobs.publish.permissions, { contents: "write", "pull-requests": "write" });
  const fixSecrets = stringsOf(WF.jobs.fix).flatMap((s) => [...s.matchAll(/secrets\.([A-Za-z0-9_]+)/g)].map((m) => m[1]));
  assert.deepEqual(fixSecrets, ["ANTHROPIC_API_KEY"], "the model job reads one secret, the model key");
});

test("template (c): each rule REDs on a mutated copy (negative controls, L60)", () => {
  const mutate = (fn) => {
    const wf = structuredClone(WF);
    fn(wf);
    return violations(wf);
  };
  const checkoutOf = (wf) => wf.jobs.fix.steps.find((s) => String(s.uses).startsWith("actions/checkout@"));
  const cases = [
    ["fix gets contents: write", (wf) => (wf.jobs.fix.permissions.contents = "write")],
    ["fix gets id-token: write", (wf) => (wf.jobs.fix.permissions["id-token"] = "write")],
    ["fix gets pull-requests: write", (wf) => (wf.jobs.fix.permissions["pull-requests"] = "write")],
    ["fix permissions removed", (wf) => delete wf.jobs.fix.permissions],
    ["fix permissions write-all", (wf) => (wf.jobs.fix.permissions = "write-all")],
    ["top-level write-all", (wf) => (wf.permissions = "write-all")],
    ["top-level contents read", (wf) => (wf.permissions = { contents: "read" })],
    ["publish id-token", (wf) => (wf.jobs.publish.permissions["id-token"] = "write")],
    ["fetch contents write", (wf) => (wf.jobs.fetch.permissions.contents = "write")],
    ["fix step env GITHUB_TOKEN", (wf) => (wf.jobs.fix.steps.at(-1).env = { GITHUB_TOKEN: "x" })],
    ["fix job env GH_TOKEN", (wf) => (wf.jobs.fix.env = { GH_TOKEN: "x" })],
    ["fix env value github.token", (wf) => (wf.jobs.fix.env = { T: "${{ github.token }}" })],
    ["fix checkout token input", (wf) => (checkoutOf(wf).with.token = "${{ secrets.GITHUB_TOKEN }}")],
    ["fix checkout persists", (wf) => delete checkoutOf(wf).with["persist-credentials"]],
    ["fix checkout persist true", (wf) => (checkoutOf(wf).with["persist-credentials"] = true)],
  ];
  for (const [what, fn] of cases) assert.notDeepEqual(mutate(fn), [], what);
});

test("template (b): one dispatch trigger with one input; the concurrency group is per incident and never cancels", () => {
  assert.deepEqual(Object.keys(WF), ["name", "on", "permissions", "concurrency", "jobs"]);
  assert.deepEqual(Object.keys(WF.on), ["workflow_dispatch"]);
  assert.deepEqual(Object.keys(WF.on.workflow_dispatch), ["inputs"]);
  assert.deepEqual(Object.keys(WF.on.workflow_dispatch.inputs), ["incident"]);
  const input = WF.on.workflow_dispatch.inputs.incident;
  assert.equal(input.required, true);
  assert.equal(input.type, "string");
  assert.ok(WF.concurrency.group.includes("${{ inputs.incident }}"), "the group names the incident");
  assert.equal(WF.concurrency["cancel-in-progress"], false, "a running dispatch is never cancelled");
  for (const job of JOBS) assert.equal(Object.hasOwn(WF.jobs[job], "concurrency"), false, `${job} sets no job-level group`);
});

test("template: three jobs chained fetch → fix → publish, each with a timeout", () => {
  assert.deepEqual(Object.keys(WF.jobs), JOBS);
  assert.equal(Object.hasOwn(WF.jobs.fetch, "needs"), false);
  assert.equal(WF.jobs.fix.needs, "fetch");
  assert.equal(WF.jobs.publish.needs, "fix");
  for (const job of JOBS) assert.ok(Number.isInteger(WF.jobs[job]["timeout-minutes"]) && WF.jobs[job]["timeout-minutes"] > 0, job);
});

test("template: every action pinned to a full sha; no `run:` expands an expression; every step uses or runs", () => {
  for (const job of JOBS)
    for (const step of stepsOf(WF, job)) {
      assert.ok(typeof step.uses === "string" || typeof step.run === "string", `${job}: a step that neither uses nor runs`);
      if (typeof step.uses === "string") assert.match(step.uses, /^[a-z0-9-]+\/[a-z0-9-]+@[0-9a-f]{40}$/, step.uses);
      if (typeof step.run === "string") assert.equal(step.run.includes("${{"), false, `${job}: ${step.run}`);
    }
  // The incident reaches the CLI through `env:` only.
  const fetchStep = stepsOf(WF, "fetch").find((s) => typeof s.run === "string");
  assert.equal(fetchStep.env.PHARN_INCIDENT, "${{ inputs.incident }}");
  assert.equal(fetchStep.env.PHARN_DEFAULT_BRANCH, "${{ github.event.repository.default_branch }}");
  // --handoff and --publish read the same input, each from its own step's `env:`.
  for (const [job, mode] of [
    ["fix", "--handoff"],
    ["publish", "--publish"],
  ]) {
    const step = stepsOf(WF, job).find((s) => typeof s.run === "string" && s.run.includes(`fix-workflow.mjs ${mode}`));
    assert.equal(step.env.PHARN_INCIDENT, "${{ inputs.incident }}", `${job}: ${mode} gets the incident`);
  }
});

test("template: the job contract — the CLI lines parse, and each artifact one job uploads is the one the next reads", () => {
  const cliArgv = (run) => {
    const m = /^node pharn\/floor\/fix-workflow\.mjs (.+)$/.exec(run);
    assert.ok(m, run);
    return m[1].split(" ").map((a) => a.replace(/^"\$RUNNER_TEMP(.*)"$/, "/runner/temp$1"));
  };
  const cliRuns = (job) => runsOf(WF, job).filter((r) => r.startsWith("node pharn/floor/fix-workflow.mjs"));
  const modes = JOBS.map((job) => cliRuns(job).map((r) => parseArgs(cliArgv(r))));
  assert.deepEqual(
    modes.map((ms) => ms.map((a) => a.ok && a.mode)),
    [["fetch"], ["handoff"], ["publish"]]
  );
  const up = (job) => stepsOf(WF, job).find((s) => String(s.uses).startsWith("actions/upload-artifact@")).with;
  const down = (job) => stepsOf(WF, job).find((s) => String(s.uses).startsWith("actions/download-artifact@")).with;
  // fetch → fix
  assert.equal(modes[0][0].out, "/runner/temp/pharn-fix-task");
  assert.equal(up("fetch").path, "${{ runner.temp }}/pharn-fix-task");
  assert.equal(down("fix").name, up("fetch").name);
  assert.equal(down("fix").path, "pharn/.run/fix-workflow");
  assert.ok(
    runsOf(WF, "fix").includes(`claude -p "/pharn-loop --fix pharn/.run/fix-workflow/${TASK_FILE}" --permission-mode auto`),
    "the loop reads the downloaded task by its fixed path"
  );
  // fix → publish
  assert.equal(modes[1][0].out, "/runner/temp/pharn-fix-handoff");
  assert.equal(up("fix").path, "${{ runner.temp }}/pharn-fix-handoff");
  assert.equal(down("publish").name, up("fix").name);
  assert.equal(down("publish").path, up("fix").path);
  assert.equal(modes[2][0].from, "/runner/temp/pharn-fix-handoff");
});

test("template: Claude Code is installed once at an exact version; the loop step holds the model key and no other secret", () => {
  const installs = JOBS.flatMap((job) => runsOf(WF, job)).filter((r) => r.includes("npm install --global"));
  assert.equal(installs.length, 1);
  assert.match(installs[0], /^npm install --global @anthropic-ai\/claude-code@\d+\.\d+\.\d+$/);
  const loop = stepsOf(WF, "fix").find((s) => typeof s.run === "string" && s.run.startsWith("claude "));
  assert.deepEqual(loop.env, { ANTHROPIC_API_KEY: "${{ secrets.ANTHROPIC_API_KEY }}" });
  // Only the publish job sees the job token, and only through GH_TOKEN.
  const tokenJobs = JOBS.filter((job) => stringsOf(WF.jobs[job]).some((s) => s.includes("github.token")));
  assert.deepEqual(tokenJobs, ["publish"]);
});

test("template (e) + docs: the copy command, the .github/ rule, the unmeasured status and the one-model-run semantics", () => {
  for (const s of [
    COPY_COMMAND,
    "never writes into .github/",
    "STATUS: UNMEASURED",
    "CORE-508",
    "CORE-655",
    "CORE-536",
    "stops in job `fetch` once the first has pushed",
    "a later dispatch retries",
    "ANTHROPIC_API_KEY",
    "CLAUDE_CODE_OAUTH_TOKEN",
  ])
    assert.ok(TEMPLATE.includes(s), `the template header says ${JSON.stringify(s)}`);
  const docs = readFileSync(join(ROOT, "docs", "pipeline.md"), "utf8");
  for (const s of [COPY_COMMAND, "never writes into `.github/`", "unmeasured", "CORE-508", "CORE-655", "pharn/floor/fix-workflow.yml"])
    assert.ok(docs.includes(s), `docs/pipeline.md says ${JSON.stringify(s)}`);
});

test("template (d): pharn-install.json installs the template where it sits, on the floor surface", () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, "pharn-install.json"), "utf8"));
  const entries = JSON.stringify(manifest).match(/\{"path":"pharn\/floor\/fix-workflow\.yml"[^}]*\}/g);
  assert.equal(entries?.length, 1);
  const entry = JSON.parse(entries[0]);
  assert.equal(entry.dest, "pharn/floor/fix-workflow.yml");
  assert.equal(entry.surface, "floor");
  assert.ok(!JSON.stringify(manifest).includes('"dest":".github/'), "nothing installs into .github/");
});

test("CLOSEOUT_MAX is loop-publish.mjs DOC_MAX; LOOP_PUBLISH sits beside this CLI", () => {
  assert.equal(CLOSEOUT_MAX, DOC_MAX);
  const record = readFileSync(join(HERE, "check-loop-record.mjs"), "utf8");
  assert.ok(
    record.includes(`Buffer.alloc(${WITNESS_MAX + 1})`) && record.includes(`over ${WITNESS_MAX} bytes`),
    "WITNESS_MAX is the record check's cap"
  );
  assert.ok(record.includes(`"pharn-loop", name, "${WITNESS_FILE}"`), "the witness name is the record check's");
  assert.equal(LOOP_PUBLISH, join(HERE, "loop-publish.mjs"));
  assert.ok(REFUSALS.every((c) => /^[a-z-]+$/.test(c)));
  assert.deepEqual(HOOKLESS_ENV, {
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "core.hooksPath",
    GIT_CONFIG_VALUE_0: "/dev/null",
    GIT_LFS_SKIP_SMUDGE: "1",
    GIT_TERMINAL_PROMPT: "0",
  });
});

// ── (2) the CLI, injected ────────────────────────────────────────────────────────────────────────────────────

test("parseArgs: one mode, its options once each, absolute paths only", () => {
  assert.deepEqual(parseArgs(["--fetch", "--out", "/o"]), { ok: true, mode: "fetch", out: "/o", from: undefined, worktree: undefined });
  assert.equal(parseArgs(["--publish", "--worktree", "/w", "--from", "/f"]).from, "/f");
  for (const bad of [
    [],
    ["--fetch"],
    ["--fetch", "--out", "rel"],
    ["--fetch", "--out", ""],
    ["--fetch", "--out", "/a\0b"],
    ["--fetch", "--out", "/o", "--out", "/p"],
    ["--handoff", "--from", "/o"],
    ["--publish", "--from", "/f", "--from", "/g"],
    ["--publish", "--from", "/f"],
    ["--fetch", "--handoff", "/o"],
    ["--other", "--out", "/o"],
    "--fetch",
  ])
    assert.equal(parseArgs(bad).ok, false, JSON.stringify(bad));
});

function tmpRoot() {
  return realpathSync(mkdtempSync(join(tmpdir(), "fix-workflow-")));
}
const envOf = (over = {}) => ({
  PHARN_INCIDENT: ID,
  PHARN_DEFAULT_BRANCH: "main",
  GITHUB_REF: "refs/heads/main",
  GITHUB_SHA: SHA,
  GITHUB_REPOSITORY: "acme/shop",
  ACTIONS_ID_TOKEN_REQUEST_URL: "https://oidc.example.invalid/token?api-version=2.0",
  ACTIONS_ID_TOKEN_REQUEST_TOKEN: "request-token",
  ...over,
});
function recGit(result = { status: 0, stdout: "", stderr: "" }) {
  const calls = [];
  return { calls, git: (args) => (calls.push(args), typeof result === "function" ? result(args) : result) };
}
function recFetch(answers) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const a = answers[calls.length - 1];
    if (a === undefined) throw new Error("an unexpected fetch");
    if (a instanceof Error) throw a;
    return typeof a === "function" ? a() : a;
  };
  return { calls, impl };
}
const oidcOk = () => new Response(JSON.stringify({ count: 1, value: TOKEN }), { status: 200 });
const taskOk =
  (bytes = VALID) =>
  () =>
    new Response(bytes, { status: 200 });
const withTask = (over) => Buffer.from(JSON.stringify({ ...JSON.parse(VALID.toString("utf8")), ...over }));

test("--fetch positive control: one ls-remote, then exactly two requests (OIDC for pharn.dev, then the task), two files", async () => {
  const root = tmpRoot();
  try {
    const out = join(root, "out");
    const g = recGit();
    const f = recFetch([oidcOk, taskOk()]);
    const r = await fetchTask({ env: envOf(), out, fetchImpl: f.impl, git: g.git });
    assert.equal(r.exit, EXIT.OK, r.detail);
    assert.deepEqual(g.calls, [["ls-remote", "--heads", "origin"]]);
    assert.equal(f.calls.length, 2);
    const oidc = new URL(f.calls[0].url);
    assert.equal(oidc.origin, "https://oidc.example.invalid");
    assert.equal(oidc.searchParams.get("audience"), AUDIENCE);
    assert.equal(oidc.searchParams.get("api-version"), "2.0");
    assert.equal(f.calls[0].init.headers.Authorization, "bearer request-token");
    assert.equal(f.calls[1].url, `${API_ORIGIN}${TASK_ROUTE}${ID}`);
    assert.equal(f.calls[1].init.headers.Authorization, `Bearer ${TOKEN}`);
    for (const c of f.calls) {
      assert.equal(c.init.redirect, "error");
      assert.ok(c.init.signal instanceof AbortSignal);
    }
    assert.equal(r.lines[0], `::add-mask::${TOKEN}`);
    assert.equal(r.lines.slice(1).join("\n").includes(TOKEN), false, "the token is printed only in the mask line");
    assert.equal(r.lines.join("\n").includes("src/cart/total.js"), false, "the task is never printed");
    assert.deepEqual(readFileSync(join(out, TASK_FILE)), VALID);
    assert.deepEqual(JSON.parse(readFileSync(join(out, BUILD_REF_FILE), "utf8")), {
      schema: BUILD_REF_SCHEMA,
      incident: ID,
      ref: "refs/heads/main",
      sha: SHA,
      production_commit: "3f9c2a1b4d5e6f708192a3b4c5d6e7f809a1b2c3",
    });
    // A second run into the same directory never overwrites the first's files.
    const again = await fetchTask({ env: envOf(), out, fetchImpl: recFetch([oidcOk, taskOk()]).impl, git: recGit().git });
    assert.equal(again.refusal, "write-refused");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("--fetch (a): an invalid id, a non-default ref, a bad environment or no OIDC stops with ZERO git and fetch calls", async () => {
  const cases = [
    ...["", "a".repeat(65), "a b", "a/b", "..", "$(x)", "a\nb", "a\0b", "zażółć", "a.b", 42, undefined].map((id) => [
      { PHARN_INCIDENT: id },
      "bad-incident",
    ]),
    [{ GITHUB_REF: "refs/heads/feature" }, "not-default-branch"],
    [{ GITHUB_REF: "refs/tags/main" }, "not-default-branch"],
    [{ GITHUB_REF: "refs/pull/1/merge" }, "not-default-branch"],
    [{ PHARN_DEFAULT_BRANCH: "" }, "not-default-branch"],
    [{ PHARN_DEFAULT_BRANCH: undefined }, "not-default-branch"],
    [{ GITHUB_SHA: "nope" }, "bad-environment"],
    [{ GITHUB_REPOSITORY: "acme" }, "bad-environment"],
    [{ GITHUB_REPOSITORY: "acme/shop\n::warning::x" }, "bad-environment"],
    [{ ACTIONS_ID_TOKEN_REQUEST_URL: undefined }, "no-oidc"],
    [{ ACTIONS_ID_TOKEN_REQUEST_TOKEN: "" }, "no-oidc"],
    // The first check wins: a bad id on a wrong ref is reported as the id.
    [{ PHARN_INCIDENT: "a b", GITHUB_REF: "refs/heads/x" }, "bad-incident"],
  ];
  for (const [over, code] of cases) {
    const g = recGit();
    const f = recFetch([]);
    const r = await fetchTask({ env: envOf(over), out: "/nonexistent/never-written", fetchImpl: f.impl, git: g.git });
    assert.equal(r.refusal, code, JSON.stringify(over));
    assert.equal(r.exit, EXIT.REFUSED);
    assert.equal(g.calls.length, 0, `git called for ${JSON.stringify(over)}`);
    assert.equal(f.calls.length, 0, `fetch called for ${JSON.stringify(over)}`);
  }
  for (const env of [null, undefined, "x", {}]) assert.equal(preflight(env).refusal, "bad-incident");
  assert.equal(preflight(envOf({ PHARN_INCIDENT: "a".repeat(64) })).ok, true, "64 characters is the boundary");
});

test("isFixBranchOf / publishedBranches: the branches the loop could push for an incident, by the floor's own functions", () => {
  for (const b of [BRANCH, `${BRANCH}-2`, `${BRANCH}-10`, `${BRANCH}-3-2`]) assert.equal(isFixBranchOf(ID, b), true, b);
  for (const b of [
    `${BRANCH}x`,
    `pharn-loop/${SLUG.slice(0, -1)}`,
    SLUG,
    `refs/heads/${BRANCH}`,
    `${BRANCH}-`,
    `${BRANCH}-a`,
    `${BRANCH}/x`,
    "pharn-loop/fix-other",
    "main",
    42,
    null,
  ])
    assert.equal(isFixBranchOf(ID, b), false, String(b));
  // BOUND (stated in the CLI header): `abc` refuses on `abc-2`'s branch — the safe direction.
  assert.equal(isFixBranchOf("abc", "pharn-loop/fix-abc-2"), true);
  const ls = [`${"1".repeat(40)}\trefs/heads/main`, `${"2".repeat(40)}\trefs/heads/${BRANCH}-2`, `x\trefs/heads/${BRANCH}`, ""].join("\n");
  assert.deepEqual(publishedBranches(ls, ID), [`${BRANCH}-2`]);
});

// Real git over scratch repositories.
const REAL_GIT = (() => {
  for (const d of (process.env.PATH ?? "").split(":")) {
    const p = join(d, "git");
    if (d && spawnSync(p, ["--version"], { encoding: "utf8" }).status === 0) return p;
  }
  return "git";
})();

function gitFixture() {
  const root = tmpRoot();
  writeFileSync(join(root, "gitconfig"), "");
  const genv = { ...process.env, GIT_CONFIG_GLOBAL: join(root, "gitconfig"), GIT_CONFIG_NOSYSTEM: "1" };
  delete genv.CLAUDECODE;
  for (const k of Object.keys(genv)) if (k.startsWith("GIT_") && !["GIT_CONFIG_GLOBAL", "GIT_CONFIG_NOSYSTEM"].includes(k)) delete genv[k];
  const g = (cwd, ...args) => {
    const r = spawnSync(REAL_GIT, args, { cwd, encoding: "utf8", env: genv });
    assert.equal(r.status, 0, `fixture: git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  /** A runner like the CLI's own (HOOKLESS_ENV), recording each argv. */
  const runner = (cwd) => {
    const calls = [];
    const git = (args) => {
      calls.push(args);
      const r = spawnSync(REAL_GIT, args, { cwd, encoding: "utf8", env: { ...genv, ...HOOKLESS_ENV } });
      return { status: r.status, stdout: r.stdout || "", stderr: r.stderr || "" };
    };
    return { calls, git };
  };
  const bare = join(root, "remote.git");
  g(root, "init", "-q", "--bare", "-b", "main", bare);
  const seed = join(root, "seed");
  mkdirSync(seed);
  g(seed, "init", "-q", "-b", "main");
  g(seed, "config", "user.email", "t@example.invalid");
  g(seed, "config", "user.name", "t");
  g(seed, "config", "commit.gpgsign", "false");
  writeFileSync(join(seed, ".gitignore"), "pharn/.run/\n");
  writeFileSync(join(seed, "README"), "seed\n");
  g(seed, "add", "-A");
  g(seed, "commit", "-q", "-m", "seed");
  g(seed, "push", "-q", bare, "HEAD:refs/heads/main");
  const base = g(seed, "rev-parse", "HEAD");
  /** A clone of the bare remote at main, its origin the remote (or `url`). */
  const clone = (name, url = bare) => {
    const dir = join(root, name);
    g(root, "clone", "-q", bare, dir);
    g(dir, "config", "user.email", "t@example.invalid");
    g(dir, "config", "user.name", "t");
    g(dir, "config", "commit.gpgsign", "false");
    if (url !== bare) g(dir, "config", "remote.origin.url", url);
    return dir;
  };
  return { root, genv, g, runner, bare, seed, base, clone, done: () => rmSync(root, { recursive: true, force: true }) };
}

test("--fetch existing-branch check over a bare remote: this incident's branch stops the run before any request", async () => {
  const fx = gitFixture();
  try {
    const work = fx.clone("work");
    const run = async () => {
      const r = fx.runner(work);
      const f = recFetch([oidcOk, taskOk()]);
      const res = await fetchTask({ env: envOf(), out: join(fx.root, `out-${Math.random()}`), fetchImpl: f.impl, git: r.git });
      return { res, gitCalls: r.calls, fetchCalls: f.calls.length };
    };
    // Unrelated heads only: the run proceeds to both requests.
    for (const b of ["pharn-loop/fix-other", `${BRANCH}x`, "feature/x"]) fx.g(fx.seed, "push", "-q", fx.bare, `HEAD:refs/heads/${b}`);
    let r = await run();
    assert.equal(r.res.exit, EXIT.OK, r.res.detail);
    assert.equal(r.fetchCalls, 2);
    // This incident's `-2` branch (a fresh-name run) stops it.
    fx.g(fx.seed, "push", "-q", fx.bare, `HEAD:refs/heads/${BRANCH}-2`);
    r = await run();
    assert.equal(r.res.refusal, "already-published");
    assert.match(r.res.detail, /pharn-loop\/fix-inc-7hq2-2/);
    assert.equal(r.fetchCalls, 0);
    assert.deepEqual(r.gitCalls, [["ls-remote", "--heads", "origin"]]);
    // The plain branch, alone, stops it.
    fx.g(fx.bare, "update-ref", "-d", `refs/heads/${BRANCH}-2`);
    fx.g(fx.seed, "push", "-q", fx.bare, `HEAD:refs/heads/${BRANCH}`);
    r = await run();
    assert.equal(r.res.refusal, "already-published");
    assert.equal(r.fetchCalls, 0);
    // An origin that cannot be read fails closed.
    fx.g(work, "config", "remote.origin.url", join(fx.root, "missing.git"));
    r = await run();
    assert.equal(r.res.refusal, "remote-unreadable");
    assert.equal(r.fetchCalls, 0);
  } finally {
    fx.done();
  }
});

test("★ CLI --fetch: the published branch stops the real process (default git runner) with exit 2 and the named reason", () => {
  const fx = gitFixture();
  try {
    const work = fx.clone("work");
    fx.g(fx.seed, "push", "-q", fx.bare, `HEAD:refs/heads/${BRANCH}`);
    const env = { ...fx.genv, ...envOf({ ACTIONS_ID_TOKEN_REQUEST_URL: "http://127.0.0.1:9/never" }) };
    const r = spawnSync(process.execPath, [CLI, "--fetch", "--out", join(fx.root, "out")], { cwd: work, encoding: "utf8", env });
    assert.equal(r.status, EXIT.REFUSED, r.stderr);
    assert.match(r.stderr, /^fix-workflow: REFUSED already-published — /);
    assert.equal(existsSync(join(fx.root, "out")), false);
    const u = spawnSync(process.execPath, [CLI], { cwd: work, encoding: "utf8", env });
    assert.equal(u.status, EXIT.REFUSED);
    assert.match(u.stderr, /REFUSED usage/);
  } finally {
    fx.done();
  }
});

test("--fetch refusals after the check, each once: OIDC, the request, the size, the schema, the incident, the repository", async () => {
  const cases = [
    [[() => new Response("no", { status: 403 })], "oidc-failed", 0],
    [[() => new Response("not json", { status: 200 })], "oidc-failed", 0],
    [[() => new Response(JSON.stringify({ value: "a\n::set-output name=x::y" }), { status: 200 })], "oidc-failed", 0],
    [[() => new Response(JSON.stringify({ value: 7 }), { status: 200 })], "oidc-failed", 0],
    [[new TypeError("network")], "oidc-failed", 0],
    [[oidcOk, () => new Response("", { status: 404 })], "fetch-failed", 1],
    [[oidcOk, new TypeError("redirect")], "fetch-failed", 1],
    [[oidcOk, taskOk(Buffer.alloc(MAX_TASK_BYTES + 1, 0x20))], "too-large", 1],
    [[oidcOk, taskOk(Buffer.from("{}"))], "task-invalid", 1],
    [[oidcOk, taskOk(Buffer.from("not json"))], "task-invalid", 1],
    [[oidcOk, taskOk(withTask({ incident: "inc_other" }))], "incident-mismatch", 1],
    [[oidcOk, taskOk(withTask({ repository: "acme/other" }))], "repository-mismatch", 1],
  ];
  const root = tmpRoot();
  try {
    for (const [i, [answers, code, masks]] of cases.entries()) {
      const out = join(root, `out-${i}`);
      const r = await fetchTask({ env: envOf(), out, fetchImpl: recFetch(answers).impl, git: recGit().git });
      assert.equal(r.refusal, code, `case ${i}`);
      assert.equal(r.exit, EXIT.REFUSED);
      assert.equal((r.lines ?? []).length, masks, `case ${i}: the mask line is printed once the token is held`);
      assert.equal(r.detail.includes(TOKEN), false);
      assert.equal(existsSync(join(out, TASK_FILE)), false, `case ${i}: no task file`);
    }
    // ASCII case is ignored in the repository comparison.
    const ok = await fetchTask({
      env: envOf(),
      out: join(root, "case"),
      fetchImpl: recFetch([oidcOk, taskOk(withTask({ repository: "ACME/Shop" }))]).impl,
      git: recGit().git,
    });
    assert.equal(ok.exit, EXIT.OK, ok.detail);

    // A response with no body stream is read whole, and still refused over the cap.
    const bodiless = (bytes) => () => ({ status: 200, body: null, arrayBuffer: async () => Uint8Array.from(bytes).buffer });
    const oidcBodiless = bodiless(Buffer.from(JSON.stringify({ count: 1, value: TOKEN })));
    const whole = await fetchTask({
      env: envOf(),
      out: join(root, "bodiless"),
      fetchImpl: recFetch([oidcBodiless, bodiless(VALID)]).impl,
      git: recGit().git,
    });
    assert.equal(whole.exit, EXIT.OK, whole.detail);
    assert.deepEqual(readFileSync(join(root, "bodiless", TASK_FILE)), VALID);
    const big = await fetchTask({
      env: envOf(),
      out: join(root, "bodiless-big"),
      fetchImpl: recFetch([oidcBodiless, bodiless(Buffer.alloc(MAX_TASK_BYTES + 1, 0x20))]).impl,
      git: recGit().git,
    });
    assert.equal(big.refusal, "too-large");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

/** A green closeout document as loop-closeout.mjs writes it (its DOC_KEYS), with overrides. */
function greenDoc(over = {}) {
  return {
    schema: CLOSEOUT_SCHEMA,
    feature: SLUG,
    exit: 0,
    refusal: null,
    outcome: `committed ${BRANCH}`,
    decision: "STOP_GREEN",
    mode: "full",
    blocked: null,
    record_check: "GREEN",
    decision_check: "GREEN",
    run_stop: "ok",
    ledger: "emitted",
    ledger_check: "GREEN",
    report: "rendered",
    freshness: "FRESH",
    excluded_gates: null,
    known_risk: null,
    incident: ID, // 7.35.0 (CORE-655): a green fix run's closeout names its checked incident
    left_dirty: null,
    branch: BRANCH,
    commit: "c".repeat(40),
    checkout: BRANCH,
    released: true,
    ...over,
  };
}

test("checkDoc: the green shape passes; every other shape is refused, never thrown", () => {
  assert.deepEqual(Object.keys(greenDoc()), [...DOC_KEYS], "the fixture is the closeout's own key list");
  assert.deepEqual(checkDoc(greenDoc(), SLUG), { ok: true, feature: SLUG, branch: BRANCH, commit: "c".repeat(40) });
  assert.equal(checkDoc(greenDoc({ branch: `${BRANCH}-2`, outcome: `committed ${BRANCH}-2` }), SLUG).ok, true);
  const cases = [
    [greenDoc({ schema: "x" }), SLUG, "closeout-malformed"],
    [greenDoc(), "other", "closeout-malformed"],
    [greenDoc({ feature: "../x" }), "../x", "closeout-malformed"],
    [greenDoc({ exit: 3, outcome: "not committed: blocked" }), SLUG, "nothing-to-publish"],
    [greenDoc({ outcome: "committed elsewhere" }), SLUG, "nothing-to-publish"],
    [greenDoc({ branch: "main", outcome: "committed main" }), SLUG, "closeout-malformed"],
    [greenDoc({ commit: "HEAD" }), SLUG, "closeout-malformed"],
    [{ toString: 1 }, SLUG, "closeout-malformed"],
    [null, SLUG, "closeout-malformed"],
    [[greenDoc()], SLUG, "closeout-malformed"],
    ["text", SLUG, "closeout-malformed"],
  ];
  for (const [doc, name, code] of cases) assert.equal(checkDoc(doc, name).refusal, code, JSON.stringify(doc));
});

/** A model repository: the default branch at the base, a loop branch with one commit, a closeout document. */
function modelRepo(
  fx,
  {
    name = "model",
    feature = SLUG,
    branch = BRANCH,
    doc = (sha) => greenDoc({ feature, branch, outcome: `committed ${branch}`, checkout: branch, commit: sha }),
    alsoCommit = null,
  } = {}
) {
  const dir = fx.clone(name);
  fx.g(dir, "switch", "-q", "-c", branch);
  if (alsoCommit !== null) alsoCommit(dir);
  const fd = join(dir, "pharn", "features", feature);
  mkdirSync(fd, { recursive: true });
  writeFileSync(
    join(fd, "LOOP.md"),
    "---\ndecision: STOP_GREEN\niterations: 1\ncap: 3\ncommit: unknown\ndate: 2026-12-06\n" +
      `isolation: ${ISO}\n---\n\n` +
      `# LOOP — ${feature}\n\n## Handoff\n\n### investigated\n\nx\n\n### learned\n\nx\n\n### next_steps\n\nx\n`
  );
  writeFileSync(join(fd, "RUN-REPORT.md"), `# RUN REPORT — ${feature}\n\nthe committed report\n`);
  fx.g(dir, "add", "-A");
  fx.g(dir, "commit", "-q", "-m", `pharn-loop(${feature}): STOP_GREEN after 1 iteration(s)`);
  const sha = fx.g(dir, "rev-parse", "HEAD");
  const run = join(dir, "pharn", ".run", "pharn-loop", feature);
  mkdirSync(run, { recursive: true });
  if (doc !== null) writeFileSync(join(run, CLOSEOUT_FILE), typeof doc === "function" ? JSON.stringify(doc(sha)) : doc);
  writeFileSync(join(run, WITNESS_FILE), `${ISO}\n`);
  return { dir, sha, run };
}

test("--handoff: one green closeout → a bundle of the branch over the base, and the document's exact bytes", () => {
  const fx = gitFixture();
  try {
    const m = modelRepo(fx);
    const out = join(fx.root, "handoff");
    const r = fx.runner(m.dir);
    const res = handoff({ root: m.dir, env: { GITHUB_SHA: fx.base, PHARN_INCIDENT: ID }, out, git: r.git });
    assert.equal(res.exit, EXIT.OK, res.detail);
    assert.deepEqual(r.calls, [["bundle", "create", join(out, BUNDLE_FILE), `refs/heads/${BRANCH}`, `^${fx.base}`]]);
    assert.deepEqual(readFileSync(join(out, CLOSEOUT_FILE)), readFileSync(join(m.run, CLOSEOUT_FILE)));
    assert.equal(readFileSync(join(out, WITNESS_FILE), "utf8"), `${ISO}\n`);
    assert.equal(fx.g(m.dir, "bundle", "list-heads", join(out, BUNDLE_FILE)), `${m.sha} refs/heads/${BRANCH}`);
    assert.match(res.lines[0], new RegExp(`handed off ${BRANCH} at ${m.sha}`));
  } finally {
    fx.done();
  }
});

test("--handoff refusals: none, blocked, two, a link, a bad shape, a bad environment, a missing branch, an existing copy", () => {
  const fx = gitFixture();
  try {
    const m = modelRepo(fx);
    const env = { GITHUB_SHA: fx.base, PHARN_INCIDENT: ID };
    let n = 0;
    const run = (over = {}) => {
      const out = join(fx.root, `h-${n++}`);
      return handoff({ root: m.dir, env, out, git: fx.runner(m.dir).git, ...over });
    };
    const docPath = join(m.run, CLOSEOUT_FILE);
    const green = readFileSync(docPath);
    const put = (text) => writeFileSync(docPath, text);

    assert.equal(run({ env: { GITHUB_SHA: "x", PHARN_INCIDENT: ID } }).refusal, "bad-environment");
    assert.equal(run({ env: { GITHUB_SHA: fx.base } }).refusal, "bad-environment", "no PHARN_INCIDENT");
    assert.equal(run({ env: { GITHUB_SHA: fx.base, PHARN_INCIDENT: "inc_other" } }).refusal, "not-this-incident");
    // The fresh-name suffix form is still this incident's.
    const suffixed = modelRepo(fx, { name: "model-2", feature: `${SLUG}-2`, branch: `pharn-loop/${SLUG}-2` });
    const s = handoff({ root: suffixed.dir, env, out: join(fx.root, "suffixed"), git: fx.runner(suffixed.dir).git });
    assert.equal(s.exit, EXIT.OK, s.detail);
    const none = handoff({ root: fx.seed, env, out: join(fx.root, "none"), git: fx.runner(fx.seed).git });
    assert.equal(none.refusal, "nothing-to-publish");
    assert.equal(none.exit, EXIT.NOTHING);

    put(JSON.stringify(greenDoc({ exit: 3, outcome: "not committed: blocked", commit: m.sha })));
    assert.equal(run().exit, EXIT.NOTHING, "a blocked run is exit 3");
    put('{"toString":1}');
    assert.equal(run().refusal, "closeout-malformed");
    put("not json");
    assert.equal(run().refusal, "closeout-malformed");
    put(JSON.stringify(greenDoc({ branch: "main", outcome: "committed main", commit: m.sha })));
    assert.equal(run().refusal, "closeout-malformed");
    put(JSON.stringify(greenDoc({ branch: `${BRANCH}-9`, outcome: `committed ${BRANCH}-9`, commit: m.sha })));
    assert.equal(run().refusal, "bundle-failed", "a branch that does not exist cannot be bundled");
    put(Buffer.alloc(CLOSEOUT_MAX + 1, 0x20));
    assert.equal(run().refusal, "closeout-malformed");
    put(green);

    // The isolation witness: absent, or a link, is refused.
    const witness = join(m.run, WITNESS_FILE);
    rmSync(witness);
    assert.equal(run().refusal, "witness-unreadable");
    const elsewhereWitness = join(fx.root, "elsewhere-witness.json");
    writeFileSync(elsewhereWitness, `${ISO}\n`);
    symlinkSync(elsewhereWitness, witness);
    assert.equal(run().refusal, "witness-unreadable");
    rmSync(witness);
    writeFileSync(witness, `${ISO}\n`);

    // A second closeout, of another feature, makes the choice ambiguous.
    const other = join(m.dir, "pharn", ".run", "pharn-loop", "fix-other");
    mkdirSync(other);
    writeFileSync(join(other, CLOSEOUT_FILE), green);
    assert.equal(run().refusal, "closeout-ambiguous");
    rmSync(other, { recursive: true });

    // A linked document, and a linked run directory.
    const elsewhere = join(fx.root, "elsewhere.json");
    writeFileSync(elsewhere, green);
    rmSync(docPath);
    symlinkSync(elsewhere, docPath);
    assert.equal(run().refusal, "closeout-malformed");
    rmSync(docPath);
    writeFileSync(docPath, green);
    const linked = join(m.dir, "pharn", ".run", "pharn-loop", "fix-linked");
    const target = join(fx.root, "linked-run");
    mkdirSync(target);
    writeFileSync(join(target, CLOSEOUT_FILE), green);
    symlinkSync(target, linked);
    assert.equal(run().refusal, "closeout-malformed");
    rmSync(linked);

    // An output directory that cannot be created (its parent is a file) is refused, never thrown.
    writeFileSync(join(fx.root, "a-file"), "x");
    assert.equal(handoff({ root: m.dir, env, out: join(fx.root, "a-file", "out"), git: fx.runner(m.dir).git }).refusal, "write-refused");

    // An output directory that already holds a closeout copy is never overwritten.
    const out = join(fx.root, "taken");
    mkdirSync(out);
    writeFileSync(join(out, CLOSEOUT_FILE), "first");
    assert.equal(handoff({ root: m.dir, env, out, git: fx.runner(m.dir).git }).refusal, "write-refused");
    assert.equal(readFileSync(join(out, CLOSEOUT_FILE), "utf8"), "first");

    assert.equal(run().exit, EXIT.OK, "control: the restored document hands off");
  } finally {
    fx.done();
  }
});

/** The model repository's handoff, made by the exported function. */
function handedOff(fx, m) {
  const out = join(fx.root, "handoff");
  const res = handoff({ root: m.dir, env: { GITHUB_SHA: fx.base, PHARN_INCIDENT: ID }, out, git: fx.runner(m.dir).git });
  assert.equal(res.exit, EXIT.OK, res.detail);
  return out;
}

test("--publish: fetches the one ref, adds the worktree, places the document, runs loop-publish there; its status passes", () => {
  const fx = gitFixture();
  try {
    const m = modelRepo(fx);
    const from = handedOff(fx, m);
    const pub = fx.clone("publish");
    const worktree = join(fx.root, "wt");
    const spawned = [];
    const r = fx.runner(pub);
    const res = publish({
      root: pub,
      env: { PHARN_INCIDENT: ID },
      from,
      worktree,
      git: r.git,
      spawnPublish: (args, cwd) => (spawned.push({ args, cwd }), 4),
    });
    assert.equal(res.exit, 4, "loop-publish's status is the exit");
    assert.equal(res.refusal, null);
    assert.deepEqual(spawned, [{ args: ["--feature", SLUG, "--branch", BRANCH], cwd: worktree }]);
    assert.deepEqual(r.calls, [
      ["rev-parse", "--verify", "--quiet", `refs/heads/${BRANCH}`],
      ["fetch", "--no-tags", join(from, BUNDLE_FILE), `refs/heads/${BRANCH}:refs/heads/${BRANCH}`],
      ["worktree", "add", "--quiet", worktree, BRANCH],
    ]);
    assert.equal(fx.g(worktree, "rev-parse", "HEAD"), m.sha);
    assert.deepEqual(
      readFileSync(join(worktree, "pharn", ".run", "pharn-loop", SLUG, CLOSEOUT_FILE)),
      readFileSync(join(from, CLOSEOUT_FILE))
    );
    assert.equal(readFileSync(join(worktree, "pharn", ".run", "pharn-loop", SLUG, WITNESS_FILE), "utf8"), `${ISO}\n`);
  } finally {
    fx.done();
  }
});

test("--publish refusals: no document, a link, a bad shape, no bundle, a bad bundle, an existing branch or worktree — none spawns", () => {
  const fx = gitFixture();
  try {
    const m = modelRepo(fx);
    const from = handedOff(fx, m);
    const doc = readFileSync(join(from, CLOSEOUT_FILE));
    const bundle = readFileSync(join(from, BUNDLE_FILE));
    const pub = fx.clone("publish");
    let n = 0;
    const spawned = [];
    const run = (dir = from, root = pub, env = { PHARN_INCIDENT: ID }) =>
      publish({
        root,
        env,
        from: dir,
        worktree: join(fx.root, `wt-${n++}`),
        git: fx.runner(root).git,
        spawnPublish: () => (spawned.push(1), 0),
      });
    const variant = (fn) => {
      const dir = join(fx.root, `from-${n++}`);
      mkdirSync(dir);
      writeFileSync(join(dir, CLOSEOUT_FILE), doc);
      writeFileSync(join(dir, BUNDLE_FILE), bundle);
      writeFileSync(join(dir, WITNESS_FILE), `${ISO}\n`);
      fn(dir);
      return dir;
    };

    // The incident comes from this step's own environment, and the run's feature must be its slug.
    assert.equal(run(from, pub, {}).refusal, "bad-environment");
    assert.equal(run(from, pub, { PHARN_INCIDENT: "a b" }).refusal, "bad-environment");
    assert.equal(run(from, pub, { PHARN_INCIDENT: "inc_other" }).refusal, "not-this-incident");
    assert.equal(run(from, pub, { PHARN_INCIDENT: "inc_7Hq" }).refusal, "not-this-incident", "a prefix id is another incident");
    assert.equal(run(variant((d) => rmSync(join(d, CLOSEOUT_FILE)))).refusal, "nothing-to-publish");
    assert.equal(
      run(
        variant((d) => {
          rmSync(join(d, CLOSEOUT_FILE));
          symlinkSync(join(from, CLOSEOUT_FILE), join(d, CLOSEOUT_FILE));
        })
      ).refusal,
      "closeout-malformed"
    );
    assert.equal(run(variant((d) => writeFileSync(join(d, CLOSEOUT_FILE), '{"toString":1}'))).refusal, "closeout-malformed");
    assert.equal(
      run(variant((d) => writeFileSync(join(d, CLOSEOUT_FILE), JSON.stringify(greenDoc({ feature: "../x", commit: m.sha }))))).refusal,
      "closeout-malformed"
    );
    assert.equal(
      run(variant((d) => writeFileSync(join(d, CLOSEOUT_FILE), JSON.stringify(greenDoc({ exit: 3, outcome: "not committed: x" }))))).exit,
      EXIT.NOTHING
    );
    assert.equal(run(variant((d) => rmSync(join(d, WITNESS_FILE)))).refusal, "witness-unreadable");
    assert.equal(
      run(variant((d) => writeFileSync(join(d, WITNESS_FILE), Buffer.alloc(WITNESS_MAX + 1, 0x20)))).refusal,
      "witness-unreadable"
    );
    assert.equal(run(variant((d) => rmSync(join(d, BUNDLE_FILE)))).refusal, "bundle-unreadable");
    assert.equal(
      run(
        variant((d) => {
          rmSync(join(d, BUNDLE_FILE));
          mkdirSync(join(d, BUNDLE_FILE));
        })
      ).refusal,
      "bundle-unreadable"
    );
    assert.equal(run(variant((d) => writeFileSync(join(d, BUNDLE_FILE), "not a bundle"))).refusal, "bundle-unreadable");

    // The worktree path exists already.
    const taken = join(fx.root, "taken-wt");
    mkdirSync(taken);
    const wt = publish({
      root: pub,
      env: { PHARN_INCIDENT: ID },
      from,
      worktree: taken,
      git: fx.runner(pub).git,
      spawnPublish: () => (spawned.push(1), 0),
    });
    assert.equal(wt.refusal, "worktree-exists");

    // The branch exists already in the publish checkout (the refusal above fetched it there).
    assert.equal(run().refusal, "branch-exists");
    assert.equal(spawned.length, 0, "no refusal reaches loop-publish");
  } finally {
    fx.done();
  }
});

test("--publish: a branch that tracks a file where the closeout goes is refused, never overwritten, and nothing spawns", () => {
  const fx = gitFixture();
  try {
    const rel = join("pharn", ".run", "pharn-loop", SLUG, CLOSEOUT_FILE);
    const m = modelRepo(fx, {
      alsoCommit: (dir) => {
        mkdirSync(join(dir, dirname(rel)), { recursive: true });
        writeFileSync(join(dir, rel), "the branch's own bytes");
        fx.g(dir, "add", "-f", rel);
      },
    });
    const from = handedOff(fx, m);
    const pub = fx.clone("publish");
    const worktree = join(fx.root, "wt");
    const spawned = [];
    const res = publish({
      root: pub,
      env: { PHARN_INCIDENT: ID },
      from,
      worktree,
      git: fx.runner(pub).git,
      spawnPublish: () => (spawned.push(1), 0),
    });
    assert.equal(res.refusal, "closeout-place-failed");
    assert.equal(spawned.length, 0);
    assert.equal(readFileSync(join(worktree, rel), "utf8"), "the branch's own bytes");
  } finally {
    fx.done();
  }
});

// ── (3) ★ end to end through the real loop-publish ─────────────────────────────────────────────────────────

test("★ E2E: --handoff then --publish (the CLI) push the branch and open one draft PR through the real loop-publish; no hook runs", () => {
  const fx = gitFixture();
  try {
    const ORIGIN = "https://github.com/acme/shop.git";
    const m = modelRepo(fx);
    const bin = join(fx.root, "bin");
    const logs = join(fx.root, "logs");
    mkdirSync(bin);
    mkdirSync(logs);
    writeFileSync(
      join(bin, "gh"),
      "#!/bin/sh\n" +
        `{ for a in "$@"; do printf '%s\\037' "$a"; done; printf '\\n'; } >> "${join(logs, "gh.log")}"\n` +
        'if [ "$1" = label ]; then printf \'%s\\n\' \'[{"name":"agent"}]\'; exit 0; fi\n' +
        `if [ "$1" = pr ]; then cat > "${join(logs, "body.md")}"; echo https://github.com/acme/shop/pull/9; exit 0; fi\n` +
        "exit 99\n"
    );
    chmodSync(join(bin, "gh"), 0o755);
    const env = { ...fx.genv, PATH: `${bin}:${process.env.PATH}` };
    const cli = (cwd, args, extra = {}) =>
      spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: { ...env, ...extra } });

    const from = join(fx.root, "handoff");
    const h = cli(m.dir, ["--handoff", "--out", from], { GITHUB_SHA: fx.base, PHARN_INCIDENT: ID });
    assert.equal(h.status, EXIT.OK, h.stderr);

    // The publish checkout: origin is the GitHub URL, rewritten to the bare remote; a hook that would leave a marker.
    const pub = fx.clone("publish");
    fx.g(pub, "config", "remote.origin.url", ORIGIN);
    fx.g(pub, "config", `url.${fx.bare}.insteadOf`, ORIGIN);
    const marker = join(fx.root, "hook-ran");
    for (const hook of ["post-checkout", "pre-push", "reference-transaction"]) {
      writeFileSync(join(pub, ".git", "hooks", hook), `#!/bin/sh\necho ${hook} >> "${marker}"\n`);
      chmodSync(join(pub, ".git", "hooks", hook), 0o755);
    }
    const worktree = join(fx.root, "wt");
    const p = cli(pub, ["--publish", "--from", from, "--worktree", worktree], { PHARN_INCIDENT: ID });
    assert.equal(p.status, 0, p.stdout + p.stderr);
    assert.match(p.stdout, /fix-workflow: loop-publish exited 0/);
    assert.equal(fx.g(fx.bare, "rev-parse", `refs/heads/${BRANCH}`), m.sha, "the remote holds the branch at the loop's commit");
    const ghLog = readFileSync(join(logs, "gh.log"), "utf8").trim().split("\n");
    assert.equal(ghLog.length, 2, "one label read, one pull request");
    const pr = ghLog[1].split("\x1f");
    assert.deepEqual(pr.slice(0, 4), ["pr", "create", "--repo", "github.com/acme/shop"]);
    assert.ok(pr.includes("--draft") && pr.includes(BRANCH), "a draft pull request of the loop's branch");
    assert.match(readFileSync(join(logs, "body.md"), "utf8"), /the committed report/);
    assert.equal(existsSync(marker), false, "no hook ran during the worktree checkout or the push");
    // CONTROL (L60): without the hookless environment the same checkout runs its hook.
    fx.g(pub, "switch", "-q", "-c", "control");
    assert.equal(existsSync(marker), true, "control: a plain checkout runs the hook");
  } finally {
    fx.done();
  }
});

// ── (4) ★ a re-run of the failed `publish` job (7.37.2, fix-publish-retry) ────────────────────────────────────
// GitHub's "Re-run failed jobs" runs `publish` again in a new attempt of the same run: the same GITHUB_SHA, the same
// handoff artifact, a fresh runner, and an origin that already holds the branch the first attempt pushed before its
// pull request failed (loop-publish exit 4). That GitHub behaves so is ADVISORY (its docs, unmeasured here); what these
// cases pin is the code's part: `--publish` over that state opens the draft, and over another commit opens nothing.

/**
 * A gh stub on PATH: the label read answers the agent label; `pr create` exits `prStatus`. Each call is logged, and
 * `calls()` names the label read "label read" whichever form loop-publish uses for it (`gh label list` or a
 * `gh api graphql` read of one label), so these cases pin the publish path, not the shape of that read.
 */
function ghStub(fx, name, prStatus) {
  const bin = join(fx.root, `bin-${name}`);
  const log = join(fx.root, `gh-${name}.log`);
  mkdirSync(bin);
  const pr =
    prStatus === 0 ? "echo https://github.com/acme/shop/pull/9; exit 0" : `echo 'pull request create failed' >&2; exit ${prStatus}`;
  writeFileSync(
    join(bin, "gh"),
    "#!/bin/sh\n" +
      `{ for a in "$@"; do printf '%s\\037' "$a"; done; printf '\\n'; } >> "${log}"\n` +
      'if [ "$1" = label ]; then printf \'%s\\n\' \'[{"name":"agent"}]\'; exit 0; fi\n' +
      'if [ "$1" = api ]; then printf \'%s\\n\' \'{"data":{"repository":{"label":{"name":"agent"}}}}\'; exit 0; fi\n' +
      `if [ "$1" = pr ]; then cat > /dev/null; ${pr}; fi\n` +
      "exit 99\n"
  );
  chmodSync(join(bin, "gh"), 0o755);
  const name2 = (l) => {
    const [a, b] = l.split("\x1f");
    return a === "label" || a === "api" ? "label read" : `${a} ${b}`;
  };
  const calls = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : []).map(name2);
  return { path: `${bin}:${process.env.PATH}`, calls };
}

/** The publish checkout of one attempt: a fresh clone whose origin is the GitHub URL, rewritten to the bare remote. */
function attemptCheckout(fx, name) {
  const origin = "https://github.com/acme/shop.git";
  const pub = fx.clone(name);
  fx.g(pub, "config", "remote.origin.url", origin);
  fx.g(pub, "config", `url.${fx.bare}.insteadOf`, origin);
  return pub;
}

const publishCli = (fx, cwd, from, worktree, PATH) =>
  spawnSync(process.execPath, [CLI, "--publish", "--from", from, "--worktree", worktree], {
    cwd,
    encoding: "utf8",
    env: { ...fx.genv, PATH, PHARN_INCIDENT: ID },
  });
const closingDoc = (stdout) => JSON.parse(stdout.split("\n").find((l) => l.startsWith('{"schema":"pharn-loop-publish/1"')));

test("★ re-run: attempt 1 pushes and its pull request fails (exit 4); attempt 2, a fresh checkout over the same handoff, opens the one draft", () => {
  const fx = gitFixture();
  try {
    const m = modelRepo(fx);
    const from = join(fx.root, "handoff");
    const h = spawnSync(process.execPath, [CLI, "--handoff", "--out", from], {
      cwd: m.dir,
      encoding: "utf8",
      env: { ...fx.genv, GITHUB_SHA: fx.base, PHARN_INCIDENT: ID },
    });
    assert.equal(h.status, EXIT.OK, h.stderr);

    // Attempt 1: the push lands, the pull request is refused (the repository setting was off).
    const gh1 = ghStub(fx, "attempt-1", 1);
    const a1 = publishCli(fx, attemptCheckout(fx, "attempt-1"), from, join(fx.root, "wt-1"), gh1.path);
    assert.equal(a1.status, 4, a1.stdout + a1.stderr);
    assert.equal(fx.g(fx.bare, "rev-parse", `refs/heads/${BRANCH}`), m.sha, "attempt 1 left the branch on origin");
    assert.deepEqual(gh1.calls(), ["label read", "pr create"]);
    assert.equal(closingDoc(a1.stdout).pushed, true);

    // Attempt 2: a fresh runner — a new clone of the default branch, the SAME handoff directory, a working gh.
    const gh2 = ghStub(fx, "attempt-2", 0);
    const a2 = publishCli(fx, attemptCheckout(fx, "attempt-2"), from, join(fx.root, "wt-2"), gh2.path);
    assert.equal(a2.status, 0, a2.stdout + a2.stderr);
    assert.match(a2.stdout, /\[up to date\]/, "the push of the same commit changes nothing on origin");
    assert.equal(fx.g(fx.bare, "rev-parse", `refs/heads/${BRANCH}`), m.sha, "origin's branch is unchanged");
    assert.deepEqual(gh2.calls(), ["label read", "pr create"], "exactly one pull request, opened by attempt 2");
    const doc = closingDoc(a2.stdout);
    assert.equal(doc.exit, 0);
    assert.equal(doc.draft, true);
    assert.equal(doc.pr_url, "https://github.com/acme/shop/pull/9");
  } finally {
    fx.done();
  }
});

test("★ re-run control (L60): origin holding ANOTHER commit on the branch is never overwritten — exit 3, no pull request", () => {
  const fx = gitFixture();
  try {
    const m = modelRepo(fx);
    const from = handedOff(fx, m);
    // Someone else's commit on the loop branch, unrelated to the loop's: the push is not a fast-forward.
    const other = fx.clone("other");
    fx.g(other, "switch", "-q", "-c", BRANCH);
    writeFileSync(join(other, "OTHER"), "someone else's commit\n");
    fx.g(other, "add", "-A");
    fx.g(other, "commit", "-q", "-m", "another commit");
    fx.g(other, "push", "-q", "origin", `HEAD:refs/heads/${BRANCH}`);
    const theirs = fx.g(other, "rev-parse", "HEAD");
    assert.notEqual(theirs, m.sha);

    const gh = ghStub(fx, "control", 0);
    const r = publishCli(fx, attemptCheckout(fx, "attempt"), from, join(fx.root, "wt"), gh.path);
    assert.equal(r.status, 3, r.stdout + r.stderr);
    assert.equal(fx.g(fx.bare, "rev-parse", `refs/heads/${BRANCH}`), theirs, "no force push: origin keeps its commit");
    assert.deepEqual(gh.calls(), ["label read"], "no pull request is opened");
    assert.equal(closingDoc(r.stdout).pushed, false);
  } finally {
    fx.done();
  }
});
