'use strict';
// T-I1 through T-I4 (PLAN 9.4): the mock pipeline on all four fixtures.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { runPipeline } = require('../../src/pipeline/run-pipeline');
const { validateVerdict } = require('../../src/engine/validate');

const FIXTURE_DIR = path.join(__dirname, '..', '..', 'data', 'fixtures');
const fixtureFiles = fs.readdirSync(FIXTURE_DIR).filter((f) => f.endsWith('.json')).sort();

async function runFixture(file) {
  const bundle = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, file), 'utf8'));
  const record = await runPipeline({
    runId: 'test-run-' + bundle.fixtureId,
    decision: bundle.decision,
    bundle,
    mode: 'mock',
    fast: true,
    startedAt: '2026-10-20T00:00:00.000Z',
    generatedAt: '2026-10-20T00:00:00.000Z'
  });
  return { bundle, record };
}

test('fixtures: exactly 4 fixture bundles ship', () => {
  assert.strictEqual(fixtureFiles.length, 4);
});

for (const file of fixtureFiles) {
  test('T-I1 and T-I2: ' + file + ' completes, validates, and matches its expected summary', async () => {
    const { bundle, record } = await runFixture(file);
    assert.strictEqual(record.status, 'complete', record.error || '');
    const v = validateVerdict(record.verdict);
    assert.strictEqual(v.ok, true, v.errors.join('; '));
    assert.strictEqual(record.verdict.call.optionId, bundle.expectedVerdictSummary.callOptionId);
    assert.strictEqual(record.verdict.confidence, bundle.expectedVerdictSummary.confidence);
  });

  test('T-I3: ' + file + ' has no dangling claim or evidence ids in the verdict', async () => {
    const { bundle, record } = await runFixture(file);
    const claimIds = new Set(bundle.claims.map((c) => c.id));
    const evidenceIds = new Set(bundle.evidence.map((e) => e.id));
    const verdict = record.verdict;
    const referenced = [...verdict.keyClaims];
    for (const entry of [...verdict.keyTradeoffs, ...verdict.risks, ...verdict.whatWouldChange]) {
      referenced.push(...entry.claimIds);
    }
    for (const cs of verdict.criterionScores) {
      for (const s of cs.scores) referenced.push(...s.claimIds);
    }
    for (const id of referenced) assert.ok(claimIds.has(id), 'dangling claim id ' + id);
    for (const citation of verdict.citations) {
      assert.ok(evidenceIds.has(citation.evidenceId), 'dangling evidence id ' + citation.evidenceId);
      for (const id of citation.claimIds) assert.ok(claimIds.has(id), 'citation cites unknown claim ' + id);
    }
    // Every tradeoff, risk, and what-would-change entry carries a citation path.
    for (const entry of [...verdict.keyTradeoffs, ...verdict.risks, ...verdict.whatWouldChange]) {
      assert.ok(entry.claimIds.length >= 1, 'entry without claim ids: ' + entry.text);
    }
  });

  test('T-I4: ' + file + ' excluded claims stay visible in the record and out of the verdict body', async () => {
    const { record } = await runFixture(file);
    const excluded = (record.claims || []).filter(
      (c) => c.critic && ['unsupported', 'contradicted'].includes(c.critic.verdict)
    );
    assert.ok(excluded.length >= 1, 'every fixture must have at least one excluded claim');
    const verdict = record.verdict;
    const bodyClaimIds = new Set(verdict.keyClaims);
    for (const entry of [...verdict.keyTradeoffs, ...verdict.risks, ...verdict.whatWouldChange]) {
      for (const id of entry.claimIds) bodyClaimIds.add(id);
    }
    for (const cs of verdict.criterionScores) {
      for (const s of cs.scores) for (const id of s.claimIds) bodyClaimIds.add(id);
    }
    for (const claim of excluded) {
      assert.ok(!bodyClaimIds.has(claim.id), 'excluded claim leaked into verdict: ' + claim.id);
    }
    // The neutral replacement path from PLAN Step 4 must not trigger on the
    // shipped fixtures.
    const flags = record.events.filter((e) => e.agent === 'scoring' && e.type === 'flag');
    assert.strictEqual(flags.length, 0, 'unexpected neutral score replacement: ' + JSON.stringify(flags));
  });
}
