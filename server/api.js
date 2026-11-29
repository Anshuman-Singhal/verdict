'use strict';
// API handlers for every endpoint in PLAN 6.1. The server layer translates
// between HTTP and the pipeline and stores; it scores nothing itself.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { sendJson, readBody } = require('./router');
const { loadFixture, fixtureSummaries } = require('../src/store/fixture-store');
const runStore = require('../src/store/run-store');
const { runPipeline } = require('../src/pipeline/run-pipeline');
const { validateDecision } = require('../src/engine/validate');

const RESULTS_PATH = path.join(__dirname, '..', 'eval', 'results', 'latest.json');

function createApi(getMode) {
  const activeRuns = new Map(); // runId -> live run record (mirrors disk at completion)
  let benchmarkRunning = false;

  function findRun(runId) {
    if (activeRuns.has(runId)) return activeRuns.get(runId);
    return runStore.loadRun(runId);
  }

  async function startFixtureRun(fixtureId, res) {
    const bundle = loadFixture(fixtureId);
    if (!bundle) {
      sendJson(res, 404, { error: 'fixture not found', details: [fixtureId] });
      return;
    }
    const runId = 'run-' + fixtureId;
    const existing = findRun(runId);
    if (existing && existing.status === 'complete') {
      sendJson(res, 200, { runId, status: 'complete', reused: true });
      return;
    }
    const now = new Date().toISOString();
    const live = {
      runId, status: 'running', decision: bundle.decision, plan: null,
      events: [], verdict: null, error: null, startedAt: now, finishedAt: null
    };
    activeRuns.set(runId, live);
    sendJson(res, 201, { runId, status: 'queued' });
    const serverMode = getMode();
    const isDecision = serverMode === 'decision';
    runPipeline({
      runId,
      decision: bundle.decision,
      bundle,
      mode: isDecision ? 'mock' : serverMode,
      judgment: isDecision ? 'jev' : 'rubric',
      fast: false,
      startedAt: now,
      generatedAt: now,
      onEvent: (event) => { live.events.push(event); }
    }).then((record) => {
      Object.assign(live, record);
      runStore.saveRun(record);
    }).catch((err) => {
      live.status = 'failed';
      live.error = err.message;
      live.finishedAt = new Date().toISOString();
    });
  }

  async function startCustomRun(decision, res) {
    const serverMode = getMode();
    if (serverMode !== 'live' && serverMode !== 'decision') {
      sendJson(res, 400, { error: 'invalid run request', details: ['custom decisions require live mode'] });
      return;
    }
    const v = validateDecision(decision);
    if (!v.ok) {
      sendJson(res, 400, { error: 'invalid decision', details: v.errors });
      return;
    }
    const runId = crypto.randomUUID();
    const now = new Date().toISOString();
    const live = {
      runId, status: 'running', decision, plan: null,
      events: [], verdict: null, error: null, startedAt: now, finishedAt: null
    };
    activeRuns.set(runId, live);
    sendJson(res, 201, { runId, status: 'queued' });
    runPipeline({
      runId, decision, bundle: null, mode: 'live',
      judgment: serverMode === 'decision' ? 'jev' : 'rubric',
      fast: false,
      startedAt: now, generatedAt: now,
      onEvent: (event) => { live.events.push(event); }
    }).then((record) => {
      Object.assign(live, record);
      runStore.saveRun(record);
    }).catch((err) => {
      live.status = 'failed';
      live.error = err.message;
      live.finishedAt = new Date().toISOString();
    });
  }

  async function handleRunsPost(req, res) {
    let body;
    try { body = await readBody(req); } catch {
      sendJson(res, 400, { error: 'invalid JSON body', details: [] });
      return;
    }
    const fixtureId = body ? body.fixtureId : null;
    const decision = body ? body.decision : null;
    if ((fixtureId && decision) || (!fixtureId && !decision)) {
      sendJson(res, 400, { error: 'invalid run request', details: ['exactly one of fixtureId or decision must be provided'] });
      return;
    }
    if (fixtureId) { await startFixtureRun(fixtureId, res); return; }
    await startCustomRun(decision, res);
  }

  function register(router) {
    router.add('GET', '/api/health', (req, res) => {
      sendJson(res, 200, { ok: true, mode: getMode(), fixtures: fixtureSummaries().length });
    });

    router.add('GET', '/api/fixtures', (req, res) => {
      sendJson(res, 200, { fixtures: fixtureSummaries() });
    });

    router.add('GET', '/api/fixtures/:fixtureId', (req, res, params) => {
      const bundle = loadFixture(params.fixtureId);
      if (!bundle) { sendJson(res, 404, { error: 'fixture not found', details: [params.fixtureId] }); return; }
      sendJson(res, 200, { decision: bundle.decision });
    });

    router.add('POST', '/api/runs', (req, res) => { void handleRunsPost(req, res); });

    router.add('GET', '/api/runs/:runId', (req, res, params) => {
      const run = findRun(params.runId);
      if (!run) { sendJson(res, 404, { error: 'run not found', details: [params.runId] }); return; }
      sendJson(res, 200, run);
    });

    router.add('GET', '/api/runs/:runId/events', (req, res, params, query) => {
      const run = findRun(params.runId);
      if (!run) { sendJson(res, 404, { error: 'run not found', details: [params.runId] }); return; }
      const since = Number(query.get('since') || 0) || 0;
      const events = (run.events || []).filter((e) => e.seq > since);
      const lastSeq = run.events && run.events.length ? run.events[run.events.length - 1].seq : 0;
      sendJson(res, 200, { events, status: run.status, lastSeq });
    });

    router.add('GET', '/api/runs/:runId/verdict', (req, res, params) => {
      const run = findRun(params.runId);
      if (!run) { sendJson(res, 404, { error: 'run not found', details: [params.runId] }); return; }
      if (run.status !== 'complete' || !run.verdict) {
        sendJson(res, 409, { error: 'run not complete', details: ['status is ' + run.status] });
        return;
      }
      sendJson(res, 200, run.verdict);
    });

    router.add('GET', '/api/verdicts/:verdictId', (req, res, params) => {
      for (const run of activeRuns.values()) {
        if (run.verdict && run.verdict.id === params.verdictId) { sendJson(res, 200, run.verdict); return; }
      }
      const verdict = runStore.loadVerdictById(params.verdictId);
      if (!verdict) { sendJson(res, 404, { error: 'verdict not found', details: [params.verdictId] }); return; }
      sendJson(res, 200, verdict);
    });

    router.add('GET', '/api/benchmark/latest', (req, res) => {
      if (!fs.existsSync(RESULTS_PATH)) {
        sendJson(res, 404, { error: 'benchmark not run yet', details: [] });
        return;
      }
      const data = JSON.parse(fs.readFileSync(RESULTS_PATH, 'utf8'));
      sendJson(res, 200, data);
    });

    router.add('POST', '/api/benchmark/run', (req, res) => {
      if (benchmarkRunning) {
        sendJson(res, 409, { error: 'benchmark already running', details: [] });
        return;
      }
      benchmarkRunning = true;
      sendJson(res, 202, { status: 'started' });
      const { runBenchmark } = require('../eval/run-benchmark');
      runBenchmark()
        .catch(() => { /* failure is visible via the latest endpoint staying stale */ })
        .finally(() => { benchmarkRunning = false; });
    });
  }

  return { register, activeRuns };
}

module.exports = { createApi };
