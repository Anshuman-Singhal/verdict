'use strict';
// Decision pass of the benchmark: results carry a decision mode block built
// from synthetic recorded responses (jev-fixture) and a cross-mode
// comparison. This test asserts structure and ranges only.
const test = require('node:test');
const assert = require('node:assert');
const { runBenchmark } = require('../../eval/run-benchmark');

function inRange(value) {
  return typeof value === 'number' && value >= 0 && value <= 1;
}

test('benchmark decision pass: modes.decision and comparison are present and in range', async () => {
  const results = await runBenchmark();
  assert.ok(results.modes, 'missing modes block');
  assert.ok(results.modes.rubric, 'missing modes.rubric');
  assert.ok(results.modes.decision, 'missing modes.decision');
  assert.strictEqual(results.modes.decision.judgmentSource, 'jev-fixture');
  for (const modeName of ['rubric', 'decision']) {
    const mode = results.modes[modeName];
    assert.ok(inRange(mode.agreement.value), modeName + ' agreement out of range');
    assert.ok(inRange(mode.brier.value), modeName + ' brier out of range');
    assert.ok(inRange(mode.ece.value), modeName + ' ece out of range');
    assert.ok(inRange(mode.citationCoverage.value), modeName + ' citation coverage out of range');
    assert.strictEqual(mode.bins.length, 5);
  }
  // The rubric headline numbers stay the pre-registered fixture numbers.
  assert.strictEqual(results.agreement.value, results.modes.rubric.agreement.value);
  assert.strictEqual(results.brier.value, results.modes.rubric.brier.value);
  assert.strictEqual(results.ece.value, results.modes.rubric.ece.value);
  assert.ok(results.comparison, 'missing comparison block');
  assert.ok(inRange(results.comparison.crossModeAgreement), 'crossModeAgreement out of range');
  assert.ok(Array.isArray(results.comparison.differingCaseIds));
  for (const entry of results.perCase) {
    assert.ok('decisionCallOptionId' in entry, 'perCase entry missing decisionCallOptionId');
    assert.ok('decisionConfidence' in entry, 'perCase entry missing decisionConfidence');
    assert.ok('decisionMatch' in entry, 'perCase entry missing decisionMatch');
    assert.strictEqual(typeof entry.decisionMatch, 'boolean');
  }
});
