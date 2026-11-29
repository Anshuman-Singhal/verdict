'use strict';
// Intake view (PLAN 7.1): pitch line, fixture picker, custom decision form
// with the mock-mode notice, and the How It Works strip naming the agents.
window.VViews = window.VViews || {};
VViews.intake = async function (el) {
  const state = VStore.getState();
  el.innerHTML =
    '<div class="content-column">' +
      '<h1 class="page-headline">A research desk for the decisions you cannot afford to get wrong.</h1>' +
      '<p class="standfirst body-large">Verdict plans the question, gathers cited evidence for each option, sends a critic to try to break the claims, then issues a scored verdict: the call, a confidence score, the tradeoffs, and what would change the answer.</p>' +
    '</div>' +
    '<div class="content-column">' +
      '<div id="fixture-zone"><p class="loading-line">Loading fixture decisions.</p></div>' +
      '<div id="form-zone"></div>' +
      '<div class="how-strip" id="how-it-works">' +
        '<div class="how-item"><span class="label-small">Planner</span><p>Frames the decision: sub-questions, criteria, and weights you can dispute.</p></div>' +
        '<div class="how-item"><span class="label-small">Gatherer</span><p>Collects evidence for and against each option, every fact carrying a source.</p></div>' +
        '<div class="how-item"><span class="label-small">Critic</span><p>Checks each claim against its sources. Weak claims are downgraded, false ones excluded.</p></div>' +
        '<div class="how-item"><span class="label-small">Scoring</span><p>A deterministic rubric turns criterion scores into totals, a margin, and a confidence score.</p></div>' +
        '<div class="how-item"><span class="label-small">Synthesizer</span><p>Writes the verdict from surviving claims only: call, tradeoffs, risks, and what would change it.</p></div>' +
      '</div>' +
    '</div>';
  try {
    const data = await VApi.fixtures();
    VStore.setState({ fixtures: data.fixtures });
    document.getElementById('fixture-zone').innerHTML = VC.fixturePicker(data.fixtures);
  } catch (err) {
    document.getElementById('fixture-zone').innerHTML =
      '<div class="warning-callout">Fixture decisions could not load: ' + VUtil.esc(err.message) + '</div>';
  }
  document.getElementById('form-zone').innerHTML = VC.decisionForm(state.mode);
  el.querySelectorAll('[data-run-fixture]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      btn.disabled = true;
      btn.textContent = 'Researching...';
      try {
        const created = await VApi.createRun({ fixtureId: btn.getAttribute('data-run-fixture'), decision: null });
        if (created.reused) {
          try { localStorage.setItem('verdict-replay-' + created.runId, '1'); } catch { /* storage unavailable */ }
        }
        window.location.hash = '#/run/' + created.runId;
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Research This Decision';
        alert('Could not start the run: ' + err.message);
      }
    });
  });
  const form = document.getElementById('decision-form');
  if (form) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (state.mode !== 'live') return;
      const question = document.getElementById('decision-text').value.trim();
      const nameA = document.getElementById('decision-option-a').value.trim();
      const nameB = document.getElementById('decision-option-b').value.trim();
      if (!question || !nameA || !nameB) { alert('A decision, and two named options, are required.'); return; }
      const slug = function (s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'option'; };
      const budget = document.getElementById('decision-budget').value;
      const decision = {
        id: 'custom-' + Date.now(),
        title: question.slice(0, 80),
        question,
        context: '',
        options: [
          { id: slug(nameA), name: nameA, description: '', headlineFacts: [] },
          { id: slug(nameB) + '-b', name: nameB, description: '', headlineFacts: [] }
        ],
        criteriaHints: [],
        constraints: { budgetUsd: budget ? Number(budget) : null, deadline: null, location: null, hardRequirements: [] },
        createdAt: new Date().toISOString(),
        mode: 'live'
      };
      try {
        const created = await VApi.createRun({ fixtureId: null, decision });
        window.location.hash = '#/run/' + created.runId;
      } catch (err) {
        alert('Could not start the run: ' + ((err.body && err.body.details || []).join('; ') || err.message));
      }
    });
  }
};
