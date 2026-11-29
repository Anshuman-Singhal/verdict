'use strict';
// Share page logic (PLAN 7.5): parse the verdict ID from the path, load the
// verdict, and render the same VerdictCard component the report view uses.
// When the originating run is available on this machine, its claims and
// evidence enrich the claim text and citation popovers; the card itself is a
// pure function of the verdict JSON plus that optional enrichment.
(async function () {
  const main = document.getElementById('share-main');
  const folio = document.getElementById('share-folio');
  const parts = window.location.pathname.split('/').filter(Boolean);
  const verdictId = parts[parts.length - 1];
  let verdict;
  try {
    verdict = await VApi.getVerdict(verdictId);
  } catch (err) {
    main.innerHTML = '<div class="error-panel"><strong>Report not found.</strong>' +
      '<p>This permalink does not resolve on this machine. Fixture verdicts resolve after the fixture has been run once here, because run files are local.</p>' +
      '<p><a href="/">Go to Verdict</a></p></div>';
    return;
  }
  if (folio) {
    folio.textContent = VUtil.reportNumber(verdict.id) + ', Prepared ' + VUtil.formatDate(verdict.generatedAt);
  }
  let extras = {};
  try {
    const record = await VApi.getRun(verdict.runId);
    if (record && record.status === 'complete') {
      extras = {
        decision: record.decision,
        claims: record.claims || [],
        claimsById: Object.fromEntries((record.claims || []).map(function (c) { return [c.id, c]; })),
        evidenceById: Object.fromEntries((record.evidence || []).map(function (e) { return [e.id, e]; }))
      };
    }
  } catch { extras = {}; }
  main.innerHTML =
    '<div class="card-wrap" style="margin-top:16px"><div id="card-zone"></div></div>' +
    '<div style="max-width:800px;margin:0 auto"><div id="share-zone"></div></div>';
  document.getElementById('card-zone').innerHTML = VC.verdictCard(verdict, extras);
  document.getElementById('share-zone').innerHTML = VC.shareBar(verdict);
  VC.initShareActions(verdict, main, null);
  const evidenceBtn = main.querySelector('[data-action-evidence]');
  if (evidenceBtn) evidenceBtn.setAttribute('hidden', '');
})();
