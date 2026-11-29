'use strict';
// Pipeline orchestrator per PLAN 4.2. Runs agents in order, emits activity
// events, assembles the final verdict, and hands the run record to the caller
// for persistence. Only this module imports the agents.
const { planDecision } = require('../agents/planner');
const { gatherEvidence } = require('../agents/gatherer');
const { critiqueClaims } = require('../agents/critic');
const { synthesizeVerdict, prepareScoring, survivingClaims } = require('../agents/synthesizer');
const { validateVerdict } = require('../engine/validate');
const { createEvidenceStore } = require('../store/evidence-store');
const { createJevClient } = require('../decision/jev-client');
const { applyDecision } = require('../decision/decision-layer');

// Event cadence for the live feed (PLAN 6.4). The delay affects timing only,
// never content or order. Tests and the benchmark set fast mode to skip it.
// VERDICT_EVENT_DELAY_MS overrides the within-step delay (0 disables it).
const EVENT_DELAY_MS = process.env.VERDICT_EVENT_DELAY_MS !== undefined
  ? Number(process.env.VERDICT_EVENT_DELAY_MS)
  : 120;
const BOUNDARY_DELAY_MS = 400;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// runPipeline({ runId, decision, bundle, mode, fast, generatedAt, startedAt,
//   judgment, decisionClient })
// judgment is "rubric" by default, or "jev" for the optional decision model
// layer. mode keeps its current meaning for the agents (content source: mock
// or live) and is never changed by the judgment layer.
// Returns the complete run record (PLAN 3.8). The caller persists it.
async function runPipeline(options) {
  const { runId, decision, bundle, mode } = options;
  const judgment = options.judgment || 'rubric';
  const fast = Boolean(options.fast);
  const startedAt = options.startedAt || new Date().toISOString();
  const generatedAt = options.generatedAt || startedAt;

  const record = {
    runId,
    status: 'running',
    decision,
    plan: null,
    events: [],
    verdict: null,
    error: null,
    startedAt,
    finishedAt: null
  };

  const store = createEvidenceStore();
  const ctx = {
    runId,
    mode,
    decision,
    bundle: bundle || null,
    plan: null,
    evidence: [],
    claims: [],
    criterionScores: [],
    evidenceById: store.evidenceById,
    claimsById: store.claimsById,
    generatedAt
  };

  let seq = 0;
  let lastAgent = null;
  async function emitEvent(agent, type, message, payload) {
    seq += 1;
    record.events.push({
      seq,
      runId,
      agent,
      type,
      message,
      payload: payload || null,
      at: new Date().toISOString()
    });
    if (!fast) {
      const boundary = lastAgent !== null && lastAgent !== agent;
      await sleep(boundary ? BOUNDARY_DELAY_MS : EVENT_DELAY_MS);
    }
    lastAgent = agent;
  }
  // Agents call emitEvent synchronously in their signatures; wrap so each
  // call still returns a promise the pipeline can pace. Agent modules treat
  // emitEvent as fire and record, so the orchestrator paces by awaiting a
  // tick between steps instead. To keep event order exact, agents receive a
  // synchronous recorder and pacing happens at agent boundaries below.
  const syncEmit = (agent, type, message, payload) => {
    seq += 1;
    const event = {
      seq,
      runId,
      agent,
      type,
      message,
      payload: payload || null,
      at: new Date().toISOString()
    };
    record.events.push(event);
    // Optional live observer, used by the server so polling clients can see
    // events while the run is still in progress.
    if (typeof options.onEvent === 'function') options.onEvent(event, record);
  };
  void emitEvent;

  try {
    // Step 1, plan.
    await planDecision(ctx, syncEmit);
    record.plan = ctx.plan;
    if (!fast) await sleep(BOUNDARY_DELAY_MS);

    // Step 2, gather.
    await gatherEvidence(ctx, syncEmit);
    // Load the evidence store view now that evidence and claims exist.
    store.loadBundle({ evidence: ctx.evidence, claims: ctx.claims });
    ctx.evidenceById = store.evidenceById;
    ctx.claimsById = store.claimsById;
    if (!fast) await sleep(BOUNDARY_DELAY_MS);

    // Step 3, critique.
    await critiqueClaims(ctx, syncEmit);
    if (!fast) await sleep(BOUNDARY_DELAY_MS);

    // Step 4, score. Criterion scores come from the bundle in mock mode.
    if (mode === 'live') {
      const { proposeCriterionScores } = require('../live/llm-client');
      ctx.criterionScores = await proposeCriterionScores(ctx);
    } else if (!bundle && judgment === 'jev') {
      // No bundle content to score from, so treat content like live here.
      const { proposeCriterionScores } = require('../live/llm-client');
      ctx.criterionScores = await proposeCriterionScores(ctx);
    } else {
      ctx.criterionScores = (bundle && bundle.criterionScores) || [];
    }
    // Drop any score entry whose supporting claims were all excluded,
    // replacing it with a neutral 5.0 and a flag event (PLAN Step 4). The
    // shipped fixtures never trigger this path; a test asserts that.
    const survivingIds = new Set(survivingClaims(ctx).map((c) => c.id));
    for (const cs of ctx.criterionScores) {
      for (const entry of cs.scores) {
        const kept = (entry.claimIds || []).filter((id) => survivingIds.has(id));
        if (kept.length === 0) {
          syncEmit('scoring', 'flag',
            'Score for ' + entry.optionId + ' on ' + cs.criterionId +
            ' lost all supporting claims in critique; replaced with a neutral 5.0.',
            { criterionId: cs.criterionId, optionId: entry.optionId });
          entry.score = 5.0;
          entry.claimIds = ctx.claims.filter((c) => survivingIds.has(c.id)).slice(0, 1).map((c) => c.id);
          entry.rationale = 'Neutral replacement score: the original supporting claims did not survive critique. ' + entry.rationale;
        } else {
          entry.claimIds = kept;
        }
      }
    }
    let scoring = prepareScoring(ctx);
    ctx.scoringResult = scoring;
    for (const cs of ctx.criterionScores) {
      const parts = cs.scores.map((s) => {
        const opt = decision.options.find((o) => o.id === s.optionId);
        return (opt ? opt.name : s.optionId) + ' ' + s.score.toFixed(1);
      }).join(', ');
      syncEmit('scoring', 'score', 'Scored ' + cs.criterionName + ' (weight ' + Math.round(cs.weight * 100) + ' percent): ' + parts + '.', { criterionId: cs.criterionId });
    }
    syncEmit('scoring', 'score',
      'Weighted totals: ' + scoring.weightedTotals.map((t) => t.optionName + ' ' + t.total.toFixed(2)).join(', ') +
      '. Margin ' + scoring.margin.toFixed(2) + '.',
      { margin: scoring.margin });
    // Optional judgment layer: a System One decision model (Jev) may replace
    // the call and confidence. The rubric totals and margin are kept, and
    // any failure falls back to the deterministic rubric.
    if (judgment === 'jev') {
      const client = options.decisionClient || createJevClient({ apiKey: process.env.OPENROUTER_API_KEY });
      syncEmit('scoring', 'score',
        'Judgment layer: asking the Jev decision model (typesafe/jev-1.14) for win, driver, and evidence strength probabilities.',
        { judgment: 'jev', model: 'typesafe/jev-1.14' });
      const decided = await applyDecision(client, ctx, scoring);
      if (decided) {
        scoring = decided;
        ctx.scoringResult = scoring;
      } else {
        syncEmit('scoring', 'flag',
          'Decision model unavailable; the deterministic rubric stands.',
          { judgment: 'jev', fallback: true });
        scoring.judgment = { source: 'rubric', fallback: true, reason: 'decision model unavailable or returned an invalid response' };
      }
    } else {
      scoring.judgment = { source: 'rubric' };
    }
    if (!fast) await sleep(BOUNDARY_DELAY_MS);

    // Step 5, synthesize.
    const verdict = await synthesizeVerdict(ctx, scoring, syncEmit);

    // Step 6, validate and finish. Persistence is the caller's job.
    const validation = validateVerdict(verdict);
    if (!validation.ok) {
      record.status = 'failed';
      record.error = 'Verdict failed validation: ' + validation.errors.join('; ');
      syncEmit('system', 'error', record.error, { errors: validation.errors });
    } else {
      record.verdict = verdict;
      record.status = 'complete';
      syncEmit('system', 'complete', 'Run complete. Verdict ' + verdict.id + ' is ready.', { verdictId: verdict.id });
    }
  } catch (err) {
    record.status = 'failed';
    record.error = err && err.message ? err.message : String(err);
    syncEmit('system', 'error', 'Run failed: ' + record.error, null);
  }

  record.finishedAt = new Date().toISOString();
  // The full claim list, including excluded claims with critic verdicts, is
  // part of the run record so the critic's work stays visible (PLAN 4.2).
  record.claims = ctx.claims;
  record.evidence = ctx.evidence;
  return record;
}

module.exports = { runPipeline, EVENT_DELAY_MS };
