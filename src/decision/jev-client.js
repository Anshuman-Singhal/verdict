'use strict';
// Live adapter for TypeSafe Jev, a System One decision model, routed through
// OpenRouter's Decisions API. Jev is non-generative: the caller sends
// structured state plus typed questions and gets calibrated probabilities
// back, with no free text. This mirrors the request and response shape used
// by the sibling fate project (src/jev.ts there), reimplemented here in plain
// CommonJS with the current model id.
//
// Request: POST https://openrouter.ai/api/alpha/decisions with
// { model, state, questions }, where questions is an object map of
// id -> { type: "noul", instructions }.
// Response: answers: { "<id>": { type: "noul", noul: P(yes), confidence } }.
// Only activates with an API key; the pipeline falls back to the rubric when
// decide() throws for any reason.

const JEV_ENDPOINT = 'https://openrouter.ai/api/alpha/decisions';
const JEV_MODEL = 'typesafe/jev-1.14';
const TIMEOUT_MS = 15000;

function hasOpenRouterKey() {
  const key = process.env.OPENROUTER_API_KEY;
  return typeof key === 'string' && key.trim().length > 0;
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

function createJevClient(options) {
  const opts = options || {};
  const apiKey = opts.apiKey !== undefined ? opts.apiKey : process.env.OPENROUTER_API_KEY;
  const fetchImpl = opts.fetchImpl || globalThis.fetch;

  async function decide(state, questions) {
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
      throw new Error('OPENROUTER_API_KEY is not set. Set it to use the Jev decision layer, or use the rubric.');
    }
    if (typeof fetchImpl !== 'function') {
      throw new Error('No fetch implementation is available for the Jev decision layer.');
    }
    const questionIds = Object.keys(questions || {});
    if (questionIds.length === 0) {
      throw new Error('Jev decide requires at least one question.');
    }
    const body = { model: JEV_MODEL, state, questions };
    const started = Date.now();
    let response;
    try {
      response = await fetchImpl(JEV_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body),
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(TIMEOUT_MS)
          : undefined
      });
    } catch (err) {
      throw new Error('Jev request failed before a response arrived: ' + (err && err.message ? err.message : String(err)));
    }
    if (!response || !response.ok) {
      const status = response ? response.status : 'unknown';
      const hint = status === 401 || status === 403
        ? ' (check that OPENROUTER_API_KEY is valid)'
        : status === 402
          ? ' (OpenRouter credits exhausted)'
          : status === 429
            ? ' (rate limited, try again shortly)'
            : '';
      throw new Error('Jev request failed: HTTP ' + status + hint + '.');
    }
    let data;
    try {
      data = await response.json();
    } catch (err) {
      throw new Error('Jev response was not valid JSON: ' + (err && err.message ? err.message : String(err)));
    }
    const rawAnswers = (data && data.answers) || {};
    const answers = {};
    for (const id of questionIds) {
      const answer = rawAnswers[id];
      const raw = answer && typeof answer.noul === 'number' ? answer.noul : undefined;
      if (raw === undefined || Number.isNaN(raw)) {
        throw new Error('Jev returned no valid noul probability for question "' + id + '".');
      }
      answers[id] = {
        type: 'noul',
        noul: clamp01(raw),
        confidence: answer && typeof answer.confidence === 'number' && !Number.isNaN(answer.confidence)
          ? clamp01(answer.confidence)
          : null
      };
    }
    return {
      answers,
      source: 'jev',
      model: JEV_MODEL,
      latencyMs: Date.now() - started
    };
  }

  return {
    name: 'jev',
    source: 'jev',
    model: JEV_MODEL,
    decide
  };
}

module.exports = {
  createJevClient,
  hasOpenRouterKey,
  JEV_ENDPOINT,
  JEV_MODEL,
  ENDPOINT: JEV_ENDPOINT,
  MODEL: JEV_MODEL,
  TIMEOUT_MS
};
