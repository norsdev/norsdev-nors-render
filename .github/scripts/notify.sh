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
# licensed footage/photo credits actually used in the video -> YouTube description (never logged)
try:
    sc = json.load(open("work/scene.json")); cr = []
    for st in sc.get("steps", []):
        b = st.get("bgv") or {}; im = st.get("image") or {}
        c = b.get("credit") if b.get("count") else None
        if not c and im.get("src") and im.get("credit"): c = im["credit"]
        if c and c not in cr: cr.append(c)
    if cr and d["status"] == "DONE": d["mediaCredit"] = "; ".join(cr)[:2000]
except Exception: pass
print(json.dumps(d))')
curl -fsS -X POST "${APP%/}/api/render-callback" \
  -H "authorization: Bearer ${TOKEN}" \
  -H "content-type: application/json" \
  --data "$body"
echo
