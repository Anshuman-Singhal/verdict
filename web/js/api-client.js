'use strict';
// Fetch wrappers for the PLAN 6 endpoints used by the browser.
window.VApi = (function () {
  async function request(path, options) {
    const res = await fetch(path, options || {});
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = null; }
    if (!res.ok) {
      const err = new Error((body && body.error) || ('Request failed with ' + res.status));
      err.status = res.status;
      err.body = body;
      throw err;
    }
    return body;
  }
  return {
    health: () => request('/api/health'),
    fixtures: () => request('/api/fixtures'),
    fixtureDecision: (id) => request('/api/fixtures/' + encodeURIComponent(id)),
    createRun: (payload) => request('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }),
    getRun: (runId) => request('/api/runs/' + encodeURIComponent(runId)),
    getEvents: (runId, since) => request('/api/runs/' + encodeURIComponent(runId) + '/events?since=' + (since || 0)),
    getRunVerdict: (runId) => request('/api/runs/' + encodeURIComponent(runId) + '/verdict'),
    getVerdict: (verdictId) => request('/api/verdicts/' + encodeURIComponent(verdictId)),
    benchmarkLatest: () => request('/api/benchmark/latest'),
    benchmarkRun: () => request('/api/benchmark/run', { method: 'POST' })
  };
})();
