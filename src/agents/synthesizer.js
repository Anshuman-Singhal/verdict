'use strict';
// Synthesizer agent per PLAN 4.2 Step 5, plus the scoring preparation helper
// the orchestrator uses in Step 4. The synthesizer never invents evidence and
// never writes a confidence number: it copies confidence from the scoring
// result computed by src/engine/scoring.js.
const { scoreOptions, computeConfidence, selectCall, confidenceBand } = require('../engine/scoring');
const { buildCitationList } = require('../engine/citations');

const DISCLAIMER = 'Decision support based on the sources listed. Not professional advice. Prices and terms are snapshots as of the retrievedAt dates shown.';
const SURVIVING = ['supported', 'partially_supported'];

function survivingClaims(ctx) {
  return ctx.claims.filter((c) => c.critic && SURVIVING.includes(c.critic.verdict));
}

function optionName(ctx, optionId) {
  const opt = ctx.decision.options.find((o) => o.id === optionId);
  return opt ? opt.name : optionId;
}

// Key claim selection, PLAN Step 5: surviving high importance claims attached
// to the winning option on the two highest weight criteria, plus the strongest
// surviving claim for the runner-up. Result is 3 to 5 claim IDs in impact order.
function selectKeyClaims(ctx, winnerId, runnerUpId) {
  const surviving = survivingClaims(ctx);
  const criteriaByWeight = [...ctx.plan.criteria].sort((a, b) => b.weight - a.weight);
  const topTwo = criteriaByWeight.slice(0, 2).map((c) => c.id);
  const byScore = (a, b) => (b.critic.score || 0) - (a.critic.score || 0);
  const eligible = surviving
    .filter((c) => c.optionId === winnerId && c.importance === 'high' && topTwo.includes(c.criterionId))
    .sort(byScore);
  const key = eligible.slice(0, 4).map((c) => c.id);
  const runnerBest = surviving.filter((c) => c.optionId === runnerUpId).sort(byScore)[0];
  if (runnerBest && !key.includes(runnerBest.id) && key.length < 5) key.push(runnerBest.id);
  if (key.length < 3) {
    const fill = surviving.filter((c) => c.optionId === winnerId && !key.includes(c.id)).sort(byScore);
    for (const claim of fill) {
      if (key.length >= 3) break;
      key.push(claim.id);
    }
  }
  if (key.length < 3) {
    const fill = surviving.filter((c) => !key.includes(c.id)).sort(byScore);
    for (const claim of fill) {
      if (key.length >= Math.min(3, surviving.length)) break;
      key.push(claim.id);
    }
  }
  return key.slice(0, 5);
}

// Evidence statistics for the confidence formula (PLAN 4.5 inputs C, Q, P).
function computeStats(ctx, winnerId, keyClaimIds) {
  const total = ctx.claims.length;
  const surviving = survivingClaims(ctx);
  const C = total === 0 ? 0 : surviving.length / total;
  const citedReliabilities = [];
  for (const claim of surviving) {
    for (const evidenceId of claim.evidenceIds) {
      const item = ctx.evidenceById.get(evidenceId);
      if (item) citedReliabilities.push(item.reliability);
    }
  }
  const Q = citedReliabilities.length === 0
    ? 0
    : citedReliabilities.reduce((a, b) => a + b, 0) / citedReliabilities.length;
  const contradictedOnWinner = ctx.claims.filter(
    (c) => c.critic && c.critic.verdict === 'contradicted' && c.optionId === winnerId
  ).length;
  const partialInKey = keyClaimIds.filter((id) => {
    const claim = ctx.claimsById.get(id);
    return claim && claim.critic && claim.critic.verdict === 'partially_supported';
  }).length;
  const P = Math.min(18, contradictedOnWinner * 6 + partialInKey * 3);
  const topCriterion = [...ctx.plan.criteria].sort((a, b) => b.weight - a.weight)[0];
  const winningHasZeroOnTopCriterion = !surviving.some(
    (c) => c.optionId === winnerId && c.criterionId === topCriterion.id
  );
  return { C, Q, P, winningHasZeroOnTopCriterion, topCriterion };
}

