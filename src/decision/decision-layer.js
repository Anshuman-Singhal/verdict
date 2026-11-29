'use strict';
// Decision layer: turns a scored pipeline context into typed Jev questions,
// then turns the returned probabilities back into a scoring object with the
// same shape the synthesizer already consumes. The rubric scoring stays the
// fallback: applyDecision returns null on any client error and the caller
// keeps the rubric result untouched.
const { confidenceBand } = require('../engine/scoring');
const { selectKeyClaims, computeStats } = require('../agents/synthesizer');
const { JEV_MODEL } = require('./jev-client');

function optionName(ctx, optionId) {
  const opt = ctx.decision.options.find((o) => o.id === optionId);
  return opt ? opt.name : optionId;
}

function buildDecisionRequest(ctx, scoring) {
  const keyClaims = (scoring.keyClaimIds || [])
    .map((id) => (ctx.claimsById && typeof ctx.claimsById.get === 'function'
      ? ctx.claimsById.get(id)
      : (ctx.claims || []).find((c) => c.id === id)))
    .filter(Boolean)
    .map((claim) => ({
      id: claim.id,
      optionId: claim.optionId,
      criterionId: claim.criterionId,
      text: claim.text,
      criticVerdict: claim.critic ? claim.critic.verdict : null,
      criticScore: claim.critic ? claim.critic.score : null
    }));

  const state = {
    decisionId: ctx.decision.id,
    decisionTitle: ctx.decision.title,
    title: ctx.decision.title,
    question: ctx.decision.question,
    context: ctx.decision.context || null,
    options: ctx.decision.options.map((o) => ({
      id: o.id,
      name: o.name,
      description: o.description || null
    })),
    criteria: (ctx.plan ? ctx.plan.criteria : []).map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description || null,
      weight: c.weight
    })),
    weightedTotals: scoring.weightedTotals,
    rubricWeightedTotals: scoring.weightedTotals,
    margin: scoring.margin,
    rubricMargin: scoring.margin,
    criterionScores: (ctx.criterionScores || []).map((cs) => ({
      criterionId: cs.criterionId,
      criterionName: cs.criterionName,
      weight: cs.weight,
      scores: (cs.scores || []).map((s) => ({
        optionId: s.optionId,
        score: s.score,
        rationale: s.rationale
      }))
    })),
    keyClaims,
    evidenceStats: {
      C: scoring.stats ? scoring.stats.C : null,
      Q: scoring.stats ? scoring.stats.Q : null,
      P: scoring.stats ? scoring.stats.P : null
    },
    stats: {
      C: scoring.stats ? scoring.stats.C : null,
      Q: scoring.stats ? scoring.stats.Q : null,
      P: scoring.stats ? scoring.stats.P : null
    }
  };

  const questions = {};
  for (const option of ctx.decision.options) {
    questions['win:' + option.id] = {
      type: 'noul',
      instructions: 'Is ' + option.name + ' the best choice for this decision, given the criteria, ' +
        'their weights, the evidence, the key claims, and the rubric weighted totals in state? ' +
        'Answer yes only if this option is the best choice overall.'
    };
  }
  for (const criterion of (ctx.plan ? ctx.plan.criteria : [])) {
    questions['driver:' + criterion.id] = {
      type: 'noul',
      instructions: 'Is the criterion "' + criterion.name + '" the single most important driver of ' +
        'which option wins this decision, given the criteria, weights, criterion scores, evidence, ' +
        'and rubric weighted totals in state?'
    };
  }
  questions['evidence:strength'] = {
    type: 'noul',
    instructions: 'Is the surviving evidence strong enough that the leader in the rubric weighted ' +
      'totals still wins under reasonable reweighting of the criteria, given the evidence stats, ' +
      'key claims, and margin in state?'
  };

  return { state, questions };
}

function probabilityFromAnswer(answer) {
  if (typeof answer === 'number') return answer;
  if (answer && typeof answer.noul === 'number') return answer.noul;
  return undefined;
}

function clampProbability(value) {
  return Math.min(1, Math.max(0, value));
}

async function applyDecision(client, ctx, scoring) {
  if (!client || typeof client.decide !== 'function') return null;
  let result;
  const started = Date.now();
  try {
    const request = buildDecisionRequest(ctx, scoring);
    result = await client.decide(request.state, request.questions);
  } catch (err) {
    return null;
  }
  try {
    const answers = (result && result.answers) || result || {};
    const optionProbabilities = [];
    for (const option of ctx.decision.options) {
      const raw = probabilityFromAnswer(answers['win:' + option.id]);
      if (raw === undefined || Number.isNaN(raw)) return null;
      optionProbabilities.push({ optionId: option.id, probability: clampProbability(raw) });
    }
    if (optionProbabilities.length === 0) return null;
    const ranked = [...optionProbabilities].sort((a, b) => b.probability - a.probability);
    const winner = ranked[0];
    const runnerUp = ranked[1] || null;
    const winnerId = winner.optionId;
    const runnerUpId = runnerUp ? runnerUp.optionId : null;
    const gap = runnerUp ? winner.probability - runnerUp.probability : winner.probability;
    const isTie = runnerUp ? gap < 0.05 : false;
    const winnerName = optionName(ctx, winnerId);
    const call = {
      optionId: winnerId,
      optionName: winnerName,
      label: isTie ? 'Near tie: slight edge to ' + winnerName : 'Go with the ' + winnerName,
      isTie,
      margin: scoring.margin
    };
    const confidence = Math.max(5, Math.min(95, Math.round(winner.probability * 100)));
    const keyClaimIds = selectKeyClaims(ctx, winnerId, runnerUpId);
    const stats = computeStats(ctx, winnerId, keyClaimIds);
    const drivers = [];
    for (const criterion of (ctx.plan ? ctx.plan.criteria : [])) {
      const raw = probabilityFromAnswer(answers['driver:' + criterion.id]);
      if (raw === undefined || Number.isNaN(raw)) return null;
      drivers.push({ criterionId: criterion.id, probability: clampProbability(raw) });
    }
    drivers.sort((a, b) => b.probability - a.probability);
    const evidenceRaw = probabilityFromAnswer(answers['evidence:strength']);
    if (evidenceRaw === undefined || Number.isNaN(evidenceRaw)) return null;
    const source = (result && result.source) || client.source ||
      (client.name && String(client.name).includes('fixture') ? 'jev-fixture' : 'jev');
    const latencyMs = result && typeof result.latencyMs === 'number'
      ? result.latencyMs
      : (client.source === 'jev-fixture' || source === 'jev-fixture' ? null : Date.now() - started);
    const judgment = {
      source,
      model: (result && result.model) || client.model || JEV_MODEL,
      optionProbabilities,
      drivers,
      evidenceStrength: clampProbability(evidenceRaw),
      latencyMs
    };
    return {
      ...scoring,
      call,
      runnerUpId,
      confidence,
      confidenceBand: confidenceBand(confidence),
      keyClaimIds,
      stats,
      judgment
    };
  } catch (err) {
    return null;
  }
}

module.exports = { buildDecisionRequest, applyDecision };
