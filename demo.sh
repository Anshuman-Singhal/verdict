#!/usr/bin/env bash
# Verdict demo: runs the full test suite, then one full fixture decision end
# to end through the real server API, then the fixture benchmark.
# Usage: bash demo.sh
set -euo pipefail
cd "$(dirname "$0")"

echo "== Step 1 of 3: test suite =="
node --test "tests/**/*.test.js"

echo
echo "== Step 2 of 3: one full fixture decision, end to end =="
HELPER="$(mktemp)"
trap 'rm -f "$HELPER"' EXIT
cat > "$HELPER" <<'EOF'
const base = 'http://localhost:' + (process.env.VERDICT_PORT || 4173);
async function main() {
  // Start fresh so the demo always runs the pipeline live.
  const fs = require('fs');
  try { fs.rmSync('data/runs/run-laptop-m3-vs-xps14.json'); } catch {}
  const post = await fetch(base + '/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fixtureId: 'laptop-m3-vs-xps14', decision: null })
  });
  const created = await post.json();
  const runId = created.runId;
  let status = 'running';
  let lastSeq = 0;
  let eventCount = 0;
  const start = Date.now();
  while (Date.now() - start < 90000) {
    const res = await fetch(base + '/api/runs/' + runId + '/events?since=' + lastSeq);
    const data = await res.json();
    eventCount += data.events.length;
    lastSeq = data.lastSeq;
    status = data.status;
    if (status === 'complete' || status === 'failed') break;
    await new Promise((r) => setTimeout(r, 500));
  }
  if (status !== 'complete') throw new Error('Run did not complete, status: ' + status);
  const verdict = await (await fetch(base + '/api/runs/' + runId + '/verdict')).json();
  console.log('Fixture decision: ' + verdict.decisionTitle);
  console.log('Agent events emitted: ' + eventCount);
  console.log('Verdict: ' + verdict.call.label);
  console.log('Confidence: ' + verdict.confidence + ' (' + verdict.confidenceBand + '), margin ' + verdict.margin.toFixed(2));
  console.log('Weighted totals: ' + verdict.weightedTotals.map((t) => t.optionName + ' ' + t.total.toFixed(2)).join(' | '));
  console.log('Critic: ' + verdict.criticSummary.claimsChecked + ' claims checked, ' +
    verdict.criticSummary.supported + ' supported, ' + verdict.criticSummary.partiallySupported +
    ' partially supported, ' + verdict.criticSummary.unsupported + ' unsupported, ' +
    verdict.criticSummary.contradicted + ' contradicted');
  console.log('Citations: ' + verdict.citations.length + ' sources');
  console.log('Permalink (after this server has run the fixture): ' + base + '/share/' + verdict.id);
}
main().catch((err) => { console.error(err); process.exit(1); });
EOF

PORT="${VERDICT_PORT:-4173}"
VERDICT_PORT="$PORT" node server/server.js &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true; rm -f "$HELPER"' EXIT
for i in $(seq 1 30); do
  if curl -s "http://localhost:${PORT}/api/health" > /dev/null 2>&1; then break; fi
  sleep 0.5
done
node "$HELPER"
kill "$SERVER_PID" 2>/dev/null || true
wait "$SERVER_PID" 2>/dev/null || true
trap 'rm -f "$HELPER"' EXIT

echo
echo "== Step 3 of 3: fixture benchmark =="
node eval/run-benchmark.js

echo
echo "Demo complete. Start the app any time with: node server/server.js"
echo "Then open http://localhost:4173"
