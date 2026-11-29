'use strict';
// Gatherer agents per PLAN 4.2 Step 2. One gatherer pass per option.
// Mock mode replays the fixture bundle slice for the option, in bundle order,
// emitting one finding event per evidence item. Draft claims are born with
// critic set to null in live mode; mock bundles carry authored critic results
// that the critic step then replays and verifies (PLAN 4.4).

async function gatherForOption(ctx, optionId, emitEvent) {
  const option = ctx.decision.options.find((o) => o.id === optionId);
  const optionName = option ? option.name : optionId;
  emitEvent('gatherer', 'start', 'Gatherer collecting evidence for ' + optionName + '.', { optionId });
  if (ctx.mode === 'live') {
    const { gatherWithSearch } = require('../live/search-client');
    const tasks = ctx.plan.gatherTasks.filter((t) => t.optionId === optionId);
    const { evidence, claims } = await gatherWithSearch(ctx.decision, tasks);
    ctx.evidence.push(...evidence);
    ctx.claims.push(...claims);
    for (const item of evidence) {
      emitEvent('gatherer', 'finding', 'Found evidence ' + item.id + ': ' + item.summary, { evidenceId: item.id, optionId });
    }
  } else {
    if (!ctx.bundle) throw new Error('Mock gatherer needs a fixture bundle.');
    const items = (ctx.bundle.evidence || []).filter((e) => e.optionId === optionId);
    for (const item of items) {
      ctx.evidence.push(item);
      emitEvent('gatherer', 'finding',
        'Found evidence ' + item.id + ' from ' + item.source.publisher + ': ' + item.summary,
        { evidenceId: item.id, optionId });
    }
    const claims = (ctx.bundle.claims || []).filter((c) => c.optionId === optionId);
    for (const claim of claims) {
      // A draft claim with no evidence is rejected here and never reaches
      // the critic (PLAN 4.3 rule 1).
      if (!claim.evidenceIds || claim.evidenceIds.length === 0) {
        emitEvent('gatherer', 'flag', 'Gatherer rejected draft claim ' + claim.id + ': no cited evidence.', { claimId: claim.id });
        continue;
      }
      ctx.claims.push(claim);
    }
  }
  emitEvent('gatherer', 'complete', 'Gathering done for ' + optionName + '.', { optionId });
  return ctx;
}

async function gatherEvidence(ctx, emitEvent) {
  for (const option of ctx.decision.options) {
    await gatherForOption(ctx, option.id, emitEvent);
  }
  return ctx;
}

module.exports = { gatherForOption, gatherEvidence };
