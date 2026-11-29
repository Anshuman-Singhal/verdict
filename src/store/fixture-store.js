'use strict';
// Fixture store: loads and indexes data/fixtures/ at startup (PLAN 2.1).
const fs = require('node:fs');
const path = require('node:path');

const FIXTURES_DIR = path.join(__dirname, '..', '..', 'data', 'fixtures');
const CATEGORIES = {
  'laptop-m3-vs-xps14': 'laptop',
  'job-fde-startup-vs-pm-bigco': 'job-offer',
  'apartment-westphilly-vs-centercity': 'apartment',
  'headphones-xm5-vs-qc-ultra': 'headphones'
};

function loadAllFixtures() {
  if (!fs.existsSync(FIXTURES_DIR)) return [];
  return fs.readdirSync(FIXTURES_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, f), 'utf8')));
}

function loadFixture(fixtureId) {
  const p = path.join(FIXTURES_DIR, fixtureId + '.json');
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function fixtureSummaries() {
  return loadAllFixtures().map((bundle) => ({
    id: bundle.fixtureId,
    title: bundle.decision.title,
    question: bundle.decision.question,
    optionNames: bundle.decision.options.map((o) => o.name),
    category: CATEGORIES[bundle.fixtureId] || 'other',
    evidenceCount: (bundle.evidence || []).length,
    claimCount: (bundle.claims || []).length
  }));
}

module.exports = { loadAllFixtures, loadFixture, fixtureSummaries, FIXTURES_DIR };
