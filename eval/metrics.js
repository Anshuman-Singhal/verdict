'use strict';
// Eval metrics per PLAN 9.3. Pure functions over per-case result arrays.
// Per-case result shape (produced by eval/run-benchmark.js):
// { caseId, expectedCallOptionId, systemCallOptionId, match, confidence,
//   confidenceBand, expectedConfidenceBand, bandMatch,
//   claimsChecked, claimsExcluded, claimsReachedSynthesis, claimsCovered }

const BINS = [
  { label: 'below 55', min: 0, max: 55 },
  { label: '55 to 64', min: 55, max: 65 },
  { label: '65 to 74', min: 65, max: 75 },
  { label: '75 to 84', min: 75, max: 85 },
  { label: '85 and above', min: 85, max: 101 }
];

function verdictAgreement(results) {
  if (!results.length) return 0;
  return results.filter((r) => r.match).length / results.length;
}

// Brier-style score: mean of (p - y) squared, p = confidence / 100 for the
// system call, y = 1 when the call matches the expected call, else 0.
function brierScore(results) {
  if (!results.length) return 0;
  const sum = results.reduce((acc, r) => {
    const p = r.confidence / 100;
    const y = r.match ? 1 : 0;
    return acc + Math.pow(p - y, 2);
  }, 0);
  return sum / results.length;
}

// Expected calibration error with the per-bin table (PLAN 9.3).
function calibration(results) {
  const total = results.length;
  const bins = BINS.map((bin) => {
    const inBin = results.filter((r) => r.confidence >= bin.min && r.confidence < bin.max);
    const count = inBin.length;
    const meanConfidence = count === 0 ? 0 : inBin.reduce((a, r) => a + r.confidence / 100, 0) / count;
    const agreementRate = count === 0 ? 0 : inBin.filter((r) => r.match).length / count;
    const gap = Math.abs(meanConfidence - agreementRate);
    return {
      label: bin.label,
      min: bin.min,
      max: bin.max === 101 ? 100 : bin.max - 1,
      count,
      meanConfidence: Math.round(meanConfidence * 1000) / 1000,
      agreementRate: Math.round(agreementRate * 1000) / 1000,
      gap: Math.round(gap * 1000) / 1000
    };
  });
  const ece = total === 0 ? 0 : bins.reduce((acc, bin) => acc + (bin.count / total) * bin.gap, 0);
  return { ece: Math.round(ece * 1000) / 1000, bins };
}

function citationCoverage(results) {
  const reached = results.reduce((a, r) => a + (r.claimsReachedSynthesis || 0), 0);
  const covered = results.reduce((a, r) => a + (r.claimsCovered || 0), 0);
  return reached === 0 ? 0 : covered / reached;
}

function exclusionRate(results) {
  const checked = results.reduce((a, r) => a + (r.claimsChecked || 0), 0);
  const excluded = results.reduce((a, r) => a + (r.claimsExcluded || 0), 0);
  return checked === 0 ? 0 : excluded / checked;
}

function bandAccuracy(results) {
  if (!results.length) return 0;
  return results.filter((r) => r.bandMatch).length / results.length;
}

function computeMetrics(results) {
  const agreement = verdictAgreement(results);
  const brier = brierScore(results);
  const cal = calibration(results);
  const coverage = citationCoverage(results);
  return {
    agreement: {
      value: Math.round(agreement * 1000) / 1000,
      percent: Math.round(agreement * 1000) / 10,
      label: 'Verdict agreement (fixture-based): ' + results.filter((r) => r.match).length + ' of ' + results.length + ' cases'
    },
    brier: {
      value: Math.round(brier * 1000) / 1000,
      label: 'Brier-style score (fixture-based), lower is better'
    },
    ece: {
      value: cal.ece,
      label: 'Expected calibration error (fixture-based), lower is better'
    },
    bins: cal.bins,
    citationCoverage: {
      value: Math.round(coverage * 1000) / 1000,
      label: 'Citation coverage (fixture-based): share of synthesized claims carrying at least one valid evidence citation'
    },
    bandAccuracy: {
      value: Math.round(bandAccuracy(results) * 1000) / 1000,
      label: 'Confidence band accuracy (fixture-based, diagnostic)'
    },
    exclusionRate: {
      value: Math.round(exclusionRate(results) * 1000) / 1000,
      label: 'Critic exclusion rate (fixture-based, diagnostic)'
    }
  };
}

module.exports = {
  verdictAgreement,
  brierScore,
  calibration,
  citationCoverage,
  exclusionRate,
  bandAccuracy,
  computeMetrics,
  BINS
};
