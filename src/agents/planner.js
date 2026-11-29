'use strict';
// Planner agent per PLAN 4.2 Step 1.
// Mock mode: loads the plan stored in the fixture bundle.
// Live mode: the model branch lives behind ctx.mode and is not used in the
// fixture demo. Without live clients configured it fails the run honestly.

async function planDecision(ctx, emitEvent) {
  emitEvent('planner', 'start', 'Planner framing the decision: ' + ctx.decision.title);
  if (ctx.mode === 'live') {
    const { planWithModel } = require('../live/llm-client');
    ctx.plan = await planWithModel(ctx.decision);
  } else {
    if (!ctx.bundle || !ctx.bundle.plan) {
      throw new Error('Mock planner needs a fixture bundle with a plan.');
    }
    ctx.plan = ctx.bundle.plan;
  }
  for (const criterion of ctx.plan.criteria) {
    emitEvent('planner', 'progress',
      'Criterion set: ' + criterion.name + ' (weight ' + Math.round(criterion.weight * 100) + ' percent).',
      { criterionId: criterion.id, weight: criterion.weight });
  }
  emitEvent('planner', 'complete',
    'Plan ready: ' + ctx.plan.subQuestions.length + ' sub-questions, ' +
    ctx.plan.criteria.length + ' criteria, ' + ctx.plan.gatherTasks.length + ' gather tasks.',
    { subQuestionCount: ctx.plan.subQuestions.length });
  return ctx;
}

module.exports = { planDecision };
