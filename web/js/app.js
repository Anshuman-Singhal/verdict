'use strict';
// App shell routing (PLAN 7.1, 7.3): hash routes for intake, live run,
// report, and benchmark views.
(function () {
  const headerRoot = document.getElementById('app-header');
  const folio = document.getElementById('folio-line');
  const sections = {
    intake: document.getElementById('view-intake'),
    run: document.getElementById('view-run'),
    report: document.getElementById('view-report'),
    benchmark: document.getElementById('view-benchmark')
  };

  function show(name) {
    for (const key of Object.keys(sections)) {
      sections[key].hidden = key !== name;
    }
    if (window.__stopRunView && name !== 'run') window.__stopRunView();
  }

  function todayLine() {
    const now = new Date();
    return now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  async function route() {
    const hash = window.location.hash || '#/new';
    const parts = hash.replace(/^#\//, '').split('/');
    if (parts[0] === 'run' && parts[1]) {
      show('run');
      await VViews.run(sections.run, decodeURIComponent(parts[1]));
    } else if (parts[0] === 'report' && parts[1]) {
      show('report');
      await VViews.report(sections.report, decodeURIComponent(parts[1]));
    } else if (parts[0] === 'benchmark') {
      show('benchmark');
      await VViews.benchmark(sections.benchmark);
    } else {
      show('intake');
      await VViews.intake(sections.intake);
    }
    window.scrollTo(0, 0);
  }

  async function boot() {
    let mode = 'mock';
    try {
      const health = await VApi.health();
      mode = health.mode;
    } catch { mode = 'mock'; }
    VStore.setState({ mode });
    headerRoot.innerHTML = VC.header(mode);
    if (folio) folio.textContent = todayLine();
    window.addEventListener('hashchange', route);
    await route();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
