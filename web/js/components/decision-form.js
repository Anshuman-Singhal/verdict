'use strict';
// DecisionForm (PLAN 7.2 and 6.3): the custom decision form. In mock mode the
// form is present but carries the exact demo notice and does not submit.
window.VC = window.VC || {};
VC.decisionForm = function (mode) {
  const esc = VUtil.esc;
  const notice = mode !== 'live'
    ? '<div class="notice-panel" role="note">Demo build: pick a fixture decision, or enable live mode to run your own.</div>'
    : '';
  const disabled = mode !== 'live' ? ' disabled' : '';
  return '' +
    '<form class="decision-form" id="decision-form">' +
      '<div class="section-head"><span class="label">Your Decision</span><hr class="rule"></div>' +
      '<label class="label" for="decision-text">Your Decision</label>' +
      '<textarea class="decision-textarea" id="decision-text" rows="4" placeholder="Which offer should I take, the startup role in San Francisco or the product role in New York?"' + disabled + '></textarea>' +
      '<div class="form-row">' +
        '<div class="form-field"><label class="label-small" for="decision-option-a">Option A</label>' +
        '<input class="form-input" id="decision-option-a" type="text" placeholder="First option"' + disabled + '></div>' +
        '<div class="form-field"><label class="label-small" for="decision-option-b">Option B</label>' +
        '<input class="form-input" id="decision-option-b" type="text" placeholder="Second option"' + disabled + '></div>' +
      '</div>' +
      '<div class="form-row">' +
        '<div class="form-field"><label class="label-small" for="decision-budget">Budget (USD, optional)</label>' +
        '<input class="form-input" id="decision-budget" type="number" min="0" placeholder="1600"' + disabled + '></div>' +
        '<div class="form-field"><label class="label-small" for="decision-deadline">Deadline (optional)</label>' +
        '<input class="form-input" id="decision-deadline" type="text" placeholder="End of the month"' + disabled + '></div>' +
      '</div>' +
      '<div class="form-actions">' +
        '<span class="caption" style="color:var(--ink-secondary)">Include budget, deadline, and constraints if you have them.</span>' +
        '<button type="submit" class="btn-primary"' + disabled + '>Research This Decision</button>' +
      '</div>' +
      (notice ? '<div style="margin-top:16px">' + notice + '</div>' : '') +
    '</form>';
};