// Step 4 preparation: totals, call, key claims, confidence. Pure given ctx.
function prepareScoring(ctx) {
  const { weightedTotals, margin } = scoreOptions(ctx.criterionScores);
  const namedTotals = weightedTotals.map((t) => ({ ...t, optionName: optionName(ctx, t.optionId) }));
  const call = selectCall(namedTotals);
  const runnerUpId = namedTotals.length > 1 ? namedTotals[1].optionId : null;
  const keyClaimIds = selectKeyClaims(ctx, call.optionId, runnerUpId);
  const stats = computeStats(ctx, call.optionId, keyClaimIds);
  const confidence = computeConfidence({
    margin,
    C: stats.C,
    Q: stats.Q,
    P: stats.P,
    winningHasZeroOnTopCriterion: stats.winningHasZeroOnTopCriterion
  });
  return {
    weightedTotals: namedTotals,
    margin,
    call,
    runnerUpId,
    keyClaimIds,
    stats,
    confidence,
    confidenceBand: confidenceBand(confidence)
  };
}

function survivingOnly(ctx, claimIds) {
  const survivingIds = new Set(survivingClaims(ctx).map((c) => c.id));
  return (claimIds || []).filter((id) => survivingIds.has(id));
}

function buildTradeoffs(ctx, scoring) {
  const winnerId = scoring.call.optionId;
  const runnerUpId = scoring.runnerUpId;
  const entries = [];
  for (const cs of ctx.criterionScores) {
    const winnerScore = cs.scores.find((s) => s.optionId === winnerId);
    const runnerScore = cs.scores.find((s) => s.optionId === runnerUpId);
    if (winnerScore && runnerScore && runnerScore.score > winnerScore.score) {
      const claimIds = survivingOnly(ctx, [...(runnerScore.claimIds || []), ...(winnerScore.claimIds || [])]);
      if (claimIds.length === 0) continue;
      entries.push({
        text: cs.criterionName + ': ' + optionName(ctx, runnerUpId) + ' leads on this criterion, ' +
          runnerScore.score.toFixed(1) + ' to ' + winnerScore.score.toFixed(1) + '. ' + runnerScore.rationale,
        favorsOptionId: runnerUpId,
        claimIds
      });
    }
  }
  if (entries.length === 0) {
    // No criterion favors the runner-up. Surface the closest criterion instead.
    let closest = null;
    for (const cs of ctx.criterionScores) {
      const w = cs.scores.find((s) => s.optionId === winnerId);
      const r = cs.scores.find((s) => s.optionId === runnerUpId);
      if (!w || !r) continue;
      const gap = w.score - r.score;
      if (!closest || gap < closest.gap) closest = { cs, w, r, gap };
    }
    if (closest) {
      const claimIds = survivingOnly(ctx, [...(closest.w.claimIds || []), ...(closest.r.claimIds || [])]);
      if (claimIds.length > 0) {
        entries.push({
          text: closest.cs.criterionName + ' is the closest criterion: ' + optionName(ctx, winnerId) +
            ' leads by only ' + closest.gap.toFixed(1) + ' points. ' + closest.r.rationale,
          favorsOptionId: winnerId,
          claimIds
        });
      }
    }
  }
  return entries;
}

function buildRisks(ctx, scoring) {
  const winnerId = scoring.call.optionId;
  const risks = [];
  for (const claim of survivingClaims(ctx)) {
    if (claim.optionId !== winnerId) continue;
    const hasOpposingEvidence = claim.evidenceIds.some((id) => {
      const item = ctx.evidenceById.get(id);
      return item && item.stance === 'opposes';
    });
    if (hasOpposingEvidence) {
      risks.push({ text: claim.text, optionId: winnerId, claimIds: [claim.id] });
    }
  }
  if (scoring.stats.winningHasZeroOnTopCriterion) {
    risks.push({
      text: 'The winning option has no surviving sourced claim on the highest weight criterion, ' +
        scoring.stats.topCriterion.name + ', so that part of the call rests on thin evidence.',
      optionId: winnerId,
      claimIds: scoring.keyClaimIds.slice(0, 1)
    });
  }
  if (risks.length === 0) {
    let weakest = null;
    for (const cs of ctx.criterionScores) {
      const w = cs.scores.find((s) => s.optionId === winnerId);
      if (w && (!weakest || w.score < weakest.score)) weakest = { cs, score: w.score, claimIds: w.claimIds };
    }
    if (weakest) {
      const claimIds = survivingOnly(ctx, weakest.claimIds);
      if (claimIds.length > 0) {
        risks.push({
          text: 'The weakest area for ' + optionName(ctx, winnerId) + ' is ' + weakest.cs.criterionName +
            ', scored ' + weakest.score.toFixed(1) + ' out of 10 on the surviving claims.',
          optionId: winnerId,
          claimIds
        });
      }
    }
  }
  return risks.slice(0, 4);
}

