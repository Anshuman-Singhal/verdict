'use strict';
// Unit tests for the decision layer decision rule, using stub clients that
// return fixed probabilities. No network, no real Jev model.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { prepareScoring } = require('../../src/agents/synthesizer');
const { buildDecisionRequest, applyDecision } = require('../../src/decision/decision-layer');

function makeCtx() {
  const bundle = JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', '..', 'data', 'fixtures', 'laptop-m3-vs-xps14.json'), 'utf8'));
  const evidenceById = new Map(bundle.evidence.map((e) => [e.id, e]));
  const claimsById = new Map(bundle.claims.map((c) => [c.id, c]));
  const ctx = {
    runId: 'test-decision-layer',
    mode: 'mock',
    decision: bundle.decision,
    bundle,
    plan: bundle.plan,
    evidence: bundle.evidence,
    claims: bundle.claims,
    criterionScores: JSON.parse(JSON.stringify(bundle.criterionScores)),
    evidenceById,
    claimsById,
    generatedAt: '2026-10-20T00:00:00.000Z'
  };
  return { bundle, ctx };
}

function stubClient(winProbabilities, extra) {
  const opts = extra || {};
  return {
    name: 'jev',
    source: 'jev',
    model: 'typesafe/jev-1.14',
    decide: async (state, questions) => {
      const answers = {};
      for (const id of Object.keys(questions)) {
        if (id.startsWith('win:')) {
          answers[id] = { type: 'noul', noul: winProbabilities[id.slice(4)] };
        } else if (id.startsWith('driver:')) {
          answers[id] = { type: 'noul', noul: (opts.drivers || {})[id.slice(7)] ?? 0.4 };
        } else if (id === 'evidence:strength') {
          answers[id] = { type: 'noul', noul: opts.evidenceStrength ?? 0.7 };
        }
      }
      return { answers, source: 'jev', model: 'typesafe/jev-1.14', latencyMs: 12 };
    }
  };
}

test('buildDecisionRequest: deterministic ids and a complete state', () => {
  const { ctx } = makeCtx();
  const scoring = prepareScoring(ctx);
  const { state, questions } = buildDecisionRequest(ctx, scoring);
  assert.strictEqual(state.decisionId, 'laptop-m3-vs-xps14');
  assert.strictEqual(state.decisionTitle, ctx.decision.title);
  assert.strictEqual(state.options.length, 2);
  assert.strictEqual(state.criteria.length, ctx.plan.criteria.length);
  assert.strictEqual(state.weightedTotals, scoring.weightedTotals);
  assert.strictEqual(state.margin, scoring.margin);
  assert.strictEqual(state.evidenceStats.C, scoring.stats.C);
  assert.strictEqual(state.evidenceStats.Q, scoring.stats.Q);
  assert.strictEqual(state.evidenceStats.P, scoring.stats.P);
  assert.ok(state.keyClaims.length >= 1);
  assert.ok(state.keyClaims[0].criticVerdict);
  assert.ok(questions['win:macbook-air-m3']);
  assert.ok(questions['win:dell-xps-14']);
  assert.strictEqual(questions['win:macbook-air-m3'].type, 'noul');
  for (const criterion of ctx.plan.criteria) {
    assert.ok(questions['driver:' + criterion.id], 'missing driver question for ' + criterion.id);
  }
  assert.ok(questions['evidence:strength']);
});

