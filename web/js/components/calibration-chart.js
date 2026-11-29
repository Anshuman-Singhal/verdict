'use strict';
// CalibrationChart (PLAN 7.2): hand-drawn inline SVG. Each non-empty bin is a
// square point at (mean confidence, empirical agreement) over the diagonal
// reference line. No chart library, no gradients.
window.VC = window.VC || {};
VC.calibrationChart = function (bins) {
  const W = 520, H = 300, L = 48, B = 36, T = 16, R = 16;
  const plotW = W - L - R, plotH = H - T - B;
  const x = function (v) { return L + v * plotW; };
  const y = function (v) { return T + (1 - v) * plotH; };
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(function (v) {
    return '<line x1="' + L + '" y1="' + y(v) + '" x2="' + (W - R) + '" y2="' + y(v) + '" stroke="#E2DED3" stroke-width="1"/>' +
      '<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11" fill="#57534B" font-family="Inter, sans-serif">' + v.toFixed(2) + '</text>' +
      '<text x="' + x(v) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#57534B" font-family="Inter, sans-serif">' + v.toFixed(2) + '</text>';
  }).join('');
  const points = (bins || []).filter(function (b) { return b.count > 0; }).map(function (b) {
    const cx = x(b.meanConfidence), cy = y(b.agreementRate);
    return '<rect x="' + (cx - 4) + '" y="' + (cy - 4) + '" width="8" height="8" fill="#9E2B1E">' +
      '<title>' + VUtil.esc(b.label) + ': mean confidence ' + b.meanConfidence + ', agreement ' + b.agreementRate + ', n=' + b.count + '</title></rect>' +
      '<text x="' + (cx + 8) + '" y="' + (cy + 4) + '" font-size="11" fill="#171512" font-family="Inter, sans-serif">' + VUtil.esc(b.label) + '</text>';
  }).join('');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:560px" role="img" aria-label="Calibration chart: mean confidence against empirical agreement per bin, with the diagonal reference line">' +
    gridLines +
    '<line x1="' + x(0) + '" y1="' + y(0) + '" x2="' + x(1) + '" y2="' + y(1) + '" stroke="#171512" stroke-width="1" stroke-dasharray="4 3"/>' +
    points +
    '<text x="' + (L + plotW / 2) + '" y="' + (H - 0) + '" text-anchor="middle" font-size="11" fill="#57534B" font-family="Inter, sans-serif"></text>' +
    '</svg>' +
    '<p class="caption" style="color:var(--ink-secondary)">Each square is one confidence bin (fixture-based). The dashed line is perfect calibration: points below it mean the stated confidence ran ahead of agreement on these fixture cases, points above it mean the reverse.</p>';
};