function buildWhatWouldChange(ctx, scoring) {
  const winnerId = scoring.call.optionId;
  const runnerUpId = scoring.runnerUpId;
  const runnerName = optionName(ctx, runnerUpId);
  const winnerName = optionName(ctx, winnerId);
  const entries = [];
  const push = (text, claimIds) => {
    const ids = survivingOnly(ctx, claimIds);
    if (ids.length > 0 && entries.length < 4) entries.push({ text, claimIds: ids.slice(0, 3) });
  };

  // Rule 1, price or terms sensitivity, threshold precomputed in the bundle.
  const sensitivity = ctx.bundle && ctx.bundle.sensitivity;
  if (sensitivity && sensitivity.priceFlipThresholdUsd !== null && sensitivity.priceFlipThresholdUsd !== undefined) {
    const numericCriterion = ctx.plan.criteria.find((c) => /cost|price|compensation|rent|salary/.test(c.id));
    let claimIds = scoring.keyClaimIds.slice(0, 1);
    if (numericCriterion) {
      const cs = ctx.criterionScores.find((x) => x.criterionId === numericCriterion.id);
      if (cs) {
        const runnerScore = cs.scores.find((s) => s.optionId === runnerUpId);
        if (runnerScore) claimIds = runnerScore.claimIds;
      }
    }
    push('If the ' + runnerName + ' price falls below ' +
      Number(sensitivity.priceFlipThresholdUsd).toLocaleString('en-US') +
      ' dollars, the cost gap closes and the call flips to ' + runnerName + '.', claimIds);
  }

  // Rule 2, weight sensitivity: swapping the top weight with another weight.
  const sortedCriteria = [...ctx.plan.criteria].sort((a, b) => b.weight - a.weight);
  const top = sortedCriteria[0];
  let swapFired = false;
  for (const other of sortedCriteria.slice(1)) {
    const swapped = ctx.criterionScores.map((cs) => {
      let weight = cs.weight;
      if (cs.criterionId === top.id) weight = other.weight;
      if (cs.criterionId === other.id) weight = top.weight;
      return { ...cs, weight };
    });
    try {
      const { weightedTotals } = scoreOptions(swapped);
      if (weightedTotals[0].optionId !== winnerId) {
        const cs = ctx.criterionScores.find((x) => x.criterionId === other.id);
        const runnerScore = cs ? cs.scores.find((s) => s.optionId === runnerUpId) : null;
        push('If you weight ' + other.name + ' above ' + top.name +
          ', the call flips to ' + runnerName + '.', runnerScore ? runnerScore.claimIds : scoring.keyClaimIds);
        swapFired = true;
        break;
      }
    } catch { /* swapped weights still sum to 1, so this should not throw */ }
  }
  if (!swapFired) {
    // Broader reweighting note: a criterion the runner-up wins by a wide gap.
    for (const cs of ctx.criterionScores) {
      const w = cs.scores.find((s) => s.optionId === winnerId);
      const r = cs.scores.find((s) => s.optionId === runnerUpId);
      if (w && r && r.score - w.score >= 2) {
        push('If ' + cs.criterionName + ' matters substantially more to you than the current weighting assumes, ' +
          runnerName + ' becomes the stronger pick.', r.claimIds);
        break;
      }
    }
  }

  // Rule 3, evidence sensitivity: top criterion key claim only partially supported.
  const topKeyClaim = scoring.keyClaimIds
    .map((id) => ctx.claimsById.get(id))
    .find((c) => c && c.criterionId === top.id && c.critic.verdict === 'partially_supported');
  if (topKeyClaim) {
    push('The claim that ' + topKeyClaim.text.charAt(0).toLowerCase() + topKeyClaim.text.slice(1) +
      ' is only partially supported. Confirming or refuting it with a stronger source would move the call.',
      [topKeyClaim.id]);
  }

  // Rule 4, constraint sensitivity, only when the bundle records the scenario.
  if (sensitivity && sensitivity.constraintNote) {
    push(sensitivity.constraintNote, scoring.keyClaimIds.slice(0, 1));
  }

  if (entries.length < 2) {
    push('No single factor within a plausible range flips this call; the margin comes from several small advantages.',
      scoring.keyClaimIds.slice(0, 1));
  }
  if (entries.length < 2) {
    const cs = ctx.criterionScores.find((x) => x.criterionId === top.id);
    const winnerScore = cs ? cs.scores.find((s) => s.optionId === winnerId) : null;
    push('If ' + winnerName + ' lost its advantage on ' + top.name +
      ', the margin of ' + scoring.margin.toFixed(2) + ' would narrow enough to reopen the decision.',
      winnerScore ? winnerScore.claimIds : scoring.keyClaimIds);
  }
  return entries.slice(0, 4);
}

