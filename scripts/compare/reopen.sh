#!/usr/bin/env bash
# Brings the comparison back after a restart: both servers in Herdr, then one Edge window each
# on the left monitor (OLD first, NEW second). Safe to run when some of it is already open.
set -uo pipefail
NEW=$(cd "$(dirname "$0")/../.." && pwd)
MAIN=$(cd "$NEW/../secondbrain" && pwd)
SPACE=sp564a6a7d820c3520e5993d6b3eaa944b
up() { curl -sf -o /dev/null --max-time 2 "http://localhost:$1/"; }

# Reuse the Herdr tab when it came back by itself, otherwise make one.
in_herdr() { # <tab name> <folder> <command>
  local t
  t=$(hc ls --json 2>/dev/null | jq -r --arg w "sdsb / $1" '(if type=="array" then . else .terminals end)[]|select(.state=="live" and .where==$w)|.address' 2>/dev/null | head -1)
  [ -n "$t" ] || t=$(hc run --bg --keep --no-parent --cwd "$2" --label "herdr.space=$SPACE" --label "where=sdsb / $1" --json bash | jq -r '.address')
  sleep 1
  hc send "$t" "cd '$2' && $3" >/dev/null && echo "$1: started in Herdr ($t)"
}
up 4102 || in_herdr "OLD vs NEW" "$NEW" "./compare.sh --no-build"
up 5173 || in_herdr "Preview live" "$MAIN" "npm run dev"
for _ in $(seq 40); do up 4101 && up 4102 && break; sleep 1; done
up 4101 && up 4102 && echo "OLD and NEW are serving" || { echo "The servers didn't start. Look at the 'OLD vs NEW' tab in Herdr."; exit 1; }

open=$(hyprctl clients -j | jq '[.[]|select(.class=="microsoft-edge" and (.title|startswith("SDBT")))]|length')
if [ "$open" -ge 2 ]; then echo "Both windows are already open"; exit 0; fi
left=$(hyprctl monitors -j | jq -r 'sort_by(.x)[0].name')
hyprctl dispatch "hl.dsp.focus({ monitor = \"$left\" })" >/dev/null
for port in 4101 4102; do
  (setsid microsoft-edge-stable --new-window "http://localhost:$port/#/body/home" >/dev/null 2>&1 &)
  sleep 4
done
echo "Opened OLD and NEW on $left"
