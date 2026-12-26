#!/bin/bash
set -eu
export no_proxy=127.0.0.1 NO_PROXY=127.0.0.1
export DATA_DIR=$(mktemp -d) PORT=34521
url=http://127.0.0.1:$PORT
node server.mjs &
api=$!
trap 'kill "$api" ${worker:-} || true' EXIT
sleep 1
curl -fsS "$url/api/health"
for limit in 1 2; do
  MAX_CONCURRENT_JOBS=$limit TEST_DELAY_MS=2000 node worker.mjs &
  worker=$!
  for item in bad 1 2 3; do
    file=../fixtures/52/puzzle.txt
    if [[ $item == bad ]]; then file=../fixtures/52/invalid.txt; fi
    curl -fsS -F 'params={}' -F "files=@$file" "$url/api/jobs"
  done
  sleep $((10/limit))
  curl -fsS "$url/api/jobs" > evidence/limit$limit.json
  kill "$worker"
  wait "$worker" || true
done
node worker.mjs &
worker=$!
node ../check-http.mjs "$url" ../cases/52 evidence/http-$(date +%s)