async function synthesizeVerdict(ctx, scoringResult, emitEvent) {
  emitEvent('synthesizer', 'start', 'Synthesizer drafting the verdict from the scored criteria.');
  const scoring = scoringResult;
  const keyClaims = scoring.keyClaimIds;
  const keyTradeoffs = buildTradeoffs(ctx, scoring);
  const risks = buildRisks(ctx, scoring);
  const whatWouldChange = buildWhatWouldChange(ctx, scoring);

  // Citations in display order: key claims, tradeoffs, risks, what would change.
  const orderedClaimIds = [];
  const addIds = (ids) => {
    for (const id of ids || []) if (!orderedClaimIds.includes(id)) orderedClaimIds.push(id);
  };
  addIds(keyClaims);
  for (const e of keyTradeoffs) addIds(e.claimIds);
  for (const e of risks) addIds(e.claimIds);
  for (const e of whatWouldChange) addIds(e.claimIds);
  const orderedClaims = orderedClaimIds.map((id) => ctx.claimsById.get(id)).filter(Boolean);
  const citations = buildCitationList(orderedClaims, ctx.evidenceById);

  const counts = { supported: 0, partially_supported: 0, unsupported: 0, contradicted: 0 };
  for (const claim of ctx.claims) counts[claim.critic.verdict] += 1;
  const surviving = survivingClaims(ctx);
  const covered = surviving.filter((c) => c.evidenceIds.some((id) => ctx.evidenceById.has(id))).length;
  const citationCoverage = surviving.length === 0 ? 0 : covered / surviving.length;

  const judgment = scoring.judgment || { source: 'rubric' };
  const judgmentIsDecision = judgment.source === 'jev' || judgment.source === 'jev-fixture';
  const verdict = {
    id: 'verdict-' + ctx.runId,
    runId: ctx.runId,
    decisionId: ctx.decision.id,
    decisionTitle: ctx.decision.title,
    judgment,
    call: {
      optionId: scoring.call.optionId,
      optionName: scoring.call.optionName,
      label: scoring.call.label,
      isTie: scoring.call.isTie
    },
    confidence: scoring.confidence,
    confidenceBand: scoring.confidenceBand,
    weightedTotals: scoring.weightedTotals.map((t) => ({ optionId: t.optionId, optionName: t.optionName, total: t.total })),
    margin: scoring.margin,
    criterionScores: ctx.criterionScores,
    keyClaims,
    keyTradeoffs,
    risks,
    whatWouldChange,
    criticSummary: {
      claimsChecked: ctx.claims.length,
      supported: counts.supported,
      partiallySupported: counts.partially_supported,
      unsupported: counts.unsupported,
      contradicted: counts.contradicted,
      citationCoverage: Math.round(citationCoverage * 1000) / 1000
    },
    citations,
    mode: judgmentIsDecision ? 'decision' : ctx.mode,
    isFixtureBased: ctx.mode === 'mock',
    generatedAt: ctx.generatedAt,
    disclaimer: DISCLAIMER
  };
  emitEvent('synthesizer', 'progress',
    'Verdict drafted: ' + verdict.call.label + ', confidence ' + verdict.confidence + ' (' + verdict.confidenceBand + ').',
    { verdictId: verdict.id });
  emitEvent('synthesizer', 'complete', 'Synthesis complete. Citations attached: ' + citations.length + ' sources.', { citationCount: citations.length });
  return verdict;
}

module.exports = {
  synthesizeVerdict,
  prepareScoring,
  selectKeyClaims,
  computeStats,
  survivingClaims,
  DISCLAIMER
};
