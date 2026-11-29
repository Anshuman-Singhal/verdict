'use strict';
// AgentTrack (PLAN 7.2): the five pipeline stages with typographic agent
// markers per DESIGN 5.3. Agents are distinguished by marker fill and type,
// never by hue, except the Critic in burnt sienna.
window.VC = window.VC || {};

VC.agentMarker = function (agent) {
  const kind = agent === 'gatherer' ? 'marker-gatherer'
    : agent === 'critic' ? 'marker-critic'
    : agent === 'synthesizer' ? 'marker-synthesizer'
    : agent === 'scoring' ? 'marker-scoring'
    : 'marker-planner';
  return '<span class="agent-marker ' + kind + '" aria-hidden="true"><span class="inner"></span></span>';
};

VC.agentDisplayName = function (agent) {
  const names = {
    planner: 'Planner', gatherer: 'Gatherer', critic: 'Critic',
    scoring: 'Scoring', synthesizer: 'Synthesizer', system: 'System'
  };
  return names[agent] || agent;
};

VC.agentTrack = function (events, runStatus) {
  const esc = VUtil.esc;
  const stages = [
    { key: 'planner', label: 'Planner' },
    { key: 'gatherer', label: 'Gatherer' },
    { key: 'critic', label: 'Critic' },
    { key: 'scoring', label: 'Scoring' },
    { key: 'synthesizer', label: 'Synthesizer' }
  ];
  const html = stages.map(function (stage) {
    const mine = events.filter(function (e) { return e.agent === stage.key; });
    const flagged = mine.filter(function (e) { return e.type === 'flag'; }).length;
    let status = 'waiting';
    if (mine.some(function (e) { return e.type === 'complete'; })) status = 'done';
    else if (stage.key === 'scoring' && events.some(function (e) { return e.agent === 'synthesizer'; })) status = 'done';
    else if (mine.length > 0) status = runStatus === 'complete' ? 'done' : 'working';
    const last = mine[mine.length - 1];
    const summary = last ? last.message : 'Waiting to start.';
    const nameClass = stage.key === 'critic' ? ' agent-name-critic' : stage.key === 'synthesizer' ? ' agent-name-synthesizer' : '';
    return '' +
      '<div class="agent-stage">' +
        '<div class="agent-name">' + VC.agentMarker(stage.key) +
          '<span class="label-small' + nameClass + '">' + esc(stage.label.toUpperCase()) + '</span>' +
        '</div>' +
        '<div class="stage-summary">' + esc(summary.length > 110 ? summary.slice(0, 107) + '...' : summary) + '</div>' +
        '<div style="margin-top:8px"><span class="status-chip ' + status + '">' + esc(status) +
          (flagged ? ', ' + flagged + ' flagged' : '') + '</span></div>' +
      '</div>';
  }).join('');
  return '<div class="agent-track" aria-label="Agent pipeline">' + html + '</div>';
};
