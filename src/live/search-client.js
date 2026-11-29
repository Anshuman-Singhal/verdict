'use strict';
// Live mode search client (PLAN 5.3). Optional, env configured only, never
// used by the fixture demo. Returns normalized result records and asks the
// model to extract EvidenceItems and draft claims in schema shape.

function searchConfig() {
  return {
    apiKey: process.env.VERDICT_SEARCH_API_KEY || null,
    baseUrl: process.env.VERDICT_SEARCH_BASE_URL || null
  };
}

function requireSearchConfig() {
  const cfg = searchConfig();
  const missing = [];
  if (!cfg.apiKey) missing.push('VERDICT_SEARCH_API_KEY');
  if (!cfg.baseUrl) missing.push('VERDICT_SEARCH_BASE_URL');
  if (missing.length > 0) {
    throw new Error('Live search is not configured. Missing environment variables: ' + missing.join(', '));
  }
  return cfg;
}

async function search(taskText) {
  const cfg = requireSearchConfig();
  const url = cfg.baseUrl.replace(/\/$/, '') + '/search?q=' + encodeURIComponent(taskText);
  const response = await fetch(url, { headers: { Authorization: 'Bearer ' + cfg.apiKey } });
  if (!response.ok) throw new Error('Search request failed with status ' + response.status);
  const data = await response.json();
  const results = data.results || data.items || [];
  return results.map((r) => ({
    title: r.title || '',
    url: r.url || r.link || '',
    snippet: r.snippet || r.description || ''
  }));
}

async function gatherWithSearch(decision, tasks) {
  const { callModelJson } = require('./llm-client');
  const allResults = [];
  for (const task of tasks) {
    const results = await search(task.task);
    for (const r of results) allResults.push({ taskId: task.id, ...r });
  }
  const extracted = await callModelJson(
    'Extract EvidenceItems and draft Claims in the Verdict schema from these search results. Every claim must cite at least one evidence id. Return { "evidence": [], "claims": [] }.',
    { decision, tasks, results: allResults }
  );
  return {
    evidence: extracted.evidence || [],
    claims: (extracted.claims || []).map((c) => ({ ...c, critic: null }))
  };
}

module.exports = { searchConfig, requireSearchConfig, search, gatherWithSearch };
