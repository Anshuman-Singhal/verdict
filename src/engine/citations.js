'use strict';
// Citation building per PLAN Section 4.3.
// buildCitationList walks claims in display order, collects evidence IDs in
// first appearance order, assigns markers 1, 2, 3, and merges repeat citations
// of one evidence item into a single footnote listing all citing claims.
// A claim citing an evidence ID missing from the store throws. Citations are
// never silently skipped, because a dangling citation is a trust defect.

let markerCounter = 1;
function nextMarker() {
  const m = markerCounter;
  markerCounter += 1;
  return m;
}
function resetMarkers() {
  markerCounter = 1;
}

// claims: array of Claim objects in display order.
// evidenceById: Map or plain object mapping evidenceId to EvidenceItem.
function buildCitationList(claims, evidenceById) {
  const lookup = (id) => {
    if (!evidenceById) return undefined;
    if (typeof evidenceById.get === 'function') return evidenceById.get(id);
    return evidenceById[id];
  };
  resetMarkers();
  const byEvidence = new Map();
  const ordered = [];
  for (const claim of claims || []) {
    for (const evidenceId of claim.evidenceIds || []) {
      const item = lookup(evidenceId);
      if (!item) {
        const err = new Error('Citation references missing evidence: ' + evidenceId);
        err.name = 'CitationError';
        throw err;
      }
      if (!byEvidence.has(evidenceId)) {
        const entry = {
          marker: nextMarker(),
          evidenceId,
          claimIds: [],
          sourceTitle: item.source.title,
          publisher: item.source.publisher,
          url: item.source.url
        };
        byEvidence.set(evidenceId, entry);
        ordered.push(entry);
      }
      const entry = byEvidence.get(evidenceId);
      if (!entry.claimIds.includes(claim.id)) entry.claimIds.push(claim.id);
    }
  }
  ordered.sort((a, b) => a.marker - b.marker);
  return ordered;
}

module.exports = { buildCitationList, nextMarker, resetMarkers };
