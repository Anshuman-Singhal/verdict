'use strict';
// T-U1 through T-U7 (PLAN 9.4): scoring engine unit tests.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { scoreOptions, computeConfidence, selectCall, confidenceBand } = require('../../src/engine/scoring');

test('T-U1: weighted totals match hand-worked arithmetic to two decimals', () => {
  const criterionScores = [
    { criterionId: 'a', criterionName: 'A', weight: 0.5, scores: [
      { optionId: 'opt-a', score: 8, rationale: '', claimIds: ['c1'] },
      { optionId: 'opt-b', score: 6, rationale: '', claimIds: ['c2'] }] },
    { criterionId: 'b', criterionName: 'B', weight: 0.3, scores: [
      { optionId: 'opt-a', score: 6, rationale: '', claimIds: ['c1'] },
      { optionId: 'opt-b', score: 9, rationale: '', claimIds: ['c2'] }] },
    { criterionId: 'c', criterionName: 'C', weight: 0.2, scores: [
      { optionId: 'opt-a', score: 10, rationale: '', claimIds: ['c1'] },
      { optionId: 'opt-b', score: 5, rationale: '', claimIds: ['c2'] }] }
  ];
  const { weightedTotals, margin } = scoreOptions(criterionScores);
  // A: 0.5*8 + 0.3*6 + 0.2*10 = 7.80. B: 0.5*6 + 0.3*9 + 0.2*5 = 6.70.
  assert.strictEqual(weightedTotals[0].optionId, 'opt-a');
  assert.strictEqual(weightedTotals[0].total, 7.8);
  assert.strictEqual(weightedTotals[1].total, 6.7);
  assert.strictEqual(margin, 1.1);
});

test('T-U2: weights that do not sum to 1.0 throw a named error', () => {
  const bad = [
    { criterionId: 'a', criterionName: 'A', weight: 0.5, scores: [{ optionId: 'x', score: 5, rationale: '', claimIds: ['c'] }] },
    { criterionId: 'b', criterionName: 'B', weight: 0.4, scores: [{ optionId: 'x', score: 5, rationale: '', claimIds: ['c'] }] }
  ];
  assert.throws(() => scoreOptions(bad), (err) => err.name === 'WeightSumError');
});

test('T-U3: determinism, 50 identical runs on the laptop fixture inputs', () => {
  const bundle = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'fixtures', 'laptop-m3-vs-xps14.json'), 'utf8'));
  const firstTotals = JSON.stringify(scoreOptions(bundle.criterionScores));
  const firstConf = computeConfidence({ margin: 1.15, C: 11 / 12, Q: 0.75, P: 3 });
  for (let i = 0; i < 50; i += 1) {
    assert.strictEqual(JSON.stringify(scoreOptions(bundle.criterionScores)), firstTotals);
    assert.strictEqual(computeConfidence({ margin: 1.15, C: 11 / 12, Q: 0.75, P: 3 }), firstConf);
  }
});

test('T-U4: the PLAN 4.5 worked example reproduces confidence 65', () => {
  // Raw = 52 + 5*1.15 + 18*(0.86 - 0.5) + 12*(0.78 - 0.5) - 3 = 64.59, rounds to 65.
  assert.strictEqual(computeConfidence({ margin: 1.15, C: 0.86, Q: 0.78, P: 3 }), 65);
});

test('T-U5: near tie cap, margin 0.20 is a tie and confidence is at most 54', () => {
  const call = selectCall([
    { optionId: 'a', optionName: 'Option A', total: 7.2 },
    { optionId: 'b', optionName: 'Option B', total: 7.0 }
  ]);
  assert.strictEqual(call.isTie, true);
  assert.ok(call.label.startsWith('Near tie: slight edge to '));
  const conf = computeConfidence({ margin: 0.2, C: 0.95, Q: 0.95, P: 0 });
  assert.ok(conf <= 54, 'expected confidence at most 54, got ' + conf);
});

test('T-U6: low coverage cap, C of 0.50 caps confidence at 59', () => {
  const conf = computeConfidence({ margin: 2.0, C: 0.5, Q: 0.9, P: 0 });
  assert.strictEqual(conf, 59);
});

test('T-U7: band boundaries, 54 low, 55 and 74 medium, 75 high', () => {
  assert.strictEqual(confidenceBand(54), 'low');
  assert.strictEqual(confidenceBand(55), 'medium');
  assert.strictEqual(confidenceBand(74), 'medium');
  assert.strictEqual(confidenceBand(75), 'high');
});
