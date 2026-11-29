'use strict';
// VerdictCard (PLAN 7.2): the single report card implementation, used
// identically by the Report view and the Share page. It renders from the
// Verdict JSON; when the host also has the run record it enriches claim text
// and citation popovers from the evidence bundle (extras).
// Section order follows DESIGN 5.6 with the PLAN 7.4 elements (score table,
// key claims, risks, critic strip) placed inside the same card.
window.VC = window.VC || {};

function sectionHead(label) {
  return '<div class="section-head"><span class="label">' + label + '</span><hr class="rule"></div>';
}
function barClass(score100) {
  return score100 >= 70 ? 'fill-high' : score100 >= 40 ? 'fill-medium' : 'fill-low';
}
function fillColorClass(score100) { return barClass(score100); }

VC.verdictCard = function (verdict, extras) {
  const esc = VUtil.esc;
  const ex = extras || {};
  const claimsById = ex.claimsById || null;
  window.__currentCardVerdict = verdict;
  window.__currentCardExtras = ex;
  VC.installCitationHandlers(verdict, ex);

  const decision = ex.decision || null;
  const winner = verdict.weightedTotals[0];
  const runner = verdict.weightedTotals[1];
  const stampCategory = verdict.call.isTie || verdict.confidenceBand === 'low'
    ? 'Proceed With Conditions' : 'Proceed';
  const callSentence = verdict.call.label.endsWith('.') ? verdict.call.label : verdict.call.label + '.';

  // Confidence section: winner criteria bars (DESIGN 5.6a), scores out of 100.
  const winnerBars = verdict.criterionScores.map(function (cs) {
    const entry = cs.scores.find(function (s) { return s.optionId === verdict.call.optionId; });
    const score100 = Math.round(entry.score * 10);
    return '<div class="criterion-row">' +
      '<div class="criterion-line"><span class="criterion-name">' + esc(cs.criterionName) + '</span>' +
      '<span class="criterion-score">' + score100 + '</span></div>' +
      '<div class="bar-track"><div class="bar-fill ' + fillColorClass(score100) + '" style="width:' + score100 + '%"></div></div>' +
      '</div>';
  }).join('');
  const meterFill = verdict.confidenceBand === 'high' ? 'var(--confidence-high)'
    : verdict.confidenceBand === 'medium' ? 'var(--confidence-mid)' : 'var(--confidence-low)';
  const excluded = verdict.criticSummary.unsupported + verdict.criticSummary.contradicted;
  const confidenceNote = verdict.criticSummary.supported + verdict.criticSummary.partiallySupported +
    ' of ' + verdict.criticSummary.claimsChecked + ' claims survived the critic' +
    (excluded ? ', ' + excluded + ' excluded' : '') + '.';

  // Summary lede: built from the two strongest key claims when claim text is
  // available, otherwise from the winning option's top criterion rationale.
  let lede = '';
  if (claimsById) {
    const texts = verdict.keyClaims.slice(0, 2).map(function (id) {
      const claim = claimsById[id];
      return claim ? claim.text + VC.markerHtml(verdict, [id]) : '';
    }).filter(Boolean);
    lede = '<p>' + texts.join(' ') + '</p>';
  }
  const topCriterion = verdict.criterionScores.reduce(function (a, b) { return b.weight > a.weight ? b : a; });
  const topWinner = topCriterion.scores.find(function (s) { return s.optionId === verdict.call.optionId; });
  lede += '<p>The weighted totals are ' + winner.total.toFixed(2) + ' for ' + esc(winner.optionName) +
    ' and ' + runner.total.toFixed(2) + ' for ' + esc(runner.optionName) + ', a margin of ' +
    verdict.margin.toFixed(2) + '. On the highest weight criterion, ' + esc(topCriterion.criterionName.toLowerCase()) +
    ': ' + esc(topWinner.rationale) + VC.markerHtml(verdict, topWinner.claimIds) + '</p>';

  // Why this call: key claims in impact order.
  const keyClaimLines = verdict.keyClaims.map(function (id) {
    const claim = claimsById ? claimsById[id] : null;
    if (claim) {
      return '<p class="claim-line">' + esc(claim.text) + VC.markerHtml(verdict, [id]) + '</p>';
    }
    return '<p class="claim-line">Claim ' + esc(id) + ', cited in the sources below.' +
      VC.markerHtml(verdict, [id]) + '</p>';
  }).join('');

  // Dissent: only when the critic recorded a contradicted claim (DESIGN 5.6.7).
  let dissent = '';
  if (verdict.criticSummary.contradicted > 0) {
    let dissentText = 'The critic recorded ' + verdict.criticSummary.contradicted +
      ' contradicted claim or claims, excluded from this verdict.';
    if (claimsById && ex.claims) {
      const contradicted = ex.claims.find(function (c) { return c.critic && c.critic.verdict === 'contradicted'; });
      if (contradicted) {
        dissentText = 'Claim ' + contradicted.id + ' stated: ' + contradicted.text + ' ' + contradicted.critic.notes;
      }
    }
    dissent =
      '<div class="card-section">' + sectionHead('Recorded Dissent') +
      '<div class="dissent-block"><span class="label" style="color:var(--critic)">' +
      VC.agentMarker('critic') + ' Critic</span><p>' + esc(dissentText) + '</p></div></div>';
  }

  const critic = verdict.criticSummary;
  const criticStrip =
    '<div class="critic-strip" role="note">' +
    '<span><strong>Critic:</strong> ' + critic.claimsChecked + ' claims checked</span>' +
    '<span>' + critic.supported + ' supported</span>' +
    '<span>' + critic.partiallySupported + ' partially supported</span>' +
    '<span>' + critic.unsupported + ' unsupported</span>' +
    '<span>' + critic.contradicted + ' contradicted</span>' +
    '<span>Citation coverage ' + Math.round(critic.citationCoverage * 100) + ' percent</span>' +
    '</div>';

  const standfirst = decision ? decision.question : 'A structured verdict with cited evidence, a critic pass, and a deterministic confidence score.';
  const badge = verdict.isFixtureBased ? 'Fixture demo' : 'Live run';

  return '' +
    '<div class="card-double-rule"></div><div class="card-double-rule-2"></div>' +
    '<article class="verdict-card" aria-label="Verdict report">' +
      '<div class="card-masthead"><span class="label-small">Verdict Report</span>' +
      '<span class="mono-2">' + esc(VUtil.reportNumber(verdict.id)) + ', ' + esc(VUtil.formatDate(verdict.generatedAt)) + '</span></div>' +
      '<hr class="rule" style="margin-top:12px">' +
      '<h2 class="card-title">' + esc(verdict.decisionTitle) + '</h2>' +
      '<p class="card-standfirst body-large">' + esc(standfirst) + '</p>' +
      '<p><span class="tag tag-filled">' + esc(badge) + '</span></p>' +

      '<div class="card-section">' + sectionHead('The Call') +
        '<div class="call-layout"><p class="call-text">' + esc(callSentence) + '</p>' +
        '<span class="verdict-stamp">Verdict: ' + esc(stampCategory) + '</span></div>' +
      '</div>' +

      '<div class="card-section">' + sectionHead('Confidence') +
        '<div class="confidence-layout">' +
          '<div><div class="confidence-numeral" aria-label="Confidence ' + verdict.confidence + ', band ' + verdict.confidenceBand + '">' + verdict.confidence + '</div>' +
          '<div class="confidence-band band-' + verdict.confidenceBand + '">' + esc(verdict.confidenceBand.toUpperCase()) + '</div>' +
          '<p class="confidence-note">' + esc(confidenceNote) + '</p>' +
          '<div class="confidence-meter" aria-hidden="true"><div class="confidence-meter-fill" style="width:' + verdict.confidence + '%;background:' + meterFill + '"></div>' +
          '<span class="tick" style="left:55%"></span><span class="tick" style="left:75%"></span></div>' +
          '<p class="caption" style="color:var(--ink-secondary);margin-top:8px">Band changes at 55 and 75.</p></div>' +
          '<div class="criteria-bars">' + winnerBars + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card-section"><div class="lede">' + lede + '</div></div>' +

      '<div class="card-section">' + sectionHead('Why This Call') + keyClaimLines + '</div>' +

      '<div class="card-section">' + sectionHead('Scores by Criterion') + VC.scoreTable(verdict) + '</div>' +

      '<div class="card-section">' + sectionHead('Key Tradeoffs') + VC.tradeoffTable(verdict) + '</div>' +

      '<div class="card-section">' + sectionHead('Risks') + VC.riskList(verdict) + '</div>' +

      '<div class="card-section">' + sectionHead('What Would Change This') + VC.whatWouldChangeList(verdict) + '</div>' +

      dissent +

      '<div class="card-section">' + criticStrip + '</div>' +

      '<div class="card-section">' + sectionHead('Sources') + VC.citationList(verdict, ex) + '</div>' +

      '<p class="disclaimer">' + esc(verdict.disclaimer) + '</p>' +

      '<div class="card-footer">' +
        '<span class="caption">Prepared by Verdict. This report reflects sources available on the date shown.</span>' +
        '<span class="card-actions">' +
          '<button type="button" class="text-action" data-action-print="1">Print</button>' +
          '<button type="button" class="text-action" data-action-copy="1">Copy Link</button>' +
        '</span>' +
      '</div>' +
    '</article>';
};
