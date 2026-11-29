'use strict';
// ShareBar (PLAN 7.2): copy permalink, print, and download the verdict JSON.
// All three operate on the already loaded verdict object. No extra endpoints.
window.VC = window.VC || {};
VC.shareBar = function (verdict) {
  return '' +
    '<div class="share-bar no-print">' +
      '<button type="button" class="btn-primary" data-action-copy="1">Copy Permalink</button>' +
      '<button type="button" class="btn-secondary" data-action-print="1">Print or Save PDF</button>' +
      '<button type="button" class="btn-secondary" data-action-download="1">Download Verdict JSON</button>' +
      '<button type="button" class="btn-secondary" data-action-evidence="1">Evidence and Claims</button>' +
    '</div>' +
    '<div data-banner-root="1"></div>';
};

VC.permalinkFor = function (verdict) {
  return window.location.origin + '/share/' + verdict.id;
};

VC.showBanner = function (rootEl, message) {
  if (!rootEl) return;
  rootEl.innerHTML = '<div class="confirmation-banner" role="status">' + VUtil.esc(message) + '</div>';
  setTimeout(function () { rootEl.innerHTML = ''; }, 4000);
};

VC.initShareActions = function (verdict, scopeEl, onEvidence) {
  const scope = scopeEl || document;
  const bannerRoot = scope.querySelector ? scope.querySelector('[data-banner-root]') : null;
  scope.querySelectorAll('[data-action-copy]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      const link = VC.permalinkFor(verdict);
      try {
        await navigator.clipboard.writeText(link);
        VC.showBanner(bannerRoot || btn.parentElement, 'Permalink copied: ' + link);
      } catch {
        VC.showBanner(bannerRoot || btn.parentElement, 'Copy this permalink: ' + link);
      }
    });
  });
  scope.querySelectorAll('[data-action-print]').forEach(function (btn) {
    btn.addEventListener('click', function () { window.print(); });
  });
  scope.querySelectorAll('[data-action-download]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const blob = new Blob([JSON.stringify(verdict, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = verdict.id + '.json';
      a.click();
      URL.revokeObjectURL(url);
    });
  });
  if (onEvidence) {
    scope.querySelectorAll('[data-action-evidence]').forEach(function (btn) {
      btn.addEventListener('click', onEvidence);
    });
  }
};
