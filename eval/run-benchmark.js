'use strict';
// Benchmark harness per PLAN 9. Loads the 20 pre-registered cases, runs the
// mock pipeline per case, computes metrics, writes eval/results/latest.json,
// and prints a plain text summary. All numbers are fixture-based: the expected
// calls are rubric-grounded expectations authored with each case (PLAN 9.2),
// not real world outcomes.
//
// A second pass per case runs the same mock content with judgment set to
// jev and the fixture decision client, so the results also carry a rubric
// versus decision comparison. That second pass uses synthetic recorded
// responses in the Jev Decisions API shape (see
// eval/generate-decision-fixtures.js). It is not live Jev, and its numbers
// measure the plumbing and the decision rule only.
const fs = require('node:fs');
const path = require('node:path');
const { runPipeline } = require('../src/pipeline/run-pipeline');
const { computeMetrics } = require('./metrics');
const { survivingClaims } = require('../src/agents/synthesizer');
const { createFixtureDecisionClient } = require('../src/decision/fixture-client');

const ROOT = path.join(__dirname, '..');
const CASES_PATH = path.join(ROOT, 'data', 'benchmark', 'cases.json');
const RESULTS_PATH = path.join(__dirname, 'results', 'latest.json');

function buildCaseResult(benchCase, record) {
  if (record.status !== 'complete') {
    return {
      caseId: benchCase.id,
      category: benchCase.category,
      expectedCallOptionId: benchCase.expectedCallOptionId,
      systemCallOptionId: null,
      match: false,
      confidence: 0,
      confidenceBand: 'low',
      expectedConfidenceBand: benchCase.expectedConfidenceBand,
      bandMatch: false,
      citationCoverage: 0,
      claimsChecked: 0,
      claimsExcluded: 0,
      claimsReachedSynthesis: 0,
      claimsCovered: 0,
      error: record.error
    };
  }
  const verdict = record.verdict;
  const claims = record.claims || [];
  const excluded = claims.filter((c) => c.critic && ['unsupported', 'contradicted'].includes(c.critic.verdict)).length;
  const evidenceIds = new Set((record.evidence || []).map((e) => e.id));
  const synthCtx = { claims };
  const reached = survivingClaims(synthCtx);
  const covered = reached.filter((c) => c.evidenceIds.some((id) => evidenceIds.has(id))).length;
  return {
    caseId: benchCase.id,
    category: benchCase.category,
    expectedCallOptionId: benchCase.expectedCallOptionId,
    systemCallOptionId: verdict.call.optionId,
    match: verdict.call.optionId === benchCase.expectedCallOptionId,
    confidence: verdict.confidence,
    confidenceBand: verdict.confidenceBand,
    expectedConfidenceBand: benchCase.expectedConfidenceBand,
    bandMatch: verdict.confidenceBand === benchCase.expectedConfidenceBand,
    citationCoverage: verdict.criticSummary.citationCoverage,
    claimsChecked: claims.length,
    claimsExcluded: excluded,
    claimsReachedSynthesis: reached.length,
    claimsCovered: covered
  };
}

function modeMetrics(metrics) {
  return {
    agreement: metrics.agreement,
    brier: metrics.brier,
    ece: metrics.ece,
    bins: metrics.bins,
    citationCoverage: metrics.citationCoverage
  };
}

