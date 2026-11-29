'use strict';
// Decision mode integration: the pipeline with judgment set to jev and the
// fixture decision client completes with a decision verdict, and a failing
// decision client falls back to the rubric verdict unchanged.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { runPipeline } = require('../../src/pipeline/run-pipeline');
const { createFixtureDecisionClient } = require('../../src/decision/fixture-client');

function loadLaptop() {
  return JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', '..', 'data', 'fixtures', 'laptop-m3-vs-xps14.json'), 'utf8'));
}

async function runWith(bundle, extra) {
  return runPipeline({
    runId: 'test-decision-' + (extra && extra.judgment ? extra.judgment : 'mock'),
    decision: bundle.decision,
    bundle,
    mode: 'mock',
    fast: true,
    startedAt: '2026-10-20T00:00:00.000Z',
    generatedAt: '2026-10-20T00:00:00.000Z',
    ...(extra || {})
  });
}

test('decision mode: fixture client completes, verdict mode is decision, source is jev-fixture', async () => {
  const record = await runWith(loadLaptop(), {
    judgment: 'jev',
    decisionClient: createFixtureDecisionClient()
  });
  assert.strictEqual(record.status, 'complete', record.error || '');
  const verdict = record.verdict;
  assert.strictEqual(verdict.mode, 'decision');
  assert.strictEqual(verdict.isFixtureBased, true);
  assert.strictEqual(verdict.judgment.source, 'jev-fixture');
  assert.strictEqual(verdict.judgment.model, 'typesafe/jev-1.14');
  assert.ok(Array.isArray(verdict.judgment.optionProbabilities));
  assert.strictEqual(verdict.judgment.optionProbabilities.length, 2);
  assert.ok(Array.isArray(verdict.judgment.drivers) && verdict.judgment.drivers.length >= 1);
  assert.strictEqual(typeof verdict.judgment.evidenceStrength, 'number');
  // Sane call and totals: the recorded win probabilities favor the MacBook,
  // and the rubric totals and margin are kept from the rubric pass.
  assert.strictEqual(verdict.call.optionId, 'macbook-air-m3');
  assert.strictEqual(verdict.confidence, 72);
  assert.deepStrictEqual(
    verdict.weightedTotals.map((t) => t.total), [8.05, 6.9]);
  assert.strictEqual(verdict.margin, 1.15);
  const announcing = record.events.filter((e) => e.agent === 'scoring' && /Judgment layer/.test(e.message));
  assert.strictEqual(announcing.length, 1);
});

test('decision mode: a throwing client falls back to the rubric verdict', async () => {
  const throwingClient = {
    name: 'jev',
    source: 'jev',
    model: 'typesafe/jev-1.14',
    decide: async () => { throw new Error('decision model unavailable in test'); }
  };
  const fallback = await runWith(loadLaptop(), { judgment: 'jev', decisionClient: throwingClient });
  assert.strictEqual(fallback.status, 'complete', fallback.error || '');
  assert.strictEqual(fallback.verdict.judgment.source, 'rubric');
  assert.strictEqual(fallback.verdict.judgment.fallback, true);
  assert.ok(typeof fallback.verdict.judgment.reason === 'string' && fallback.verdict.judgment.reason.length > 0);
  assert.strictEqual(fallback.verdict.mode, 'mock');

  const mock = await runWith(loadLaptop(), {});
  assert.strictEqual(mock.status, 'complete', mock.error || '');
  assert.strictEqual(fallback.verdict.call.optionId, mock.verdict.call.optionId);
  assert.strictEqual(fallback.verdict.confidence, mock.verdict.confidence);
  assert.strictEqual(fallback.verdict.confidence, 65);
  const flags = fallback.events.filter((e) => e.agent === 'scoring' && e.type === 'flag' && /rubric stands/.test(e.message));
  assert.strictEqual(flags.length, 1);
});
