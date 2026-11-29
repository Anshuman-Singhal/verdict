'use strict';
// T-I7 (PLAN 9.4): the harness produces a labeled fixture-based results file.
// The test asserts structure and metric ranges, not specific agreement
// values, so an honest regression stays visible in the results file.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { runBenchmark, RESULTS_PATH } = require('../../eval/run-benchmark');

test('T-I7: benchmark writes latest.json with all four headline metrics', async () => {
  const results = await runBenchmark();
  assert.strictEqual(results.caseCount, 20);
  assert.strictEqual(results.isFixtureBased, true);
  assert.strictEqual(results.perCase.length, 20);
  for (const key of ['agreement', 'brier', 'ece', 'citationCoverage']) {
    assert.ok(results[key] && typeof results[key].value === 'number', 'missing metric ' + key);
  }
  assert.ok(results.agreement.value >= 0 && results.agreement.value <= 1);
  assert.ok(results.brier.value >= 0 && results.brier.value <= 1);
  assert.ok(results.ece.value >= 0 && results.ece.value <= 1);
  assert.ok(results.citationCoverage.value >= 0 && results.citationCoverage.value <= 1);
  assert.strictEqual(results.bins.length, 5);
  const onDisk = JSON.parse(fs.readFileSync(RESULTS_PATH, 'utf8'));
  assert.strictEqual(onDisk.caseCount, 20);
  assert.strictEqual(onDisk.isFixtureBased, true);
  assert.ok(path.basename(RESULTS_PATH) === 'latest.json');
});
