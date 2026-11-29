'use strict';
// T-I5 and T-I6 (PLAN 9.4): server level flow on an ephemeral port.
process.env.VERDICT_EVENT_DELAY_MS = '0';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('../../server/server');

const RUN_FILE = path.join(__dirname, '..', '..', 'data', 'runs', 'run-laptop-m3-vs-xps14.json');

let server;
let base;

test.before(async () => {
  // Start from a clean slate so the POST creates a fresh run.
  try { fs.rmSync(RUN_FILE); } catch { /* no file yet */ }
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function waitForComplete(runId, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await fetch(base + '/api/runs/' + runId);
    const run = await res.json();
    if (run.status === 'complete' || run.status === 'failed') return run;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('run did not finish in time');
}

test('T-I5: fixture run flow, events, verdict, and permalink agree', async () => {
  const post = await fetch(base + '/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fixtureId: 'laptop-m3-vs-xps14', decision: null })
  });
  assert.strictEqual(post.status, 201);
  const { runId } = await post.json();
  assert.strictEqual(runId, 'run-laptop-m3-vs-xps14');

  const run = await waitForComplete(runId, 60000);
  assert.strictEqual(run.status, 'complete', run.error || '');

  const eventsRes = await fetch(base + '/api/runs/' + runId + '/events?since=0');
  const eventsBody = await eventsRes.json();
  assert.strictEqual(eventsBody.status, 'complete');
  assert.ok(eventsBody.events.length >= 40, 'expected a full event feed, got ' + eventsBody.events.length);
  for (let i = 1; i < eventsBody.events.length; i += 1) {
    assert.ok(eventsBody.events[i].seq > eventsBody.events[i - 1].seq, 'seq must strictly increase');
  }

  const verdictRes = await fetch(base + '/api/runs/' + runId + '/verdict');
  assert.strictEqual(verdictRes.status, 200);
  const verdict = await verdictRes.json();
  assert.strictEqual(verdict.call.optionId, 'macbook-air-m3');
  assert.strictEqual(verdict.confidence, 65);

  const shareRes = await fetch(base + '/api/verdicts/' + verdict.id);
  assert.strictEqual(shareRes.status, 200);
  const shared = await shareRes.json();
  assert.deepStrictEqual(shared, verdict);
});

test('T-I6: invalid requests and unknown ids fail with the right statuses', async () => {
  // Custom decision in mock mode: 400 with details.
  const badPost = await fetch(base + '/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fixtureId: null,
      decision: { id: 'x', title: 'T', question: 'Q', options: [{ id: 'a', name: 'A' }] }
    })
  });
  assert.strictEqual(badPost.status, 400);
  const badBody = await badPost.json();
  assert.ok(Array.isArray(badBody.details) && badBody.details.length > 0);

  // Both fixtureId and decision set: 400.
  const bothPost = await fetch(base + '/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fixtureId: 'laptop-m3-vs-xps14', decision: { id: 'x' } })
  });
  assert.strictEqual(bothPost.status, 400);

  const unknown = await fetch(base + '/api/runs/run-does-not-exist');
  assert.strictEqual(unknown.status, 404);

  const unknownVerdict = await fetch(base + '/api/verdicts/verdict-nope');
  assert.strictEqual(unknownVerdict.status, 404);
});

test('T-I6: verdict request on a running run returns 409', async () => {
  // Use a fixture whose run file is not the cached laptop one, and remove
  // any prior run file so the POST starts fresh work.
  const otherFile = path.join(__dirname, '..', '..', 'data', 'runs', 'run-headphones-xm5-vs-qc-ultra.json');
  try { fs.rmSync(otherFile); } catch { /* no file yet */ }
  const post = await fetch(base + '/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fixtureId: 'headphones-xm5-vs-qc-ultra', decision: null })
  });
  assert.strictEqual(post.status, 201);
  const { runId } = await post.json();
  const verdictRes = await fetch(base + '/api/runs/' + runId + '/verdict');
  assert.strictEqual(verdictRes.status, 409);
  const run = await waitForComplete(runId, 60000);
  assert.strictEqual(run.status, 'complete');
});
