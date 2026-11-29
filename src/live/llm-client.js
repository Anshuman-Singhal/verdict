'use strict';
// Live mode model client (PLAN 5.3). Live mode is optional and only runs when
// the VERDICT_LLM_* environment variables are set. The fixture demo never
// calls this module. Requests use the global fetch available in Node 18+.
// No endpoint is hardcoded: the base URL comes from the environment only.

function liveConfig() {
  return {
    apiKey: process.env.VERDICT_LLM_API_KEY || null,
    model: process.env.VERDICT_LLM_MODEL || null,
    baseUrl: process.env.VERDICT_LLM_BASE_URL || null
  };
}

function requireConfig() {
  const cfg = liveConfig();
  const missing = [];
  if (!cfg.apiKey) missing.push('VERDICT_LLM_API_KEY');
  if (!cfg.model) missing.push('VERDICT_LLM_MODEL');
  if (!cfg.baseUrl) missing.push('VERDICT_LLM_BASE_URL');
  if (missing.length > 0) {
    throw new Error('Live mode is not configured. Missing environment variables: ' + missing.join(', '));
  }
  return cfg;
}

async function callModelJson(systemPrompt, userPayload) {
  const cfg = requireConfig();
  const response = await fetch(cfg.baseUrl.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + cfg.apiKey
    },
    body: JSON.stringify({
      model: cfg.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: JSON.stringify(userPayload) }
      ]
    })
  });
  if (!response.ok) throw new Error('Model request failed with status ' + response.status);
  const data = await response.json();
  const text = data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content
    : null;
  if (!text) throw new Error('Model response carried no content.');
  return JSON.parse(text);
}

// The planner in live mode asks the model for a Plan in the PLAN 3.2 shape,
// then validates it. Two consecutive validation failures end the run.
async function planWithModel(decision) {
  const { validatePlan } = require('../engine/validate');
  let lastErrors = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const plan = await callModelJson(
      'Return a Plan JSON object with decisionId, subQuestions, criteria (4 to 6, weights summing to 1.0), and gatherTasks.',
      decision
    );
    const v = validatePlan(plan);
    if (v.ok) return plan;
    lastErrors = v.errors;
  }
  throw new Error('Live planner produced an invalid plan twice: ' + lastErrors.join('; '));
}

async function proposeCriterionScores(ctx) {
  const scores = await callModelJson(
    'Score every option on every criterion from 0 to 10 using only the surviving claim IDs provided. Return { "criterionScores": [CriterionScore] }.',
    {
      criteria: ctx.plan.criteria,
      claims: ctx.claims.filter((c) => c.critic && ['supported', 'partially_supported'].includes(c.critic.verdict))
    }
  );
  return scores.criterionScores || [];
}

module.exports = { liveConfig, requireConfig, callModelJson, planWithModel, proposeCriterionScores };
