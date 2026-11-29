'use strict';
// Scoring and verdict engine. Pure deterministic math per PLAN Section 4.5.
// No I/O, no randomness, no clock. Identical inputs give identical outputs.

function round2(n) {
  return Math.round(n * 100) / 100;
}

// scoreOptions(criterionScores)
// criterionScores: array of CriterionScore objects (PLAN 3.5), each carrying
// criterionId, weight, and scores: [{ optionId, score, rationale, claimIds }].
// Returns { weightedTotals: [{ optionId, total }], margin } sorted desc by total.
// Throws a named error when weights do not sum to 1.0 within 0.001.
function scoreOptions(criterionScores) {
  if (!Array.isArray(criterionScores) || criterionScores.length === 0) {
    const err = new Error('scoreOptions requires at least one criterion score');
    err.name = 'ScoringError';
    throw err;
  }
  const weightSum = criterionScores.reduce((acc, cs) => acc + cs.weight, 0);
  if (Math.abs(weightSum - 1.0) > 0.001) {
    const err = new Error('Criterion weights must sum to 1.0, got ' + weightSum.toFixed(4));
    err.name = 'WeightSumError';
    throw err;
  }
  const totalsByOption = new Map();
  for (const cs of criterionScores) {
    for (const entry of cs.scores) {
      const prev = totalsByOption.get(entry.optionId) || 0;
      totalsByOption.set(entry.optionId, prev + cs.weight * entry.score);
    }
  }
  const weightedTotals = Array.from(totalsByOption.entries())
    .map(([optionId, total]) => ({ optionId, total: round2(total) }));
  weightedTotals.sort((a, b) => b.total - a.total);
  const margin = weightedTotals.length > 1
    ? round2(weightedTotals[0].total - weightedTotals[1].total)
    : round2(weightedTotals[0].total);
  return { weightedTotals, margin };
}

// selectCall(weightedTotals)
// weightedTotals entries may carry optionName. Returns the call object fields
// used by the synthesizer: optionId, optionName, label, isTie, plus margin.
function selectCall(weightedTotals) {
  if (!Array.isArray(weightedTotals) || weightedTotals.length === 0) {
    const err = new Error('selectCall requires at least one weighted total');
    err.name = 'ScoringError';
    throw err;
  }
  const sorted = [...weightedTotals].sort((a, b) => b.total - a.total);
  const top = sorted[0];
  const second = sorted[1];
  const margin = second ? round2(top.total - second.total) : round2(top.total);
  const isTie = margin < 0.30;
  const optionName = top.optionName || top.optionId;
  const label = isTie
    ? 'Near tie: slight edge to ' + optionName
    : 'Go with the ' + optionName;
  return { optionId: top.optionId, optionName, label, isTie, margin };
}

// computeConfidence(inputs)
// inputs: { margin, C, Q, P, winningHasZeroOnTopCriterion }
// Aliases accepted: claimRatio for C, sourceQuality for Q, penalty for P.
// Formula (PLAN 4.5):
//   raw = 52 + 5*M + 18*(C - 0.5) + 12*(Q - 0.5) - P
//   confidence = round(raw), clamped to 5..95, then caps in order:
//   1. margin below 0.30 caps at 54
//   2. C below 0.60 caps at 59
//   3. winning option with zero surviving claims on the top criterion caps at 49
function computeConfidence(inputs) {
  const margin = inputs.margin;
  const C = inputs.C !== undefined ? inputs.C : inputs.claimRatio;
  const Q = inputs.Q !== undefined ? inputs.Q : inputs.sourceQuality;
  const P = inputs.P !== undefined ? inputs.P : (inputs.penalty || 0);
  const raw = 52 + (5 * margin) + (18 * (C - 0.5)) + (12 * (Q - 0.5)) - P;
  let confidence = Math.round(raw);
  confidence = Math.max(5, Math.min(95, confidence));
  if (margin < 0.30) confidence = Math.min(confidence, 54);
  if (C < 0.60) confidence = Math.min(confidence, 59);
  if (inputs.winningHasZeroOnTopCriterion) confidence = Math.min(confidence, 49);
  return confidence;
}

// Confidence band per PLAN 4.5: below 55 low, 55 to 74 medium, 75 and above high.
function confidenceBand(confidence) {
  if (confidence < 55) return 'low';
  if (confidence <= 74) return 'medium';
  return 'high';
}

module.exports = { scoreOptions, computeConfidence, selectCall, confidenceBand, round2 };
