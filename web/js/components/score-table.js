'use strict';
// ScoreTable (PLAN 7.2): criterion by option matrix with weights, per-cell
// rationale, weighted totals, and the margin called out.
window.VC = window.VC || {};
VC.scoreTable = function (verdict) {
  const esc = VUtil.esc;
  const options = verdict.weightedTotals.map(function (t) { return t.optionId; });
  const nameOf = function (id) {
    const t = verdict.weightedTotals.find(function (x) { return x.optionId === id; });
    return t ? t.optionName : id;
  };
  const winnerId = verdict.call.optionId;
  const head = '<tr><th>Criterion (weight)</th>' + options.map(function (id) {
    return '<th class="' + (id === winnerId ? 'winner-col' : '') + '">' + esc(nameOf(id)) + '</th>';
  }).join('') + '</tr>';
  const rows = verdict.criterionScores.map(function (cs) {
    const cells = options.map(function (id) {
      const entry = cs.scores.find(function (s) { return s.optionId === id; });
      if (!entry) return '<td></td>';
      return '<td class="' + (id === winnerId ? 'winner-col' : '') + '">' +
        '<strong>' + entry.score.toFixed(1) + '</strong>' +
        '<span class="rationale">' + esc(entry.rationale) + '</span></td>';
    }).join('');
    return '<tr><td><strong>' + esc(cs.criterionName) + '</strong><br>' +
      '<span class="caption" style="color:var(--ink-secondary)">' + Math.round(cs.weight * 100) + ' percent</span></td>' + cells + '</tr>';
  }).join('');
  const totals = '<tr class="totals"><td>Weighted total<br>' +
    '<span class="caption" style="color:var(--ink-secondary)">Margin ' + verdict.margin.toFixed(2) + ' for the call</span></td>' +
    options.map(function (id) {
      const t = verdict.weightedTotals.find(function (x) { return x.optionId === id; });
      return '<td class="' + (id === winnerId ? 'winner-col' : '') + '">' + t.total.toFixed(2) + '</td>';
    }).join('') + '</tr>';
  return '<div class="score-table-wrap"><table class="score-table" aria-label="Criterion scores by option">' +
    '<thead>' + head + '</thead><tbody>' + rows + totals + '</tbody></table></div>';
};
