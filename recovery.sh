#!/bin/bash
set -eu
export DATA_DIR=$(mktemp -d) PORT=34522 NO_PROXY=127.0.0.1
url=http://127.0.0.1:$PORT/api
start_api(){
  node server.mjs &
  api=$!
  sleep 0.6
}
submit(){
  curl -fsS -F 'params={}' -F files=@../fixtures/52/puzzle.txt "$url/jobs" | node -pe 'JSON.parse(require("fs").readFileSync(0)).id'
}
check(){
  curl -fsS "$url/jobs/$1" | node -e '
  const j=JSON.parse(require("fs").readFileSync(0))
  console.log(new Date(),j.id,j.state,j.error)
  require("assert").equal(j.error?.code||j.state,process.argv[1])' "$2"
}
trap 'kill ${api:-} ${worker:-} || true' EXIT
start_api
test "$(curl -s -o /dev/null -w '%{http_code}' -F 'params={"x":1}' -F files=@../fixtures/52/puzzle.txt "$url/jobs")" = 400
echo 'Invalid params HTTP 400'
a=$(submit)
b=$(submit)
check "$a" queued
TEST_DELAY_MS=2000 node worker.mjs &
worker=$!
sleep 0.6
check "$a" running
check "$b" queued
kill -KILL "$worker"
wait "$worker" || true
sleep 2.5
TEST_DELAY_MS=2000 node worker.mjs &
worker=$!
sleep 0.6
check "$a" interrupted
check "$b" running
kill "$api"
wait "$api" || true
start_api
check "$b" running
sleep 2
check "$b" succeeded
kill "$worker"
wait "$worker" || true
JOB_TIMEOUT_MS=100 TEST_DELAY_MS=2000 node worker.mjs &
worker=$!
c=$(submit)
sleep 1
check "$c" timeout
curl -fsS "$url/jobs/$b/results/solution.txt" | diff - evidence/http/artifact-002.txt
