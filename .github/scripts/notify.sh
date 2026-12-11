#!/usr/bin/env bash
# Reports render status to NORS: notify.sh STATUS [URL] [ERROR]
set -euo pipefail
status="$1"; url="${2:-}"; err="${3:-}"
APP="${NORS_APP_URL:-https://nors-command-center.vercel.app}"
TOKEN="$("$(dirname "$0")/oidc-token.sh")"
body=$(CODE="$CODE" STATUS="$status" URL="$url" ERR="$err" python3 -c '
import json, os
d = {"code": os.environ["CODE"], "status": os.environ["STATUS"]}
if os.environ["URL"]: d["url"] = os.environ["URL"]
if os.environ["ERR"]: d["error"] = os.environ["ERR"]
try:
    c = open("work/music_credit.txt").read().strip()[:200]
    if c and d["status"] == "DONE": d["credit"] = c
except OSError: pass
print(json.dumps(d))')
curl -fsS -X POST "${APP%/}/api/render-callback" \
  -H "authorization: Bearer ${TOKEN}" \
  -H "content-type: application/json" \
  --data "$body"
echo
