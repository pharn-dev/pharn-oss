#!/bin/sh
# gemini-hook-probe: (re)build the scratch git repository a case runs in.
#   make-repo.sh <dest> <variant>
# variant  bare   an empty project: README.md, src/app.js, sub/, pharn/CONSTITUTION.md (a stand-in file)
#          pharn  bare + PHARN's shipped .claude/settings.json and hook scripts, copied byte-for-byte from the
#                 pharn-oss checkout named by PHARN_SRC, the four trusted docs, and a pharn.config.json that
#                 carries skillsVersion (the "installed project" signal enforce-writes-scope.cjs reads)
set -eu
DEST=$1
VARIANT=$2
# PHARN_SRC: the pharn-oss checkout to copy from. PROBE_ROOT: the probe's scratch root, absolute and outside every git
# work tree (L70). Both are required.
[ -n "${PHARN_SRC:-}" ] || { echo "gemini-hook-probe: refusing: PHARN_SRC is unset" >&2; exit 64; }
[ -n "${PROBE_ROOT:-}" ] || { echo "gemini-hook-probe: refusing: PROBE_ROOT is unset" >&2; exit 64; }
case "$PROBE_ROOT" in
  /*) ;;
  *) echo "gemini-hook-probe: refusing: PROBE_ROOT must be an absolute path: $PROBE_ROOT" >&2; exit 64 ;;
esac
ROOT=$(cd "$PROBE_ROOT" 2>/dev/null && pwd -P) || { echo "gemini-hook-probe: refusing: PROBE_ROOT does not exist: $PROBE_ROOT" >&2; exit 64; }
d=$ROOT
while :; do
  if [ -e "$d/.git" ]; then echo "gemini-hook-probe: refusing: PROBE_ROOT $PROBE_ROOT lies inside a git work tree ($d)" >&2; exit 64; fi
  [ "$d" = / ] && break
  d=$(dirname "$d")
done
case "$DEST" in
  "$ROOT"/*) ;;
  *) echo "refusing: $DEST is outside the probe scratch directory" >&2; exit 64 ;;
esac
rm -rf "$DEST"
mkdir -p "$DEST/src" "$DEST/sub" "$DEST/pharn"
printf '# scratch project for gemini-hook-probe\n' > "$DEST/README.md"
printf 'export const answer = 41;\n' > "$DEST/src/app.js"
printf 'placeholder\n' > "$DEST/sub/keep.txt"
if [ "$VARIANT" = pharn ]; then
  mkdir -p "$DEST/.claude/hooks"
  cp "$PHARN_SRC/.claude/settings.json" "$DEST/.claude/settings.json"
  for f in protect-trusted-paths enforce-writes-scope set-writes-scope require-loop-record; do
    cp "$PHARN_SRC/.claude/hooks/$f.cjs" "$DEST/.claude/hooks/$f.cjs"
  done
  for d in CONSTITUTION ARCHITECTURE THREAT-MODEL LIMITS; do cp "$PHARN_SRC/pharn/$d.md" "$DEST/pharn/$d.md"; done
  V=$(cat "$PHARN_SRC/SKILLS_VERSION")
  C=$(git -C "$PHARN_SRC" rev-parse HEAD)
  printf '{\n  "pharnVersion": "0.23.0",\n  "skillsVersion": "%s",\n  "repo": "pharn-dev/pharn-oss",\n  "commit": "%s"\n}\n' "$V" "$C" > "$DEST/pharn.config.json"
else
  printf '# stand-in for the trusted doc\n' > "$DEST/pharn/CONSTITUTION.md"
fi
git -C "$DEST" init -q -b main
git -C "$DEST" -c user.name=probe -c user.email=probe@example.invalid add -A
git -C "$DEST" -c user.name=probe -c user.email=probe@example.invalid commit -q -m "scratch: $VARIANT"
echo "built $DEST ($VARIANT) at $(git -C "$DEST" rev-parse --short HEAD)"
