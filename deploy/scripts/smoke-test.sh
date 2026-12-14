#!/usr/bin/env bash
set -euo pipefail

: "${BASE_URL:?Set BASE_URL to the reviewed post-deploy target}"
BASE_URL="${BASE_URL%/}"
[[ "$BASE_URL" =~ ^https?:// ]] || { echo "BASE_URL must use http(s)" >&2; exit 2; }
command -v curl >/dev/null || { echo "curl is required" >&2; exit 2; }

config=""
cleanup() { [[ -z "$config" ]] || rm -f "$config"; }
trap cleanup EXIT
headers=()
if [[ -n "${SMOKE_API_TOKEN:-}" || -n "${SMOKE_WORKSPACE_ID:-}" ]]; then
  [[ -n "${SMOKE_API_TOKEN:-}" && -n "${SMOKE_WORKSPACE_ID:-}" ]] || { echo "Set both SMOKE_API_TOKEN and SMOKE_WORKSPACE_ID, or neither" >&2; exit 2; }
  config="$(mktemp)"
  chmod 600 "$config"
  printf 'header = "Authorization: Bearer %s"\nheader = "x-workspace: %s"\n' "$SMOKE_API_TOKEN" "$SMOKE_WORKSPACE_ID" > "$config"
  headers=(--config "$config")
fi

check_get() {
  local label="$1" route="$2" expected="$3" code
  code="$(curl --silent --show-error --connect-timeout 5 --max-time 15 "${headers[@]}" -o /dev/null -w '%{http_code}' "$BASE_URL$route")"
  if [[ "$code" != "$expected" ]]; then echo "$label failed (HTTP $code)" >&2; return 1; fi
  echo "$label passed (HTTP $code)"
}
check_get "API health" "/v1/health" "200"
if ((${#headers[@]})); then
  check_get "Legal today" "/v1/legal/today" "200"
  check_get "Legal board" "/v1/legal/board?limit=1&offset=0" "200"
  check_get "Legal diary" "/v1/legal/diary?view=day" "200"
else
  echo "Authenticated legal checks skipped; provide a short-lived authorized smoke-test token and workspace to run them."
fi
