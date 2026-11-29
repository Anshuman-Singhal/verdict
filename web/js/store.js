'use strict';
// Client state per PLAN 7.3: a single state object with getState, setState,
// and subscribe. No localStorage except the last viewed run ID, so a refresh
// on the report view can reload its verdict from the API.
window.VStore = (function () {
  const state = {
    view: 'intake',
    mode: 'mock',
    fixtures: [],
    currentRun: { runId: null, status: null, events: [], lastSeq: 0, verdict: null, record: null },
    benchmark: null
  };
  const listeners = [];
  return {
    getState: function () { return state; },
    setState: function (patch) {
      Object.assign(state, patch);
      for (const fn of listeners) fn(state);
    },
    subscribe: function (fn) { listeners.push(fn); }
  };
})();

// Small shared utilities for the browser components.
window.VUtil = (function () {
  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  // Editorial date format per DESIGN 2.4: October 20, 2026. Never ISO in UI.
  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  }
  function domainOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
  }
  function elapsedLabel(startIso, atIso) {
    const start = new Date(startIso).getTime();
    const at = new Date(atIso).getTime();
    if (isNaN(start) || isNaN(at)) return '00:00';
    const secs = Math.max(0, Math.floor((at - start) / 1000));
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    return mm + ':' + ss;
  }
  function bandWord(band) {
    return band === 'high' ? 'High' : band === 'medium' ? 'Medium' : 'Low';
  }
  function reportNumber(verdictId) {
    // Stable, printable reference derived from the verdict id text.
    let hash = 0;
    const text = String(verdictId || '');
    for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 9000;
    return 'No. ' + String(1000 + hash);
  }
  return { esc, formatDate, domainOf, elapsedLabel, bandWord, reportNumber };
})();