async function runBenchmark() {
  const { cases } = JSON.parse(fs.readFileSync(CASES_PATH, 'utf8'));
  const fixtureDecisionClient = createFixtureDecisionClient();
  const rubricPerCase = [];
  const decisionPerCase = [];
  const perCase = [];
  for (const benchCase of cases) {
    const bundle = JSON.parse(fs.readFileSync(path.join(ROOT, benchCase.bundleRef), 'utf8'));
    const record = await runPipeline({
      runId: 'bench-run-' + benchCase.id,
      decision: bundle.decision,
      bundle,
      mode: 'mock',
      fast: true,
      startedAt: '2026-10-20T00:00:00.000Z',
      generatedAt: '2026-10-20T00:00:00.000Z'
    });
    const rubricResult = buildCaseResult(benchCase, record);
    rubricPerCase.push(rubricResult);

    const decisionBundle = JSON.parse(fs.readFileSync(path.join(ROOT, benchCase.bundleRef), 'utf8'));
    const decisionRecord = await runPipeline({
      runId: 'bench-decision-run-' + benchCase.id,
      decision: decisionBundle.decision,
      bundle: decisionBundle,
      mode: 'mock',
      judgment: 'jev',
      decisionClient: fixtureDecisionClient,
      fast: true,
      startedAt: '2026-10-20T00:00:00.000Z',
      generatedAt: '2026-10-20T00:00:00.000Z'
    });
    const decisionResult = buildCaseResult(benchCase, decisionRecord);
    decisionPerCase.push(decisionResult);

    perCase.push({
      ...rubricResult,
      decisionCallOptionId: decisionResult.systemCallOptionId,
      decisionConfidence: decisionResult.confidence,
      decisionMatch: decisionResult.match
    });
  }
  const metrics = computeMetrics(rubricPerCase);
  const decisionMetrics = computeMetrics(decisionPerCase);
  const sameCallCount = perCase.filter((c) => c.systemCallOptionId !== null && c.systemCallOptionId === c.decisionCallOptionId).length;
  const differingCaseIds = perCase
    .filter((c) => c.systemCallOptionId !== c.decisionCallOptionId)
    .map((c) => c.caseId);
  const results = {
    runAt: new Date().toISOString(),
    isFixtureBased: true,
    caseCount: perCase.length,
    agreement: metrics.agreement,
    brier: metrics.brier,
    ece: metrics.ece,
    bins: metrics.bins,
    citationCoverage: metrics.citationCoverage,
    bandAccuracy: metrics.bandAccuracy,
    exclusionRate: metrics.exclusionRate,
    modes: {
      rubric: modeMetrics(metrics),
      decision: {
        ...modeMetrics(decisionMetrics),
        judgmentSource: 'jev-fixture'
      }
    },
    comparison: {
      crossModeAgreement: perCase.length === 0 ? 0 : Math.round((sameCallCount / perCase.length) * 1000) / 1000,
      differingCaseIds
    },
    perCase
  };
  fs.mkdirSync(path.dirname(RESULTS_PATH), { recursive: true });
  fs.writeFileSync(RESULTS_PATH, JSON.stringify(results, null, 2), 'utf8');
  return results;
}

function printSummary(results) {
  const lines = [];
  lines.push('Verdict fixture benchmark');
  lines.push('Cases: ' + results.caseCount + ' (all fixture-based)');
  lines.push('Verdict agreement (fixture-based): ' + results.agreement.percent + ' percent (' + results.agreement.label.split(':')[1].trim() + ')');
  lines.push('Brier-style score (fixture-based): ' + results.brier.value.toFixed(3) + ' (lower is better)');
  lines.push('Expected calibration error (fixture-based): ' + results.ece.value.toFixed(3));
  lines.push('Calibration bins (fixture-based):');
  for (const bin of results.bins) {
    lines.push('  ' + bin.label + ': n=' + bin.count + ', mean confidence ' + bin.meanConfidence +
      ', agreement ' + bin.agreementRate + ', gap ' + bin.gap);
  }
  lines.push('Citation coverage (fixture-based): ' + results.citationCoverage.value);
  lines.push('Confidence band accuracy (fixture-based, diagnostic): ' + results.bandAccuracy.value);
  lines.push('Critic exclusion rate (fixture-based, diagnostic): ' + results.exclusionRate.value);
  if (results.modes && results.comparison) {
    lines.push('');
    lines.push('Decision mode comparison (synthetic recorded responses, not live Jev):');
    lines.push('  The decision pass used synthetic recorded responses in the Jev Decisions API shape, generated by eval/generate-decision-fixtures.js. It was not live Jev.');
    lines.push('  Decision agreement (fixture-based): ' + results.modes.decision.agreement.value);
    lines.push('  Decision Brier-style score (fixture-based): ' + results.modes.decision.brier.value.toFixed(3) + ' (lower is better)');
    lines.push('  Decision expected calibration error (fixture-based): ' + results.modes.decision.ece.value.toFixed(3));
    lines.push('  Decision citation coverage (fixture-based): ' + results.modes.decision.citationCoverage.value);
    lines.push('  Cross-mode agreement: ' + results.comparison.crossModeAgreement + ' (share of cases where rubric and decision modes make the same call)');
    lines.push('  Differing case ids: ' + (results.comparison.differingCaseIds.length ? results.comparison.differingCaseIds.join(', ') : 'none'));
  }
  lines.push('Results written to eval/results/latest.json');
  return lines.join('\n');
}

if (require.main === module) {
  runBenchmark()
    .then((results) => { console.log(printSummary(results)); })
    .catch((err) => { console.error('Benchmark failed: ' + err.message); process.exit(1); });
}

module.exports = { runBenchmark, printSummary, RESULTS_PATH };
