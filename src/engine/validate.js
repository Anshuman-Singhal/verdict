'use strict';
// Validators per PLAN Section 3. Each returns { ok, errors } and never throws
// on bad input, so the API can return the error list to the caller.

function result(errors) {
  return { ok: errors.length === 0, errors };
}

function validateDecision(x) {
  const errors = [];
  if (!x || typeof x !== 'object') return result(['decision must be an object']);
  if (!x.id) errors.push('decision.id is required');
  if (!x.title) errors.push('decision.title is required');
  if (!x.question) errors.push('decision.question is required');
  if (!Array.isArray(x.options) || x.options.length < 2 || x.options.length > 3) {
    errors.push('decision.options must contain 2 to 3 options');
  } else {
    const seen = new Set();
    for (const opt of x.options) {
      if (!opt.id) errors.push('every option needs an id');
      if (seen.has(opt.id)) errors.push('duplicate option id: ' + opt.id);
      seen.add(opt.id);
      if (!opt.name) errors.push('option ' + (opt.id || '?') + ' needs a name');
    }
  }
  return result(errors);
}

function validatePlan(x) {
  const errors = [];
  if (!x || typeof x !== 'object') return result(['plan must be an object']);
  if (!x.decisionId) errors.push('plan.decisionId is required');
  if (!Array.isArray(x.criteria) || x.criteria.length < 4 || x.criteria.length > 6) {
    errors.push('plan.criteria must contain 4 to 6 criteria');
  } else {
    const sum = x.criteria.reduce((a, c) => a + (c.weight || 0), 0);
    if (Math.abs(sum - 1.0) > 0.001) errors.push('plan criteria weights must sum to 1.0, got ' + sum);
    for (const c of x.criteria) {
      if (!c.id || !c.name) errors.push('every criterion needs an id and a name');
    }
  }
  if (!Array.isArray(x.subQuestions) || x.subQuestions.length === 0) {
    errors.push('plan.subQuestions must not be empty');
  }
  if (!Array.isArray(x.gatherTasks) || x.gatherTasks.length === 0) {
    errors.push('plan.gatherTasks must not be empty');
  }
  return result(errors);
}

function validateClaim(x) {
  const errors = [];
  if (!x || typeof x !== 'object') return result(['claim must be an object']);
  if (!x.id) errors.push('claim.id is required');
  if (!x.text) errors.push('claim.text is required');
  if (!x.optionId) errors.push('claim.optionId is required');
  if (!x.criterionId) errors.push('claim.criterionId is required');
  if (!Array.isArray(x.evidenceIds) || x.evidenceIds.length < 1) {
    errors.push('claim.evidenceIds must contain at least 1 evidence id');
  }
  return result(errors);
}

function validateCriterionScore(x) {
  const errors = [];
  if (!x || typeof x !== 'object') return result(['criterion score must be an object']);
  if (!x.criterionId) errors.push('criterionScore.criterionId is required');
  if (typeof x.weight !== 'number') errors.push('criterionScore.weight must be a number');
  if (!Array.isArray(x.scores) || x.scores.length === 0) {
    errors.push('criterionScore.scores must not be empty');
  } else {
    for (const s of x.scores) {
      if (typeof s.score !== 'number' || s.score < 0 || s.score > 10) {
        errors.push('score for option ' + (s.optionId || '?') + ' must be a number from 0 to 10');
      }
      if (!Array.isArray(s.claimIds) || s.claimIds.length < 1) {
        errors.push('score for option ' + (s.optionId || '?') + ' must cite at least 1 claim id');
      }
    }
  }
  return result(errors);
}

function validateVerdict(x) {
  const errors = [];
  if (!x || typeof x !== 'object') return result(['verdict must be an object']);
  if (!x.id) errors.push('verdict.id is required');
  if (!x.runId) errors.push('verdict.runId is required');
  if (!x.decisionId) errors.push('verdict.decisionId is required');
  if (!x.call || !x.call.optionId) errors.push('verdict.call.optionId is required');
  if (typeof x.confidence !== 'number' || x.confidence < 5 || x.confidence > 95) {
    errors.push('verdict.confidence must be an integer from 5 to 95');
  }
  if (!['low', 'medium', 'high'].includes(x.confidenceBand)) {
    errors.push('verdict.confidenceBand must be low, medium, or high');
  }
  if (!Array.isArray(x.weightedTotals) || x.weightedTotals.length < 2) {
    errors.push('verdict.weightedTotals must list at least 2 options');
  }
  if (!Array.isArray(x.criterionScores) || x.criterionScores.length === 0) {
    errors.push('verdict.criterionScores must not be empty');
  } else {
    for (const cs of x.criterionScores) {
      const v = validateCriterionScore(cs);
      for (const e of v.errors) errors.push('criterionScores: ' + e);
    }
  }
  if (!Array.isArray(x.keyClaims) || x.keyClaims.length < 1) {
    errors.push('verdict.keyClaims must list at least 1 claim id');
  }
  for (const field of ['keyTradeoffs', 'risks', 'whatWouldChange']) {
    if (!Array.isArray(x[field])) {
      errors.push('verdict.' + field + ' must be an array');
    } else {
      for (const entry of x[field]) {
        if (!Array.isArray(entry.claimIds) || entry.claimIds.length < 1) {
          errors.push('verdict.' + field + ' entry must cite at least 1 claim id: ' + (entry.text || '').slice(0, 40));
        }
      }
    }
  }
  if (!x.criticSummary || typeof x.criticSummary.claimsChecked !== 'number') {
    errors.push('verdict.criticSummary.claimsChecked is required');
  }
  if (!Array.isArray(x.citations)) errors.push('verdict.citations must be an array');
  if (!x.disclaimer) errors.push('verdict.disclaimer is required');
  return result(errors);
}

module.exports = {
  validateDecision,
  validatePlan,
  validateClaim,
  validateCriterionScore,
  validateVerdict
};
