// pharn/floor/closeout-names-core.mjs — the names a /pharn-loop closeout document is read by (7.37.1, #533
// closeout-names-core): its schema token, the green token of each record mode, the path the closeout keeps the
// document at, and the branch a run of a feature creates.
//
// ── WHY (P7 — the trigger) ───────────────────────────────────────────────────────────────────────────────────────
// .dev/features/loop-publish/REVIEW.md (L-axis, P3): loop-publish.mjs imported these four names from
// loop-closeout.mjs, which pulled the closeout's whole load graph (supervisor, spec-amend, pre-run-snapshot, …) into
// the publish step, and fix-workflow.mjs did the same. They moved here unchanged, so both readers load nothing else.
//
// ── ONE OWNER (L35) ──────────────────────────────────────────────────────────────────────────────────────────────
// loop-closeout.mjs (the writer), loop-publish.mjs and fix-workflow.mjs (the readers) import these from this file, and
// loop-closeout.mjs re-exports none of them. closeout-names-core.test.mjs scans pharn/floor/*.mjs so no other module
// defines or re-exports them, or spells the schema token (lexical: a definition under another name is not seen).
//
// NON-LLM. Zero imports (the suite checks it). No I/O, no network, no child processes.

/** The closing document's schema token (6.44.0; kept on disk since 7.28.0). */
export const SCHEMA = "pharn-loop-closeout/1";

/** The green token of each record mode. */
export const GREEN_TOKENS = Object.freeze({ full: "STOP_GREEN", quick: "STOP_GREEN_QUICK" });

/** The kept closing document (7.28.0): loop-closeout.mjs `recordDoc` writes it; loop-publish.mjs and
 *  fix-workflow.mjs read it. */
export const closeoutDocPath = (f) => `pharn/.run/pharn-loop/${f}/closeout.json`;

/** The branch a run of `feature` creates (pharn-loop/<name> or pharn-loop/<name>-<n>). */
export function isLoopBranchOf(feature, branch) {
  if (typeof branch !== "string") return false;
  const stem = `pharn-loop/${feature}`;
  return branch === stem || (branch.startsWith(`${stem}-`) && /^\d+$/.test(branch.slice(stem.length + 1)));
}
