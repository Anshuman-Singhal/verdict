'use strict';
// Benchmark dashboard (PLAN 7.1, 9.2, 9.3). The heading says fixture
// benchmark, and every metric is labeled fixture-based: the expected calls
// are rubric-grounded expectations authored with each case, not real world
// outcomes, and this page says so in plain words.
window.VViews = window.VViews || {};
VViews.benchmark = async function (el) {
  const esc = VUtil.esc;
  el.innerHTML =
    '<div class="content-column">' +
      '<h1 class="page-headline">Fixture benchmark</h1>' +
      '<p class="standfirst body-large">Twenty pre-registered cases, each with an expected call written before the pipeline ran on it. The expected call is the call that follows from the case criteria, weights, constraints, and evidence under the published rubric. This measures whether the system implements its own reasoning faithfully and calibrates its confidence to its evidence. It does not measure real world predictive accuracy, and every number on this page is fixture-based.</p>' +
      '<button type="button" class="btn-primary" id="bench-run-btn">Run Benchmark</button>' +
      '<span class="caption" style="color:var(--ink-secondary);margin-left:12px" id="bench-status"></span>' +
    '</div>' +
    '<div id="bench-zone"><p class="loading-line">Loading benchmark results.</p></div>';

  const zone = document.getElementById('bench-zone');
  function render(results) {
    const metric = function (value, label) {
      return '<div class="metric-box"><div class="metric-value">' + value + '</div>' +
        '<div class="caption">' + esc(label) + '</div></div>';
    };
    zone.innerHTML =
      '<div class="metric-grid">' +
        metric(results.agreement.percent + ' percent', 'Verdict agreement (fixture-based), ' + results.caseCount + ' cases') +
        metric(results.brier.value.toFixed(3), 'Brier-style score (fixture-based), lower is better') +
        metric(results.ece.value.toFixed(3), 'Expected calibration error (fixture-based), lower is better') +
        metric(results.citationCoverage.value.toFixed(2), 'Citation coverage (fixture-based)') +
      '</div>' +
      '<div class="caption" style="color:var(--ink-secondary)">Run at ' + esc(VUtil.formatDate(results.runAt)) +
      '. Confidence band accuracy (fixture-based, diagnostic): ' + results.bandAccuracy.value +
      '. Critic exclusion rate (fixture-based, diagnostic): ' + results.exclusionRate.value + '.</div>' +
      '<div class="chart-wrap">' + VC.calibrationChart(results.bins) + '</div>' +
      '<div class="section-head"><span class="label">Calibration Bins (fixture-based)</span><hr class="rule"></div>' +
      VC.binsTable(results.bins) +
      '<div class="section-head" style="margin-top:32px"><span class="label">Per-Case Results (fixture-based)</span><hr class="rule"></div>' +
      VC.benchmarkTable(results);
    VStore.setState({ benchmark: results });
  }

  let current = null;
  try {
    current = await VApi.benchmarkLatest();
    render(current);
  } catch (err) {
    zone.innerHTML = '<div class="warning-callout">Benchmark not run yet. Use the Run Benchmark button above.</div>';
  }

  document.getElementById('bench-run-btn').addEventListener('click', async function () {
    const status = document.getElementById('bench-status');
    const before = current ? current.runAt : null;
    status.textContent = 'Running, this takes a few seconds.';
    try {
      await VApi.benchmarkRun();
    } catch (err) {
      status.textContent = err.status === 409 ? 'A benchmark run is already in progress.' : 'Could not start: ' + err.message;
      return;
    }
    const start = Date.now();
    const timer = setInterval(async function () {
      try {
        const fresh = await VApi.benchmarkLatest();
        if (fresh.runAt !== before) {
          clearInterval(timer);
          current = fresh;
          render(fresh);
          status.textContent = 'Done.';
        }
      } catch { /* keep polling */ }
      if (Date.now() - start > 60000) { clearInterval(timer); status.textContent = 'Still running; refresh shortly.'; }
    }, 1000);
  });
};
