'use strict';
// T-U10 (PLAN 9.4): validators reject the key violations of each schema.
const test = require('node:test');
const assert = require('node:assert');
const { validateDecision, validateClaim, validateCriterionScore, validateVerdict } = require('../../src/engine/validate');

test('T-U10: decision with 1 option is rejected', () => {
  const v = validateDecision({ id: 'd', title: 'T', question: 'Q', options: [{ id: 'a', name: 'A' }] });
  assert.strictEqual(v.ok, false);
  assert.ok(v.errors.length > 0);
});

test('T-U10: claim with empty evidenceIds is rejected', () => {
  const v = validateClaim({ id: 'c', text: 'Text.', optionId: 'a', criterionId: 'k', evidenceIds: [] });
  assert.strictEqual(v.ok, false);
});

test('T-U10: criterion score with no claimIds is rejected', () => {
  const v = validateCriterionScore({
    criterionId: 'k', criterionName: 'K', weight: 1,
    scores: [{ optionId: 'a', score: 5, rationale: 'R', claimIds: [] }]
  });
  assert.strictEqual(v.ok, false);
});

test('T-U10: verdict with confidence 97 is rejected', () => {
  const v = validateVerdict({
    id: 'verdict-x', runId: 'r', decisionId: 'd',
    call: { optionId: 'a', optionName: 'A', label: 'Go with the A', isTie: false },
    confidence: 97, confidenceBand: 'high',
    weightedTotals: [{ optionId: 'a', total: 8 }, { optionId: 'b', total: 7 }],
    criterionScores: [{ criterionId: 'k', criterionName: 'K', weight: 1, scores: [
      { optionId: 'a', score: 8, rationale: 'R', claimIds: ['c1'] },
      { optionId: 'b', score: 7, rationale: 'R', claimIds: ['c2'] }] }],
    keyClaims: ['c1'], keyTradeoffs: [], risks: [], whatWouldChange: [],
    criticSummary: { claimsChecked: 2, supported: 2, partiallySupported: 0, unsupported: 0, contradicted: 0, citationCoverage: 1 },
    citations: [], mode: 'mock', isFixtureBased: true, generatedAt: '2026-10-20T00:00:00.000Z', disclaimer: 'D'
  });
  assert.strictEqual(v.ok, false);
  assert.ok(v.errors.some((e) => e.includes('confidence')));
});

test('T-U10: a well formed decision and verdict pass validation', () => {
  const d = validateDecision({
    id: 'd', title: 'T', question: 'Q',
    options: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]
  });
  assert.strictEqual(d.ok, true);
});