test('applyDecision: argmax winner, confidence from P, drivers ranked', async () => {
  const { ctx } = makeCtx();
  const scoring = prepareScoring(ctx);
  const drivers = {};
  ctx.plan.criteria.forEach((c, i) => { drivers[c.id] = 0.1 + i * 0.15; });
  const client = stubClient(
    { 'macbook-air-m3': 0.3, 'dell-xps-14': 0.81 },
    { drivers, evidenceStrength: 0.66 }
  );
  const decided = await applyDecision(client, ctx, scoring);
  assert.ok(decided);
  assert.notStrictEqual(decided, scoring);
  assert.strictEqual(decided.call.optionId, 'dell-xps-14');
  assert.strictEqual(decided.call.isTie, false);
  assert.strictEqual(decided.call.label, 'Go with the Dell XPS 14 (16 GB, 512 GB)');
  assert.strictEqual(decided.confidence, 81);
  assert.strictEqual(decided.confidenceBand, 'high');
  // Rubric totals and margin are kept, not recomputed.
  assert.strictEqual(decided.weightedTotals, scoring.weightedTotals);
  assert.strictEqual(decided.margin, scoring.margin);
  // Drivers sorted descending by probability.
  const probs = decided.judgment.drivers.map((d) => d.probability);
  assert.deepStrictEqual(probs, [...probs].sort((a, b) => b - a));
  assert.strictEqual(decided.judgment.drivers.length, ctx.plan.criteria.length);
  assert.strictEqual(decided.judgment.evidenceStrength, 0.66);
  assert.strictEqual(decided.judgment.source, 'jev');
  assert.strictEqual(decided.judgment.model, 'typesafe/jev-1.14');
  assert.strictEqual(decided.judgment.latencyMs, 12);
  assert.deepStrictEqual(
    decided.judgment.optionProbabilities.find((o) => o.optionId === 'dell-xps-14').probability, 0.81);
  // The rubric scoring object was not mutated.
  assert.strictEqual(scoring.call.optionId, 'macbook-air-m3');
  assert.strictEqual(scoring.confidence, 65);
});

test('applyDecision: key claims are recomputed for a flipped winner', async () => {
  const { ctx } = makeCtx();
  const scoring = prepareScoring(ctx);
  const client = stubClient({ 'macbook-air-m3': 0.2, 'dell-xps-14': 0.9 });
  const decided = await applyDecision(client, ctx, scoring);
  assert.ok(decided);
  assert.ok(decided.keyClaimIds.length >= 1);
  const firstClaim = ctx.claimsById.get(decided.keyClaimIds[0]);
  assert.ok(firstClaim, 'key claim must resolve');
  assert.strictEqual(firstClaim.optionId, 'dell-xps-14');
  assert.notDeepStrictEqual(decided.keyClaimIds, scoring.keyClaimIds);
});

test('applyDecision: near tie when the top two win probabilities differ by less than 0.05', async () => {
  const { ctx } = makeCtx();
  const scoring = prepareScoring(ctx);
  const client = stubClient({ 'macbook-air-m3': 0.52, 'dell-xps-14': 0.49 });
  const decided = await applyDecision(client, ctx, scoring);
  assert.ok(decided);
  assert.strictEqual(decided.call.optionId, 'macbook-air-m3');
  assert.strictEqual(decided.call.isTie, true);
  assert.ok(decided.call.label.startsWith('Near tie: slight edge to '));
  assert.strictEqual(decided.confidence, 52);
  assert.strictEqual(decided.confidenceBand, 'low');
});

test('applyDecision: confidence is clamped to 5 to 95', async () => {
  const { ctx } = makeCtx();
  const scoring = prepareScoring(ctx);
  const client = stubClient({ 'macbook-air-m3': 0.99, 'dell-xps-14': 0.01 });
  const decided = await applyDecision(client, ctx, scoring);
  assert.strictEqual(decided.confidence, 95);
});

test('applyDecision: returns null when the client throws', async () => {
  const { ctx } = makeCtx();
  const scoring = prepareScoring(ctx);
  const client = { name: 'jev', source: 'jev', decide: async () => { throw new Error('model unavailable'); } };
  const decided = await applyDecision(client, ctx, scoring);
  assert.strictEqual(decided, null);
});

test('applyDecision: returns null when an answer is missing', async () => {
  const { ctx } = makeCtx();
  const scoring = prepareScoring(ctx);
  const client = {
    name: 'jev',
    source: 'jev',
    decide: async () => ({ answers: { 'win:macbook-air-m3': { type: 'noul', noul: 0.8 } }, source: 'jev', latencyMs: 1 })
  };
  const decided = await applyDecision(client, ctx, scoring);
  assert.strictEqual(decided, null);
});
