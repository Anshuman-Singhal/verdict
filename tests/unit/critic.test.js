'use strict';
// T-U11 (PLAN 9.4): checkClaim deterministic rule checks on synthetic inputs.
const test = require('node:test');
const assert = require('node:assert');
const { checkClaim } = require('../../src/agents/critic');

function evidence(id, overrides) {
  return Object.assign({
    id, optionId: 'opt-a', criterionId: 'cost',
    source: { title: 'T', publisher: 'P', url: 'https://example.com', retrievedAt: '2026-10-01', sourceType: 'spec' },
    quote: 'The price is 100 dollars.', summary: 'The price is 100 dollars.',
    stance: 'supports', reliability: 0.9, rawValue: 100
  }, overrides || {});
}

test('T-U11: mismatched criterion id yields unsupported', () => {
  const claim = { id: 'cl-1', optionId: 'opt-a', criterionId: 'cost', text: 'The price is 100 dollars.', evidenceIds: ['ev-1'] };
  const cited = evidence('ev-1', { criterionId: 'battery' });
  const byId = new Map([['ev-1', cited]]);
  const result = checkClaim(claim, byId, [cited]);
  assert.strictEqual(result.verdict, 'unsupported');
});

test('T-U11: a contradicting same-criterion item yields contradicted', () => {
  const claim = { id: 'cl-1', optionId: 'opt-a', criterionId: 'cost', text: 'The price is 100 dollars.', evidenceIds: ['ev-1'] };
  const cited = evidence('ev-1');
  const contradicting = evidence('ev-2', { summary: 'A newer listing contradicts the claim: the price is 140 dollars.' });
  const byId = new Map([['ev-1', cited], ['ev-2', contradicting]]);
  const result = checkClaim(claim, byId, [cited, contradicting]);
  assert.strictEqual(result.verdict, 'contradicted');
});

test('T-U11: matching high reliability evidence yields supported', () => {
  const claim = { id: 'cl-1', optionId: 'opt-a', criterionId: 'cost', text: 'The price is 100 dollars.', evidenceIds: ['ev-1'] };
  const cited = evidence('ev-1');
  const byId = new Map([['ev-1', cited]]);
  const result = checkClaim(claim, byId, [cited]);
  assert.strictEqual(result.verdict, 'supported');
});
