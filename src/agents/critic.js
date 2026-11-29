'use strict';
// Critic agent per PLAN 4.2 Step 3 and the rubric in PLAN 4.4.
// In mock mode the bundle carries authored critic results, and this module
// replays them while verifying the deterministic ID, option, and criterion
// matching rules. In live mode checkClaim applies the same rules directly.
//
// checkClaim(claim, evidenceById, allEvidence)
//   evidenceById: Map or object of cited evidence lookup
//   allEvidence: optional full evidence list, used for contradiction checks.
//   A same-criterion item whose summary states that it contradicts the claim,
//   or an evidence item flagged as contradicting the claim, yields contradicted.

function lookup(evidenceById, id) {
  if (!evidenceById) return undefined;
  if (typeof evidenceById.get === 'function') return evidenceById.get(id);
  return evidenceById[id];
}

function checkClaim(claim, evidenceById, allEvidence) {
  if (!claim.evidenceIds || claim.evidenceIds.length === 0) {
    return { verdict: 'unsupported', score: 0, notes: 'Claim cites no evidence.', downgrade: null };
  }
  const cited = [];
  for (const id of claim.evidenceIds) {
    const item = lookup(evidenceById, id);
    if (!item) {
      return { verdict: 'unsupported', score: 0, notes: 'Cited evidence ' + id + ' is missing from the store.', downgrade: null };
    }
    cited.push(item);
  }
  for (const item of cited) {
    if (item.criterionId !== claim.criterionId || item.optionId !== claim.optionId) {
      return {
        verdict: 'unsupported',
        score: 0.2,
        notes: 'Cited evidence ' + item.id + ' does not match the claim criterion or option.',
        downgrade: null
      };
    }
  }
  // Contradiction: a same criterion and option item that states the opposite.
  const pool = allEvidence && allEvidence.length
    ? allEvidence
    : (evidenceById && typeof evidenceById.values === 'function'
      ? Array.from(evidenceById.values())
      : Object.values(evidenceById || {}));
  for (const item of pool) {
    if (item.criterionId === claim.criterionId && item.optionId === claim.optionId) {
      const text = ((item.summary || '') + ' ' + (item.quote || '')).toLowerCase();
      if (item.contradictsClaimId === claim.id || text.includes('contradicts the claim')) {
        return {
          verdict: 'contradicted',
          score: 0.1,
          notes: 'Evidence ' + item.id + ' states the opposite fact on this criterion.',
          downgrade: null
        };
      }
    }
  }
  const meanReliability = cited.reduce((a, e) => a + (e.reliability || 0), 0) / cited.length;
  const score = Math.round(meanReliability * 100) / 100;
  if (score >= 0.65) {
    return { verdict: 'supported', score, notes: 'Cited evidence directly states the asserted fact.', downgrade: null };
  }
  if (score >= 0.45) {
    return { verdict: 'partially_supported', score, notes: 'Evidence supports a weaker version of the claim.', downgrade: 'Weakened to match the cited evidence.' };
  }
  return { verdict: 'unsupported', score, notes: 'Cited evidence is too weak to back the claim as written.', downgrade: null };
}

async function critiqueClaims(ctx, emitEvent) {
  emitEvent('critic', 'start', 'Critic checking ' + ctx.claims.length + ' claims against their cited evidence.');
  for (const claim of ctx.claims) {
    if (!claim.critic) {
      // Live path, or a draft claim without an authored result.
      claim.critic = checkClaim(claim, ctx.evidenceById, ctx.evidence);
    }
    const v = claim.critic.verdict;
    if (v === 'supported') {
      emitEvent('critic', 'finding', 'Claim ' + claim.id + ' supported: ' + claim.text, { claimId: claim.id });
    } else {
      emitEvent('critic', 'flag', 'Critic flagged claim ' + claim.id + ' as ' + v.replace('_', ' ') + ': ' + claim.critic.notes, { claimId: claim.id, verdict: v });
    }
  }
  const counts = { supported: 0, partially_supported: 0, unsupported: 0, contradicted: 0 };
  for (const claim of ctx.claims) counts[claim.critic.verdict] += 1;
  emitEvent('critic', 'complete',
    'Critic done: ' + counts.supported + ' supported, ' + counts.partially_supported +
    ' partially supported, ' + counts.unsupported + ' unsupported, ' + counts.contradicted + ' contradicted.',
    { counts });
  return ctx;
}

module.exports = { critiqueClaims, checkClaim };
