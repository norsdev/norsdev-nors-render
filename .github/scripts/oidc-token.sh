#!/usr/bin/env bash
# Prints a GitHub OIDC token for NORS (needs `permissions: id-token: write`).
set -euo pipefail
curl -fsS -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
  "${ACTIONS_ID_TOKEN_REQUEST_URL}&audience=nors-command-center" | python3 -c 'import json,sys; print(json.load(sys.stdin)["value"])'
