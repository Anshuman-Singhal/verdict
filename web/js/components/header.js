'use strict';
// AppHeader (PLAN 7.2, DESIGN 5.1): newspaper masthead with double rule.
window.VC = window.VC || {};
VC.header = function (mode) {
  const esc = VUtil.esc;
  const badge = mode === 'live' ? 'Live run' : 'Fixture demo';
  return '' +
    '<div class="masthead-rule-top"></div>' +
    '<header class="masthead">' +
      '<div class="masthead-left">' +
        '<a class="wordmark" href="#/new">Verdict</a>' +
        '<span class="masthead-divider" aria-hidden="true"></span>' +
        '<span class="label descriptor">AI Research Analyst</span>' +
        '<span class="mode-badge">' + esc(badge) + '</span>' +
      '</div>' +
      '<nav>' +
        '<a href="#/new">New Decision</a>' +
        '<a href="#/benchmark">Benchmark</a>' +
        '<a href="#/new" data-scroll-how="1">How It Works</a>' +
      '</nav>' +
    '</header>';
};
