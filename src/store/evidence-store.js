'use strict';
// In-memory evidence and claim lookup, loaded per run from a bundle.
// Evidence is never mutated after the critic step (PLAN 2.1).

class EvidenceStore {
  constructor() {
    this.evidenceById = new Map();
    this.claimsById = new Map();
    this.evidence = [];
    this.claims = [];
  }

  loadBundle(bundle) {
    this.evidence = bundle.evidence || [];
    this.claims = bundle.claims || [];
    this.evidenceById = new Map(this.evidence.map((e) => [e.id, e]));
    this.claimsById = new Map(this.claims.map((c) => [c.id, c]));
    return this;
  }

  getEvidence(id) { return this.evidenceById.get(id); }
  getClaim(id) { return this.claimsById.get(id); }
  hasEvidence(id) { return this.evidenceById.has(id); }
}

function createEvidenceStore(bundle) {
  const store = new EvidenceStore();
  if (bundle) store.loadBundle(bundle);
  return store;
}

module.exports = { EvidenceStore, createEvidenceStore };
