'use strict';
// FixturePicker (PLAN 7.2): fixture decisions as editorial list rows.
window.VC = window.VC || {};
VC.fixturePicker = function (fixtures) {
  const esc = VUtil.esc;
  if (!fixtures || fixtures.length === 0) {
    return '<p class="loading-line">Loading fixture decisions.</p>';
  }
  const rows = fixtures.map(function (f) {
    return '' +
      '<div class="fixture-row" data-fixture-row="' + esc(f.id) + '">' +
        '<div class="fixture-title">' + esc(f.title) + '</div>' +
        '<div class="fixture-options">' + esc(f.optionNames.join(' vs ')) + '</div>' +
        '<div class="fixture-meta">' +
          '<span class="tag">' + esc(f.category) + '</span>' +
          '<span>' + esc(f.evidenceCount) + ' evidence items</span>' +
          '<span>' + esc(f.claimCount) + ' claims checked by the critic</span>' +
        '</div>' +
        '<div class="fixture-run">' +
          '<button type="button" class="btn-primary" data-run-fixture="' + esc(f.id) + '">Research This Decision</button>' +
        '</div>' +
      '</div>';
  }).join('');
  return '' +
    '<div class="section-head"><span class="label">Fixture Decisions</span><hr class="rule"></div>' +
    '<div class="fixture-list">' + rows + '</div>';
};
