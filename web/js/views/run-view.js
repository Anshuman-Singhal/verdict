'use strict';
// Live run view (PLAN 7.1, 6.4): AgentTrack plus the briefing log, fed by
// polling. A reused completed run replays its recorded events locally at the
// same cadence, with a Skip to Verdict button.
window.VViews = window.VViews || {};
VViews.run = async function (el, runId) {
  const esc = VUtil.esc;
  el.innerHTML =
    '<div class="content-column">' +
      '<h1 class="page-headline" style="font-size:28px">Research in progress</h1>' +
      '<p class="standfirst">The briefing log below is the work itself: plan, evidence, objections, scores, verdict. Entries arrive whole, in order.</p>' +
    '</div>' +
    '<div id="track-zone"></div>' +
    '<div id="feed-zone"><p class="loading-line">Loading run.</p></div>' +
    '<div class="run-actions" id="run-actions"></div>';
  const trackZone = document.getElementById('track-zone');
  const feedZone = document.getElementById('feed-zone');
  const actionsZone = document.getElementById('run-actions');
  let stopped = false;
  window.__stopRunView = function () { stopped = true; };

  function render(events, record, running, statusText) {
    trackZone.innerHTML = '<div style="max-width:720px;margin:0 auto">' + VC.agentTrack(events, record.status) + '</div>';
    feedZone.innerHTML = VC.activityFeed(events, record.startedAt, { running, statusText });
  }

  let record;
  try {
    record = await VApi.getRun(runId);
  } catch (err) {
    feedZone.innerHTML = '<div class="error-panel"><strong>Run not found.</strong><p>' + esc(err.message) + '</p>' +
      '<p><a href="#/new">Back to the intake view</a></p></div>';
    return;
  }
  if (record.status === 'failed') {
    feedZone.innerHTML = '<div class="error-panel"><strong>This run failed.</strong><p>' + esc(record.error || 'Unknown error') + '</p>' +
      '<p><a href="#/new">Back to the intake view</a></p></div>';
    return;
  }

  let replay = false;
  try { replay = localStorage.getItem('verdict-replay-' + runId) === '1'; } catch { replay = false; }

  if (record.status === 'complete' && replay) {
    // Replay the recorded events at a watchable cadence.
    try { localStorage.removeItem('verdict-replay-' + runId); } catch { /* ignore */ }
    actionsZone.innerHTML = '<button type="button" class="btn-primary" id="skip-btn">Skip to Verdict</button>';
    const allEvents = record.events || [];
    let shown = 0;
    document.getElementById('skip-btn').addEventListener('click', function () {
      stopped = true;
      window.location.hash = '#/report/' + runId;
    });
    render([], record, true, 'Replaying the recorded research log.');
    const timer = setInterval(function () {
      if (stopped) { clearInterval(timer); return; }
      shown = Math.min(allEvents.length, shown + 1);
      render(allEvents.slice(0, shown), record, shown < allEvents.length, 'Replaying the recorded research log.');
      if (shown >= allEvents.length) {
        clearInterval(timer);
        setTimeout(function () { if (!stopped) window.location.hash = '#/report/' + runId; }, 500);
      }
    }, 90);
    return;
  }

  if (record.status === 'complete') {
    window.location.hash = '#/report/' + runId;
    return;
  }

  // Live polling path.
  let lastSeq = 0;
  const events = [];
  render(events, record, true, 'Research in progress.');
  async function poll() {
    if (stopped) return;
    try {
      const data = await VApi.getEvents(runId, lastSeq);
      for (const e of data.events) { events.push(e); lastSeq = e.seq; }
      const lastEvent = events[events.length - 1];
      render(events, { ...record, status: data.status }, data.status === 'running' || data.status === 'queued',
        lastEvent ? VC.agentDisplayName(lastEvent.agent) + ' is working.' : 'Research in progress.');
      if (data.status === 'complete') {
        setTimeout(function () { if (!stopped) window.location.hash = '#/report/' + runId; }, 600);
        return;
      }
      if (data.status === 'failed') {
        const fresh = await VApi.getRun(runId);
        feedZone.innerHTML = '<div class="error-panel"><strong>This run failed.</strong><p>' + esc(fresh.error || 'Unknown error') + '</p>' +
          '<p><a href="#/new">Back to the intake view</a></p></div>';
        return;
      }
    } catch (err) {
      // A transient polling error should not kill the view; try again.
    }
    setTimeout(poll, 500);
  }
  void poll();
};
