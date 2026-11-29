'use strict';
// TradeoffList (PLAN 7.2): tradeoffs as the DESIGN 5.6 table (Factor, Favors
// the Call, Against the Call), plus the risks list and the numbered
// what-would-change list. Every entry carries its citation markers.
window.VC = window.VC || {};

function factorOf(verdict, entry) {
  // Tradeoff texts open with the criterion name followed by a colon.
  const idx = entry.text.indexOf(':');
  if (idx > 0 && idx < 60) return entry.text.slice(0, idx);
  return 'Tradeoff';
}
function bodyOf(entry) {
  const idx = entry.text.indexOf(':');
  if (idx > 0 && idx < 60) return entry.text.slice(idx + 1).trim();
  return entry.text;
}

VC.tradeoffTable = function (verdict) {
  const esc = VUtil.esc;
  const rows = (verdict.keyTradeoffs || []).map(function (entry) {
    const favorsCall = entry.favorsOptionId === verdict.call.optionId;
    const text = esc(bodyOf(entry)) + VC.markerHtml(verdict, entry.claimIds);
    const dash = '<span style="color:var(--ink-tertiary)">Scored for the other option on this criterion.</span>';
    return '<tr>' +
      '<td class="factor">' + esc(factorOf(verdict, entry)) + '</td>' +
      '<td>' + (favorsCall ? text : dash) + '</td>' +
      '<td>' + (favorsCall ? dash : text) + '</td>' +
      '</tr>';
  }).join('');
  return '' +
    '<div class="tradeoff-table-wrap"><table class="tradeoff-table" aria-label="Key tradeoffs">' +
    '<thead><tr><th style="width:30%">Factor</th><th style="width:35%">Favors the Call</th><th style="width:35%">Against the Call</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table></div>' +
    '<div class="tradeoff-blocks" hidden></div>';
};

VC.riskList = function (verdict) {
  const esc = VUtil.esc;
  const items = (verdict.risks || []).map(function (entry) {
    return '<li>' + esc(entry.text) + VC.markerHtml(verdict, entry.claimIds) + '</li>';
  }).join('');
  return '<ul class="plain-list">' + items + '</ul>';
};

VC.whatWouldChangeList = function (verdict) {
  const esc = VUtil.esc;
  const items = (verdict.whatWouldChange || []).map(function (entry) {
    return '<li><span>' + esc(entry.text) + VC.markerHtml(verdict, entry.claimIds) + '</span></li>';
  }).join('');
  return '<ol class="numbered-list">' + items + '</ol>';
};
