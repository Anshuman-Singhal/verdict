'use strict';
// EvidenceDrawer (PLAN 7.2): slide-over listing every EvidenceItem and Claim
// for the run, including the claims the critic excluded, filterable by option
// and criterion.
window.VC = window.VC || {};
VC.openEvidenceDrawer = function (record) {
  const esc = VUtil.esc;
  const root = document.getElementById('drawer-root');
  if (!root) return;
  const evidence = record.evidence || [];
  const claims = record.claims || [];
  const evidenceById = {};
  for (const item of evidence) evidenceById[item.id] = item;
  const optionIds = record.decision.options.map(function (o) { return o.id; });
  const optionName = function (id) {
    const o = record.decision.options.find(function (x) { return x.id === id; });
    return o ? o.name : id;
  };
  const criteria = [];
  for (const item of evidence) if (!criteria.includes(item.criterionId)) criteria.push(item.criterionId);

  function renderList(optionFilter, criterionFilter) {
    const claimHtml = claims
      .filter(function (c) { return (!optionFilter || c.optionId === optionFilter) && (!criterionFilter || c.criterionId === criterionFilter); })
      .map(function (c) {
        const v = c.critic ? c.critic.verdict : 'unchecked';
        const sources = c.evidenceIds.map(function (id) {
          const item = evidenceById[id];
          return item ? item.source.publisher : id;
        }).join('; ');
        return '<div class="drawer-item">' +
          '<div class="drawer-title">' + esc(c.id) + ' <span class="verdict-chip chip-' + esc(v) + '">' + esc(v.replace('_', ' ')) + '</span></div>' +
          '<p>' + esc(c.text) + '</p>' +
          '<p class="caption">' + esc(optionName(c.optionId)) + ', criterion ' + esc(c.criterionId) +
          (c.critic ? '. Critic: ' + esc(c.critic.notes) : '') + '</p>' +
          '<p class="caption">Sources: ' + esc(sources) + '</p>' +
          '</div>';
      }).join('');
    const evidenceHtml = evidence
      .filter(function (e) { return (!optionFilter || e.optionId === optionFilter) && (!criterionFilter || e.criterionId === criterionFilter); })
      .map(function (e) {
        return '<div class="drawer-item">' +
          '<div class="drawer-title">' + esc(e.id) + ': ' + esc(e.source.title) + '</div>' +
          '<p>&ldquo;' + esc(e.quote) + '&rdquo;</p>' +
          '<p class="caption">' + esc(e.source.publisher) + ', ' + esc(VUtil.domainOf(e.source.url)) +
          ', retrieved ' + esc(VUtil.formatDate(e.source.retrievedAt)) +
          '. Reliability ' + e.reliability.toFixed(2) + ', stance ' + esc(e.stance) + '.</p>' +
          '</div>';
      }).join('');
    return '<div class="section-head" style="margin-top:24px"><span class="label">Claims, including excluded</span><hr class="rule"></div>' +
      claimHtml +
      '<div class="section-head" style="margin-top:24px"><span class="label">Evidence</span><hr class="rule"></div>' +
      evidenceHtml;
  }

  root.innerHTML =
    '<aside class="evidence-drawer" role="dialog" aria-label="Evidence drawer">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline">' +
        '<h3>Evidence and Claims</h3>' +
        '<button type="button" class="text-action" data-close-drawer="1">Close</button>' +
      '</div>' +
      '<div class="drawer-filters">' +
        '<select id="drawer-option" aria-label="Filter by option"><option value="">All options</option>' +
          optionIds.map(function (id) { return '<option value="' + esc(id) + '">' + esc(optionName(id)) + '</option>'; }).join('') +
        '</select>' +
        '<select id="drawer-criterion" aria-label="Filter by criterion"><option value="">All criteria</option>' +
          criteria.map(function (id) { return '<option value="' + esc(id) + '">' + esc(id) + '</option>'; }).join('') +
        '</select>' +
      '</div>' +
      '<div id="drawer-list">' + renderList('', '') + '</div>' +
    '</aside>';
  root.querySelector('[data-close-drawer]').addEventListener('click', function () { root.innerHTML = ''; });
  const optionSel = root.querySelector('#drawer-option');
  const criterionSel = root.querySelector('#drawer-criterion');
  function refilter() {
    root.querySelector('#drawer-list').innerHTML = renderList(optionSel.value, criterionSel.value);
  }
  optionSel.addEventListener('change', refilter);
  criterionSel.addEventListener('change', refilter);
};
