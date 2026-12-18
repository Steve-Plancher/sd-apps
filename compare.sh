#!/usr/bin/env bash
# Builds and serves production builds of both versions with the same made-up data.
#   ./compare.sh             build both, then serve until Ctrl+C
#   ./compare.sh --no-build  serve what was built last time
#
#   OLD  http://localhost:4101   today's main, unchanged
#   NEW  http://localhost:4102   vite-plugin-pwa, Dexie and Motion
set -euo pipefail
NEW=$(cd "$(dirname "$0")" && pwd)
OLD=$(cd "$NEW/../secondbrain-old" && pwd)

for port in 4101 4102; do
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    echo "Port $port is already in use. Is another comparison running?"
    exit 1
  fi
done

build() {
  (cd "$1" && mkdir -p node_modules/.tmp/no-env && npx tsc -b &&
    npx vite build --config "$NEW/scripts/compare/vite.config.ts" --configLoader runner \
      --outDir node_modules/.tmp/compare --emptyOutDir --logLevel error)
}
if [ "${1:-}" != "--no-build" ]; then
  echo "Building OLD…"; build "$OLD"
  echo "Building NEW…"; build "$NEW"
fi

pids=()
stop() {
  trap - INT TERM EXIT
  kill "${pids[@]}" 2>/dev/null || true
  wait 2>/dev/null || true
  echo
  echo "Both stopped."
}
trap stop INT TERM EXIT
node "$NEW/scripts/compare/server.mjs" OLD "$OLD/node_modules/.tmp/compare" 4101 & pids+=($!)
node "$NEW/scripts/compare/server.mjs" NEW "$NEW/node_modules/.tmp/compare" 4102 & pids+=($!)
echo "Ctrl+C stops both."
wait -n "${pids[@]}"
