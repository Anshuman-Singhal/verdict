# Decision threshold tuning for Verdict's eval

Applies Hamel Husain's "How To Use Decision Models for Evals"
(https://hamel.dev/blog/posts/decision-model-evals/, read 2026-10-21) to
Verdict's eval design. Verdict already computes Brier score and ECE in
eval/metrics.js, which is the right foundation. What is missing is everything
Hamel says people skip: tuning the decision threshold instead of trusting a
default, setting explicit precision/recall minimums, and testing calibration.

## The problem in Verdict today

Verdict's confidence bands are fixed cutoffs that were never validated against
data:

- `src/engine/scoring.js` `confidenceBand`: low below 55, medium 55-74, high 75+
- `DESIGN.md`: high 70-100, moderate 40-69, low 0-39
- `eval/metrics.js` calibration bins: 55 / 65 / 75 / 85

Three different bandings in three places. These are the equivalent of the
default 0.50 threshold Hamel warns about: chosen by intuition, never checked
against labeled outcomes. A model can separate right calls from wrong calls
perfectly and still look bad (or look overconfident) at the wrong cutoff.

## What to build

### 1. Define the binary eval explicitly

The natural binary label already exists: top call matches the expected call
(`match` in eval/run-benchmark.js). The decision to threshold is whether to
surface the call as HIGH confidence or hedge. Then:

- precision = share of high-confidence calls that are correct
- recall = share of correct calls flagged high-confidence

Set minimums from product risk, not from F1 alone. A wrong high-confidence
call costs more than a hedged right call, so weight precision (F-beta with
beta below 1, or hard minimums like Hamel's 80/80 example).

### 2. Tune the high-confidence cutoff with cross-validation

Hamel's procedure, adapted to Verdict:

- Using saved per-case confidences and binary labels (1 = correct call), tune
  the cutoff that marks a call HIGH to maximize the chosen metric while
  requiring minimum precision and recall.
- Use stratified k-fold cross-validation, choosing the cutoff on training
  folds and measuring on held-out folds. Reuse saved scores, no new model
  calls.
- Compare against the current fixed cutoffs. Report validation precision,
  recall, and F1, plus folds where no cutoff met the minimums.

Sample-size caveat: 20 cases means 5-fold CV validates on 4 cases per fold,
too noisy for a stable cutoff. Treat tuned cutoffs as provisional until the
case set grows to 50-100 labeled cases (Hamel used 100 traces). Keep the fixed
bands as the shipped default until then.

### 3. Test Platt scaling on the confidence scores

Verdict reports Brier and ECE but never tries to improve them. Hamel's
calibration test applies directly:

- Fit Platt scaling (logistic curve on log-odds, probabilities clipped away
  from 0 and 1) with stratified 5-fold CV, same splits for rubric and Jev
  modes.
- Report Brier scores before and after; keep the scaling only if it improves.
- Hamel found Jev already well calibrated on his data, but his warning stands:
  measure it on Verdict's own cases, do not import his numbers.

Note the pipeline clamps confidence to [5, 95]
(src/decision/decision-layer.js). That clamp distorts calibration at the
extremes; evaluate with and without it.

### 4. Per-category thresholds once the case set grows

Cases carry a `category` field. Hamel recommends a separate judge per failure
mode rather than one broad judge, because narrower scope plus specific
guidance shrinks performance gaps. Report precision/recall per category now;
consider per-category cutoffs when there are enough cases per category.

### 5. Cost-performance Pareto: rubric vs Jev

Hamel's Pareto framing is Verdict's differentiator story. Plot tuned F1 (or
agreement at the tuned cutoff) against cost per 100 decisions for:

- rubric mode (free, deterministic, the fallback)
- Jev-fixture decision mode (synthetic, measures plumbing only)
- live Jev 1.14 once an API key exists (unverified today)

Perplexity Decider was cheapest in Hamel's test at 0.82c per 100 runs with
F1 0.79; OpenAI Decisions hit F1 0.87 at 4.5x the cost. Verdict's version of
this chart answers the portfolio question directly: what does the paid System
One layer buy over the free rubric, in points of F1 per cent.

## Non-goals

Do not import Hamel's model rankings. His numbers are for apartment-leasing
failure detection on 100 traces; Verdict's decision task is different and the
post's own conclusion is that performance varies substantially across tasks.
Run Verdict's own measurements.

## Status

Design note only, written 2026-10-21. Not implemented. Implementation order
when he wants it: (2) threshold tuning on the 20 cases, (3) Platt scaling
test, (5) Pareto chart, (4) per-category work after the case set grows.
