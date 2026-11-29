'use strict';
// ActivityFeed (PLAN 7.2, DESIGN 4.4 and 5.4): the briefing log. A ruled,
// timestamped ledger read top to bottom. No bubbles, no avatars, no typing
// effects. Critic flags carry the burnt sienna left rule and the word
// Objection in semibold.
window.VC = window.VC || {};
VC.activityFeed = function (events, startedAt, options) {
  const esc = VUtil.esc;
  const opts = options || {};
  const last = events[events.length - 1];
  const elapsed = last ? VUtil.elapsedLabel(startedAt, last.at) : '00:00';
  const rows = events.map(function (e) {
    const isCriticFlag = e.agent === 'critic' && e.type === 'flag';
    const nameClass = e.agent === 'critic' ? ' agent-name-critic' : e.agent === 'synthesizer' ? ' agent-name-synthesizer' : '';
    const prefix = isCriticFlag ? '<span class="objection">Objection:</span> ' : '';
    const check = e.type === 'complete'
      ? ' <span aria-hidden="true" style="color:var(--success);font-weight:600">&#10003;</span>'
      : '';
    return '' +
      '<div class="log-row' + (isCriticFlag ? ' critic-flag' : '') + '">' +
        '<div class="log-time">' + esc(VUtil.elapsedLabel(startedAt, e.at)) + '</div>' +
        '<div class="log-agent">' + VC.agentMarker(e.agent) +
          '<span class="label-small' + nameClass + '">' + esc(VC.agentDisplayName(e.agent).toUpperCase()) + '</span></div>' +
        '<div class="log-text">' + prefix + esc(e.message) + check + '</div>' +
      '</div>';
  }).join('');
  const statusRow = opts.running
    ? '<div class="log-status"><div></div><div></div><div><span class="pulse-square" aria-hidden="true"></span>' +
      esc(opts.statusText || 'Research in progress.') + '</div></div>'
    : '';
  return '' +
    '<div class="briefing-log" aria-label="Research log">' +
      '<div class="log-header"><span class="label">Research Log</span>' +
      '<span class="mono-2">' + esc(elapsed) + ', ' + events.length + ' entries</span></div>' +
      rows + statusRow +
    '</div>';
};

VC.logSummaryBand = function (record) {
  const events = record.events || [];
  const verdict = record.verdict;
  const sources = verdict ? verdict.citations.length : 0;
  const dissents = record.claims
    ? record.claims.filter(function (c) { return c.critic && (c.critic.verdict === 'contradicted' || c.critic.verdict === 'unsupported'); }).length
    : 0;
  return '' +
    '<div class="log-summary-band">' +
      '<span>Research complete. ' + events.length + ' entries, ' + sources + ' sources, ' + dissents + ' dissents recorded.</span>' +
      '<button type="button" data-toggle-log="1">View full log</button>' +
    '</div>' +
    '<div data-full-log="1" hidden></div>';
};
