'use strict';
// BenchmarkTable (PLAN 7.2): per-case expected call, system call, match,
// confidence, expected band, and citation coverage.
window.VC = window.VC || {};
VC.benchmarkTable = function (results) {
  const esc = VUtil.esc;
  const rows = (results.perCase || []).map(function (r) {
    return '<tr>' +
      '<td>' + esc(r.caseId) + '</td>' +
      '<td>' + esc(r.category) + '</td>' +
      '<td>' + esc(r.expectedCallOptionId) + '</td>' +
      '<td>' + esc(r.systemCallOptionId || 'run failed') + '</td>' +
      '<td class="' + (r.match ? 'match-yes' : 'match-no') + '">' + (r.match ? 'Match' : 'Miss') + '</td>' +
      '<td>' + r.confidence + '</td>' +
      '<td>' + esc(r.confidenceBand) + ' (expected ' + esc(r.expectedConfidenceBand) + ')</td>' +
      '<td>' + (typeof r.citationCoverage === 'number' ? r.citationCoverage.toFixed(2) : '') + '</td>' +
      '</tr>';
  }).join('');
  return '<div style="overflow-x:auto"><table class="data-table" aria-label="Per-case benchmark results">' +
    '<thead><tr><th>Case</th><th>Category</th><th>Expected Call</th><th>System Call</th><th>Result</th>' +
    '<th>Confidence</th><th>Band</th><th>Citation Coverage</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div>';
};

VC.binsTable = function (bins) {
  const esc = VUtil.esc;
  const rows = (bins || []).map(function (b) {
    return '<tr><td>' + esc(b.label) + '</td><td>' + b.count + '</td><td>' + b.meanConfidence +
      '</td><td>' + b.agreementRate + '</td><td>' + b.gap + '</td></tr>';
  }).join('');
  return '<table class="data-table" aria-label="Calibration bins">' +
    '<thead><tr><th>Confidence Bin</th><th>Cases</th><th>Mean Confidence</th><th>Agreement Rate</th><th>Gap</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table>';
};
