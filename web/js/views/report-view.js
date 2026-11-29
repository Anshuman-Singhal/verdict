'use strict';
// Report view (PLAN 7.1): the collapsed log summary band, the share bar, and
// the VerdictCard, with the evidence drawer one click away.
window.VViews = window.VViews || {};
VViews.report = async function (el, runId) {
  const esc = VUtil.esc;
  el.innerHTML = '<p class="loading-line">Loading report.</p>';
  let record;
  try {
    record = await VApi.getRun(runId);
  } catch (err) {
    el.innerHTML = '<div class="error-panel"><strong>Report not found.</strong><p>' + esc(err.message) + '</p>' +
      '<p><a href="#/new">Back to the intake view</a></p></div>';
    return;
  }
  if (record.status !== 'complete' || !record.verdict) {
    window.location.hash = '#/run/' + runId;
    return;
  }
  try { localStorage.setItem('verdict-last-run', runId); } catch { /* storage unavailable */ }
  const verdict = record.verdict;
  const extras = {
    decision: record.decision,
    claims: record.claims || [],
    claimsById: Object.fromEntries((record.claims || []).map(function (c) { return [c.id, c]; })),
    evidenceById: Object.fromEntries((record.evidence || []).map(function (e) { return [e.id, e]; }))
  };
  VStore.setState({ currentRun: { runId, status: 'complete', events: record.events || [], lastSeq: 0, verdict, record } });
  el.innerHTML =
    '<div style="max-width:720px;margin:24px auto 0">' +
      '<p class="caption" style="color:var(--ink-secondary)">Confidence ' + verdict.confidence +
      ' (' + VUtil.bandWord(verdict.confidenceBand) + '), fixture-based. ' +
      '<a href="#/benchmark">See the fixture benchmark</a> for how the confidence rubric is calibrated.</p>' +
    '</div>' +
    VC.logSummaryBand(record) +
    '<div class="card-wrap" style="margin-top:0"><div id="card-zone"></div></div>' +
    '<div style="max-width:800px;margin:0 auto"><div id="share-zone"></div></div>';
  document.getElementById('card-zone').innerHTML = VC.verdictCard(verdict, extras);
  document.getElementById('share-zone').innerHTML = VC.shareBar(verdict);
  const reportScope = el;
  VC.initShareActions(verdict, reportScope, function () { VC.openEvidenceDrawer(record); });
  const toggle = el.querySelector('[data-toggle-log]');
  if (toggle) {
    toggle.addEventListener('click', function () {
      const zone = el.querySelector('[data-full-log]');
      if (zone.hasAttribute('hidden')) {
        zone.removeAttribute('hidden');
        zone.innerHTML = VC.activityFeed(record.events || [], record.startedAt, {});
        toggle.textContent = 'Hide full log';
      } else {
        zone.setAttribute('hidden', '');
        toggle.textContent = 'View full log';
      }
    });
  }
};
