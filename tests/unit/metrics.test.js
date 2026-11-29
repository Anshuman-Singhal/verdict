'use strict';
// T-U12 (PLAN 9.4): metrics on a fixed 4-case toy set with hand-computed values.
// Toy set: confidences 80 (match), 60 (match), 60 (miss), 40 (miss).
// Agreement = 2/4 = 0.5.
// Brier = (0.04 + 0.16 + 0.36 + 0.16) / 4 = 0.18.
// ECE: below 55 bin gap 0.40 weighted 1/4 = 0.10; 55 to 64 bin gap 0.10
// weighted 2/4 = 0.05; 75 to 84 bin gap 0.20 weighted 1/4 = 0.05. Total 0.20.
// Citation coverage = 33 covered / 34 reached = 0.9706.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { verdictAgreement, brierScore, calibration, citationCoverage, bandAccuracy } = require('../../eval/metrics');

const toy = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'toy-results.json'), 'utf8'));

test('T-U12: agreement on the toy set is 0.5', () => {
  assert.strictEqual(verdictAgreement(toy), 0.5);
});

test('T-U12: Brier-style score on the toy set is 0.18', () => {
  assert.ok(Math.abs(brierScore(toy) - 0.18) < 1e-9, 'got ' + brierScore(toy));
});

test('T-U12: ECE on the toy set is 0.20 with the expected bin table', () => {
  const { ece, bins } = calibration(toy);
  assert.ok(Math.abs(ece - 0.2) < 1e-9, 'got ' + ece);
  const byLabel = Object.fromEntries(bins.map((b) => [b.label, b]));
  assert.strictEqual(byLabel['below 55'].count, 1);
  assert.strictEqual(byLabel['55 to 64'].count, 2);
  assert.strictEqual(byLabel['65 to 74'].count, 0);
  assert.strictEqual(byLabel['75 to 84'].count, 1);
  assert.strictEqual(byLabel['85 and above'].count, 0);
});

test('T-U12: citation coverage and band accuracy on the toy set', () => {
  assert.ok(Math.abs(citationCoverage(toy) - 33 / 34) < 1e-9);
  assert.strictEqual(bandAccuracy(toy), 0.75);
});
