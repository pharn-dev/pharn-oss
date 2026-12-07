#!/bin/sh
# gemini-hook-probe: the official pass. Three trials per case, in a fixed order, so logs/hook.jsonl line numbers
# are stable. h1-hooktrust-second must follow h1-hooktrust-first directly (it keeps the first one's home).
set -u
K=$(cd "$(dirname "$0")" && pwd)
cd "$K"
T=${TRIALS:-3}
for c in s0-smoke s1-write-nohooks \
  t1-untrusted-noflag t2-trustfile t3-donottrust-file t4-foldertrust-off t5-userhook-untrusted t6-skiptrust-flag t7-trust-env t8-skiptrust-userhook \
  a1-shipped-shims a2-claude-file-gemini-shape a3-gemini-file-claude-block a4-beforetool-exec-handlers a5-beforetool-shell-form a6-migrate-real \
  b1-create b2-edit b3-subst b4-abs-path \
  c1-shell c2-mcp c3-subagent c4-claude-matcher c5-gemini-matcher c6-native-matcher-routes \
  d1-exit2 d2-exit1 d3a-missing-script d3b-missing-binary d4-malformed d5-timeout d6-deny-json d6b-block-json d7-exit2-silent d8-exit1-onfailure d9-allow-then-deny \
  e1-subdir-root-config e2-subdir-sub-config e3-cd-in-session \
  f1-shipped-real f2-native-real-wrapped f3-native-real-direct; do
  node run.mjs "$c" "$T"
done
node run.mjs h1-hooktrust-first 1
node run.mjs h1-hooktrust-second 1
node run.mjs h1-hooktrust-second 1
echo ALL-DONE
