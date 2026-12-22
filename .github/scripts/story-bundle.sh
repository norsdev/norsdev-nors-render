#!/usr/bin/env bash
# Usage: story-bundle.sh DIR (needs CODE, BUNDLE_REF). Fetches the story key from NORS and unpacks the encrypted story files.
# The key stays in $RUNNER_TEMP/k and is masked in logs.
set -euo pipefail
umask 077
[[ "$CODE" =~ ^ST-[0-9]{3,6}$ ]] || { echo "bad code"; exit 1; }
[[ "$BUNDLE_REF" =~ ^[0-9a-f]{40}$ ]] || { echo "bad ref"; exit 1; }
NORS="https://nors-command-center.vercel.app"
for i in 1 2 3 4; do
  R=$(curl -sS --max-time 30 -X POST -H "Authorization: Bearer $("$(dirname "$0")/oidc-token.sh")" -H "content-type: application/json" \
    -d "{\"code\":\"$CODE\"}" "$NORS/api/render-key") || R="{}"
  K=$(printf '%s' "$R" | python3 -c 'import json,sys,re; k=json.load(sys.stdin).get("key") or ""; print(k if re.fullmatch(r"[0-9a-f]{64}",k) else "")' 2>/dev/null) || K=""
  [ -n "$K" ] && break; sleep $((i * 5))
done
[ -n "$K" ] || { echo "no key from NORS"; exit 1; }
echo "::add-mask::$K"
printf '%s' "$K" > "$RUNNER_TEMP/k"
curl -fsSL --retry 4 -o "$RUNNER_TEMP/b.bin" "https://raw.githubusercontent.com/$GITHUB_REPOSITORY/$BUNDLE_REF/$CODE.bin"
mkdir -p "$1"
openssl enc -d -aes-256-cbc -pbkdf2 -pass file:"$RUNNER_TEMP/k" -in "$RUNNER_TEMP/b.bin" | tar xzf - -C "$1"
echo "story files ok"
