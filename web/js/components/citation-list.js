'use strict';
// CitationList and markers (PLAN 7.2, DESIGN 5.5 and 10.3).
// A marker is a bare superscript numeral in printer red, no brackets. A claim
// may carry a marker group such as 2, 5 in one superscript. Clicking a marker
// opens the citation popover with the source, its quote, and its date.
window.VC = window.VC || {};

// Map claimId to the sorted marker numbers that cite its evidence.
VC.markersByClaim = function (verdict) {
  const map = {};
  for (const citation of verdict.citations || []) {
    for (const claimId of citation.claimIds || []) {
      if (!map[claimId]) map[claimId] = [];
      if (!map[claimId].includes(citation.marker)) map[claimId].push(citation.marker);
    }
  }
  for (const key of Object.keys(map)) map[key].sort((a, b) => a - b);
  return map;
};

VC.markersFor = function (verdict, claimIds) {
  const byClaim = VC.markersByClaim(verdict);
  const markers = [];
  for (const id of claimIds || []) {
    for (const m of byClaim[id] || []) if (!markers.includes(m)) markers.push(m);
  }
  markers.sort((a, b) => a - b);
  return markers;
};

VC.markerHtml = function (verdict, claimIds) {
  const markers = VC.markersFor(verdict, claimIds);
  if (markers.length === 0) return '';
  return '<sup class="cite" tabindex="0" role="button" aria-label="Source ' + markers.join(', ') +
    '" data-marker="' + markers[0] + '">' + markers.join(', ') + '</sup>';
};

VC.citationList = function (verdict, extras) {
  const esc = VUtil.esc;
  const evidenceById = extras && extras.evidenceById ? extras.evidenceById : null;
  const items = (verdict.citations || []).map(function (c) {
    const domain = VUtil.domainOf(c.url);
    const item = evidenceById ? evidenceById[c.evidenceId] : null;
    const date = item ? VUtil.formatDate(item.source.retrievedAt) : '';
    return '<li>' +
      '<span class="src-num">' + c.marker + '.</span> ' +
      '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.sourceTitle) + '</a>, ' +
      '<span class="mono-2">' + esc(domain) + '</span>' +
      (date ? ', <span class="src-date">' + esc(date) + '</span>' : '') +
      '<br><span class="caption" style="color:var(--ink-secondary)">' + esc(c.publisher) + '</span>' +
      '</li>';
  }).join('');
  return '<ol class="sources-list">' + items + '</ol>';
};

// Citation popover (DESIGN 5.5). One at a time; Escape or an outside click
// closes it. The handler is installed once by the verdict card module.
VC.showCitation = function (marker, verdict, extras, anchor) {
  const root = document.getElementById('popover-root');
  if (!root) return;
  const citation = (verdict.citations || []).find(function (c) { return c.marker === marker; });
  if (!citation) return;
  const esc = VUtil.esc;
  const item = extras && extras.evidenceById ? extras.evidenceById[citation.evidenceId] : null;
  const domain = VUtil.domainOf(citation.url);
  const date = item ? VUtil.formatDate(item.source.retrievedAt) : '';
  root.innerHTML =
    '<div class="citation-popover" role="dialog" aria-label="Source ' + marker + '">' +
      '<div class="pop-head"><span class="label-small">Source ' + marker + '</span>' +
      '<button type="button" class="pop-close" data-close-popover="1" aria-label="Close">x</button></div>' +
      '<div class="pop-body">' +
        '<p class="pop-title">' + esc(citation.sourceTitle) + '</p>' +
        (item ? '<p class="pop-quote">&ldquo;' + esc(item.quote) + '&rdquo;</p>' : '') +
        '<p class="pop-line">' + esc(citation.publisher) + ', <span class="mono-2">' + esc(domain) + '</span>' +
        (date ? ', Accessed ' + esc(date) : '') + '</p>' +
        '<a href="' + esc(citation.url) + '" target="_blank" rel="noopener" style="font-size:13px;font-weight:500">Open source &#8599;</a>' +
      '</div>' +
    '</div>';
  const pop = root.firstElementChild;
  const rect = anchor.getBoundingClientRect();
  const top = window.scrollY + rect.bottom + 8;
  let left = window.scrollX + rect.left;
  const maxLeft = window.scrollX + document.documentElement.clientWidth - 336;
  if (left > maxLeft) left = Math.max(window.scrollX + 16, maxLeft);
  pop.style.top = top + 'px';
  pop.style.left = left + 'px';
  const closeBtn = pop.querySelector('[data-close-popover]');
  if (closeBtn) closeBtn.addEventListener('click', function () { root.innerHTML = ''; });
};

VC.installCitationHandlers = function (verdict, extras) {
  if (window.__verdictCitationHandlers) return;
  window.__verdictCitationHandlers = true;
  document.addEventListener('click', function (event) {
    const sup = event.target.closest ? event.target.closest('sup.cite') : null;
    const root = document.getElementById('popover-root');
    if (sup && window.__currentCardVerdict) {
      VC.showCitation(Number(sup.getAttribute('data-marker')), window.__currentCardVerdict, window.__currentCardExtras || null, sup);
      return;
    }
    if (root && root.firstElementChild && !event.target.closest('.citation-popover')) {
      root.innerHTML = '';
    }
  });
  document.addEventListener('keydown', function (event) {
    const root = document.getElementById('popover-root');
    if (event.key === 'Escape' && root) root.innerHTML = '';
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches && event.target.matches('sup.cite') && window.__currentCardVerdict) {
      event.preventDefault();
      VC.showCitation(Number(event.target.getAttribute('data-marker')), window.__currentCardVerdict, window.__currentCardExtras || null, event.target);
    }
  });
};
