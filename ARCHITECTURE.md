# Verdict: Architecture and Deep Dive

This document explains how Verdict actually works, module by module, in enough detail that the system can be understood, studied, or extended without re-reading every source file. It describes the code as it stands. Where the code and PLAN.md differ, this document follows the code, and the difference is named in the limitations section at the end.

PLAN.md is the build specification and holds the normative schemas (Section 3) and the Build Log. DESIGN.md is the visual specification. This file is the middle layer: the reasoning, the data flow, and the tradeoffs.

## 1. What the system is, and the idea behind it

Verdict answers a two or three option decision (two laptops, two job offers, two apartments) with a structured report instead of a paragraph. A run produces a Verdict JSON object: the call, a confidence integer from 5 to 95, weighted scores per criterion, key claims, tradeoffs, risks, a list of what would change the answer, and numbered citations that resolve to evidence items.

The design idea is separation of judgment into steps that cannot do each other's jobs:

- The gatherers produce evidence and draft claims, but cannot judge them.
- The critic judges claims against their cited evidence, but cannot add claims or touch scores.
- The scoring engine is pure math over criterion scores. It has no I/O, no clock, and no model call.
- The synthesizer assembles the report from surviving claims and copied scores. It never writes a confidence number of its own.

That separation is the point of the project. A fluent answer hides where a number came from. Here every number in the report can be traced: confidence to a published formula and its inputs, each criterion score to claim IDs, each claim to evidence IDs, each evidence item to a source with a retrievedAt date.

## 2. The two axes: content mode and judgment

Two independent choices shape a run, and keeping them separate explains most of the code.

Content mode (`mode` in the pipeline context) decides where plan, evidence, and claims come from:

- `mock`: an authored fixture bundle on disk. Zero network, zero keys, deterministic.
- `live`: a language model and a search provider, configured by environment variables.

Judgment (`judgment` in the pipeline options) decides who turns the scored context into the final call and confidence:

- `rubric`: the deterministic formula in `src/engine/scoring.js`. This is the default.
- `jev`: an optional System One decision model (Jev, via OpenRouter) that answers typed probability questions. The rubric result is computed first and kept as the fallback.

The server combines them into three named modes, resolved in `server/server.js` (`resolveMode`):

| Server mode | Content | Judgment | Turned on by |
|---|---|---|---|
| mock | fixture bundles | rubric | default, or any incomplete live or decision config |
| live | model plus search | rubric | `VERDICT_MODE=live` and all five `VERDICT_LLM_*` and `VERDICT_SEARCH_*` variables set |
| decision | fixture bundles for fixture runs, live content for custom runs | jev, rubric fallback | `VERDICT_MODE=decision` and `OPENROUTER_API_KEY` set |

If a requested mode is missing any required variable, the server logs the names of the missing variables and falls back to mock. It never fails to start over missing credentials.

## 3. Component map

Server layer. It translates between HTTP and the pipeline and stores. It scores nothing itself.

| File | Responsibility |
|---|---|
| `server/server.js` | Entry point. Resolves the server mode, builds the HTTP server, routes `/`, `/share/<id>`, and `/app/<file>` to static files, everything else to the API router. Port from `VERDICT_PORT`, default 4173. |
| `server/router.js` | A tiny method and path router with `:param` segments, JSON body reading, and static file serving that rejects any path resolving outside `web/`. |
| `server/api.js` | All `/api/*` handlers. Owns the in-memory map of active runs, the fixture run reuse rule, custom run creation, event polling, verdict lookup, and the benchmark endpoints (with a guard so only one in-process benchmark runs at a time). |

Pipeline and agents. Only `src/pipeline/run-pipeline.js` imports the agents.

| File | Responsibility |
|---|---|
| `src/pipeline/run-pipeline.js` | The orchestrator. Builds the run context, runs plan, gather, critique, score, optional decision layer, synthesize, in that order. Records activity events, applies the neutral score replacement rule, validates the finished verdict, and returns the run record. Persistence is the caller's job. |
| `src/agents/planner.js` | Produces the Plan: sub-questions, 4 to 6 criteria with weights summing to 1.0, gather tasks. Mock mode reads the bundle plan. Live mode calls `planWithModel`. |
| `src/agents/gatherer.js` | One pass per option, in option order. Mock mode replays the bundle slice for that option and rejects any draft claim with an empty `evidenceIds` list on the spot. Live mode delegates to the search client. |
| `src/agents/critic.js` | Fills in each claim's critic object. Replays authored critic results when the claim already carries one (mock bundles), otherwise computes one with `checkClaim`. Emits a flag event for every claim that is not fully supported. |
| `src/agents/synthesizer.js` | The largest module. Holds `prepareScoring` (totals, call, key claims, confidence inputs), the key claim selection, tradeoff, risk, and what-would-change builders, and `synthesizeVerdict`, which assembles the Verdict object and its citation list. |

Engine. Pure functions, no I/O.

| File | Responsibility |
|---|---|
| `src/engine/scoring.js` | `scoreOptions` (weighted totals and margin), `selectCall` (winner and near tie label), `computeConfidence` (formula, clamp, caps), `confidenceBand`. |
| `src/engine/citations.js` | `buildCitationList`: walks claims in display order, assigns footnote markers in first appearance order, merges repeat citations of one evidence item, and throws on a dangling evidence ID instead of skipping it. |
| `src/engine/validate.js` | Schema validators for Decision, Plan, Claim, CriterionScore, and Verdict. Each returns `{ ok, errors }` and never throws on bad input, so the API can hand the error list back to the caller. |

Stores. Plain JSON on disk plus in-memory maps per run.

| File | Responsibility |
|---|---|
| `src/store/fixture-store.js` | Loads fixture bundles from `data/fixtures/` and builds the summary list (title, options, category, evidence and claim counts) for the picker. Categories are a small hardcoded map from fixture ID. |
| `src/store/evidence-store.js` | Per-run in-memory lookup: two Maps, evidence by ID and claims by ID, loaded from the gathered context after the gather step. |
| `src/store/run-store.js` | Writes one JSON file per run to `data/runs/<runId>.json`, loads runs by ID, and finds a verdict by scanning run files. Run IDs are checked against a strict character pattern so an ID cannot escape the runs directory. |

Decision layer (optional judgment).

| File | Responsibility |
|---|---|
| `src/decision/decision-layer.js` | Builds the Jev request state and typed questions from a scored context, and turns the returned probabilities back into a scoring object with the same shape the synthesizer already consumes. Returns null on any problem, which is the fallback signal. |
| `src/decision/jev-client.js` | Live adapter for the OpenRouter Decisions API. POSTs `{ model, state, questions }`, validates that every question came back with a numeric `noul` probability, clamps probabilities into 0 to 1, and throws with a status-specific hint on HTTP errors. Fifteen second timeout. |
| `src/decision/fixture-client.js` | Same `decide(state, questions)` interface, no network. Reads a recorded response from `data/decision-fixtures/<decisionId>.json`. The recorded responses are synthetic (see Section 9). |

Live clients (optional content).

| File | Responsibility |
|---|---|
| `src/live/llm-client.js` | Chat completions client. The base URL comes from the environment only; the code appends `/chat/completions` and asks for a JSON object response. Holds `planWithModel` (two attempts, then the run fails) and `proposeCriterionScores`. |
| `src/live/search-client.js` | Search client. GETs `<base>/search?q=<task text>`, normalizes result records, then asks the model to extract EvidenceItems and draft claims in schema shape, with critic set to null so the critic step computes verdicts itself. |

Web app. Plain HTML, CSS, and browser JavaScript, no framework and no build step.

| Area | Notes |
|---|---|
| `web/js/app.js`, `web/js/store.js` | Hash routing (`#/new`, `#/run/<id>`, `#/report/<id>`, `#/benchmark`) and a single state object with get, set, and subscribe. Views re-render their section on state change; there is no diffing. |
| `web/js/views/` | Intake, run, report, benchmark, and share views. The run view owns the polling loop. |
| `web/js/components/` | One render function per component. `verdict-card.js` is the single report card implementation, used identically by the report view and the share page. `evidence-drawer.js` lists all evidence and claims for a run, including excluded claims with their critic verdicts. |
| `web/css/` | `tokens.css` holds the DESIGN.md color and type tokens, `app.css` the layout, `print.css` the print rules. |

Eval.

| File | Responsibility |
|---|---|
| `eval/run-benchmark.js` | Loads the 20 cases, runs the pipeline twice per case (rubric pass, then decision pass against the fixture client, on a freshly parsed bundle), builds per-case results, writes `eval/results/latest.json`. |
| `eval/metrics.js` | Pure metric functions: verdict agreement, Brier-style score, expected calibration error with a five-bin table, citation coverage, band accuracy, critic exclusion rate. |
| `eval/generate-decision-fixtures.js` | Generates the synthetic recorded Jev responses. The procedure is documented in Section 9. |
| `eval/decision-threshold-design.md` | A design note, not implemented: how the fixed confidence bands could be tuned and tested with threshold selection and Platt scaling once the case set is larger. |

## 4. One full run, end to end

A fixture run through the server, in order:

1. The browser POSTs `{ fixtureId, decision: null }` to `/api/runs`. Sending both or neither is a 400. A custom decision in mock mode is a 400 with the detail "custom decisions require live mode".
2. `api.js` loads the bundle and derives the run ID: `run-<fixtureId>`. If a completed run with that ID already exists, in memory or on disk, the POST returns 200 with `reused: true` and nothing is recomputed. This keeps demo permalinks stable. Deleting `data/runs/run-<fixtureId>.json` (and restarting, if the run is also in memory) forces a fresh run. `demo.sh` does exactly that delete before its end-to-end step.
3. Otherwise the API creates a live record in its in-memory map, answers 201 with status `queued`, and starts the pipeline without blocking the response. As the pipeline records each event, an `onEvent` callback mirrors it into the live record, so polling clients see progress before the run file exists.
4. The pipeline builds one context object (`ctx`): run ID, mode, decision, bundle, plan, evidence, claims, criterion scores, the two lookup Maps, and the generatedAt timestamp. Agents mutate only their own section of it.
5. Plan. The planner loads the bundle plan (mock) or asks the model (live, validated, two attempts). It emits one progress event per criterion.
6. Gather. One pass per option, sequentially. Evidence items are appended in bundle order, one finding event each. Draft claims with no cited evidence are rejected here and never enter `ctx.claims`, which matters later: they are not counted in the critic's denominator either.
7. Critique. The evidence store Maps are loaded from the gathered context first, so citation and reliability lookups work. Each claim gets its critic object (Section 6). Excluded claims stay in `ctx.claims`; nothing downstream may cite them, and the run record keeps them visible.
8. Score. Criterion scores come from the bundle in mock mode, or from the model in live mode. Before scoring, the pipeline filters every score entry's claim IDs down to surviving claims. An entry left with no supporting claim is replaced with a neutral 5.0, its claim list is pointed at the first surviving claim, its rationale gets a prefix saying so, and a flag event records the replacement. The shipped fixtures never trigger this; a test asserts that. Then `prepareScoring` computes totals, margin, call, key claims, and confidence (Section 5).
9. Decision layer, only when judgment is jev. The pipeline asks the decision client for probabilities and swaps in the returned scoring object if it is valid (Section 8). On any failure it keeps the rubric scoring and marks the judgment object with `fallback: true`.
10. Synthesize. Tradeoffs, risks, what-would-change entries, and the citation list are built from surviving claims only (Section 7). The verdict copies confidence and band from the scoring result.
11. Validate and finish. `validateVerdict` runs. On failure the run record is marked failed with the error list, and the UI shows the failure rather than a partial card. On success the record is complete, the API writes it to `data/runs/<runId>.json`, and the browser stops polling and renders the card.

Two pacing details worth knowing. First, events are recorded synchronously as agents run; the browser polls `GET /api/runs/<runId>/events?since=<seq>` every 500 ms and appends what is new. Second, in non-fast runs the pipeline sleeps 400 ms at each agent boundary so the feed reads as work happening. The delay changes timing only, never content or order. Tests and the benchmark pass `fast: true` and skip the sleeps. (The per-event 120 ms delay described in PLAN Section 6.4 exists in the code as a constant and a pacing helper, but agents receive the synchronous recorder, so boundary sleeps are what actually pace a live run.)

For a reused completed run, the run view replays the recorded events locally at a similar cadence, with a Skip to Verdict button. The replay flag is a localStorage key set by the intake view when it starts the run.

The share page is deliberately boring: `/share/<verdictId>` serves `web/share.html`, which fetches `GET /api/verdicts/<verdictId>` and renders the same VerdictCard component from the stored JSON. No pipeline code runs. Verdict IDs are `verdict-<runId>`, so a fixture share link is `verdict-run-<fixtureId>`.

## 5. Scoring and confidence, in detail

Criterion scores are the one judgment input the rubric trusts: for each criterion, each option has a score from 0 to 10, a rationale, and at least one supporting claim ID. In mock mode those scores are authored in the bundle. In live mode the model proposes them from surviving claims only.

`scoreOptions` first checks that criterion weights sum to 1.0 within 0.001 and throws a named `WeightSumError` otherwise. The weighted total per option is the sum of weight times score. Totals are rounded to two decimals, and the margin is computed from the rounded totals: top total minus second total. `selectCall` names the top option the call. A margin under 0.30 makes it a near tie, and the label says so: "Near tie: slight edge to (name)". The call still names an option, which keeps the benchmark scoreable.

Confidence is computed from the margin and three evidence statistics, gathered by `computeStats` in the synthesizer module:

- C: surviving claims (supported or partially supported) divided by all claims the critic checked. The denominator is claims that reached the critic, so gatherer-rejected drafts do not count.
- Q: mean reliability of the evidence cited by surviving claims. Each citation counts separately, so an evidence item cited by two surviving claims enters the mean twice.
- P: the critic penalty. Six points per contradicted claim attached to the winning option, plus three per partially supported claim among the key claims, capped at 18.

```
raw = 52 + 5*M + 18*(C - 0.5) + 12*(Q - 0.5) - P
confidence = round(raw), clamped to 5 to 95
```

Caps then apply in this order: margin under 0.30 caps at 54; C under 0.60 caps at 59; a winning option with no surviving claim on the highest weight criterion caps at 49 (and the synthesizer adds a risk entry saying that part of the call rests on thin evidence). Bands: below 55 low, 55 to 74 medium, 75 and above high.

Worked example, locked by test T-U4: the laptop fixture has margin 1.15, C = 11/12 (about 0.917), Q = 0.75, P = 3. Raw is 52 + 5.75 + 7.5 + 3.0 - 3 = 65.25, which rounds to 65, no cap applies, band medium. PLAN Section 4.5 shows slightly different hand-worked inputs (C 0.86, Q 0.78) that land on the same 65; the bundle's own data is what the pipeline uses.

The design intent: confidence is mostly a function of the score gap and of how much of the claim set survived sourced checking. It is a property of the evidence, not a model's feeling about the answer. The constants (52, 5, 18, 12) were chosen so a typical fixture lands in the medium band and the caps do the real work of keeping weak runs from presenting as strong ones. They were not fitted to data; `eval/decision-threshold-design.md` covers what fitting them would take.

## 6. The critic, in detail

Every claim carries a critic object: a verdict (supported, partially supported, unsupported, contradicted), a score from 0 to 1, notes, and a downgrade note or null.

In mock mode the bundle's claims arrive with critic objects already filled by the authored check, and `critiqueClaims` replays them: it emits a finding event per supported claim and a flag event for everything else, then a summary count. The critic only computes a verdict itself when a claim arrives with critic set to null, which is the live path (search extraction sets critic to null on every draft).

`checkClaim` applies these rules, in order:

1. No evidence IDs, or a cited ID missing from the store: unsupported, score 0.
2. A cited item whose option or criterion does not match the claim: unsupported, score 0.2.
3. Contradiction: any evidence item for the same option and criterion that is flagged `contradictsClaimId` for this claim, or whose summary or quote contains the literal phrase "contradicts the claim": contradicted, score 0.1.
4. Otherwise the score is the mean reliability of the cited evidence, rounded to two decimals. At 0.65 or above: supported. From 0.45 to 0.64: partially supported. Below 0.45: unsupported.

Reliability itself comes from the rubric in PLAN Section 4.4 (official spec or offer document 0.90, established review 0.80, retailer or listing 0.70, reputable article or dataset 0.65, forum or unattributed 0.40, with age and paraphrase adjustments). In mock mode those values are authored per evidence item; the code does not recompute them.

Two honest qualifications. First, `checkClaim` does not read the quote for entailment. "Supported" means the citations resolve, match the claim's option and criterion, are not contradicted by a flagged item, and are reliable enough on average. The semantic check, whether the source text really states the fact, is what the authored fixture critic objects encode, and what a live model would have to supply. Second, downgrading works differently than PLAN Section 4.4 describes. In the fixtures, a partially supported claim's text is already the weakened wording, and the `downgrade` field records what was narrowed and why (for example, an all-day battery claim narrowed to the tested web browsing figure). At runtime nothing rewrites claim text: `checkClaim` returns a generic downgrade note and the original text stands. A reader who wants the weaker wording in live mode will not get it from the current code.

Excluded claims (unsupported or contradicted) never reach the verdict body. They stay in the run record's claim list and in the evidence drawer, with their critic notes, so the critic's work can be inspected instead of trusted.

## 7. Synthesis rules, in detail

Key claims (`selectKeyClaims`): surviving high-importance claims attached to the winning option on the two highest weight criteria, sorted by critic score, up to four. Then the runner-up's single strongest surviving claim is added if there is room, so the report always shows the best point against the call. If the list is still under three, it is filled from the winner's other surviving claims, then from any surviving claims. The result is 3 to 5 claim IDs in impact order.

Tradeoffs (`buildTradeoffs`): one entry per criterion where the runner-up's score beats the winner's, written from the runner-up's rationale, citing surviving claims from both score entries. If no criterion favors the runner-up, the closest criterion is surfaced instead, with the gap stated.

Risks (`buildRisks`): surviving claims attached to the winner whose cited evidence includes an item with stance `opposes`. Plus the thin-evidence risk when the winner has no surviving claim on the top criterion. If neither produces anything, the winner's weakest criterion becomes the risk entry. Capped at four.

What would change (`buildWhatWouldChange`): up to four entries from four rules, in this order.

1. Price sensitivity. If the bundle's `sensitivity.priceFlipThresholdUsd` is set, an entry states the price below which the runner-up flips the call. The threshold is precomputed in the bundle so the text and the math match exactly; the code does not derive it at runtime.
2. Weight sensitivity. The code actually re-runs `scoreOptions` with the top criterion's weight swapped with each other criterion's weight, in weight order. The first swap that flips the winner produces an entry naming the two criteria. If no single swap flips the call, a criterion the runner-up wins by 2 or more points produces a softer entry.
3. Evidence sensitivity. If a key claim on the top criterion is only partially supported, an entry says confirming or refuting it with a stronger source would move the call.
4. Constraint sensitivity. If the bundle's `sensitivity.constraintNote` is set, it is used as an entry. This is authored text, not something computed from `Decision.constraints` at runtime.

If the rules leave fewer than two entries, fallback entries are added, including the honest default: the margin comes from several small advantages and no single factor flips the call.

Citations: the synthesizer collects claim IDs in display order (key claims, then tradeoffs, risks, what-would-change) and hands the claims to `buildCitationList`. Markers are assigned in first appearance order. A claim that cites missing evidence makes citation building throw, which fails the whole run. That is deliberate: a dangling citation is treated as a defect that should stop the report, not a gap to render around.

The report card adds two presentation choices on top of the JSON, both in `verdict-card.js`: the stamp reads "Proceed" normally and "Proceed With Conditions" for a near tie or a low confidence band, and a dissent block appears only when the critic recorded at least one contradicted claim. Criterion bar colors use the DESIGN.md cutoffs (70 and above high, 40 to 69 mid, below 40 low), which are not the same numbers as the confidence bands (55 and 75). The meter fill for the headline confidence uses the band. `eval/decision-threshold-design.md` flags this split as unvalidated; it is documented here so it is not mistaken for a single system.

## 8. The decision layer, in detail

The decision layer exists to test a specific idea: a System One decision model returns typed probabilities, not prose, so it fits exactly one seam in this system, the moment where a finished, scored, cited body of evidence has to become a call. It cannot gather, write, or cite. It can only weigh.

`buildDecisionRequest` sends a state object: the decision and its options, criteria with weights, the rubric weighted totals and margin, criterion scores with rationales, the key claims with their critic verdicts and scores, and the evidence statistics C, Q, and P. It asks three kinds of `noul` questions (a noul question is a yes or no question that returns P(yes)):

- `win:<optionId>`, one per option: is this option the best choice?
- `driver:<criterionId>`, one per criterion: is this criterion the single most important driver?
- `evidence:strength`: is the surviving evidence strong enough that the leader still wins under reasonable reweighting?

`applyDecision` is all-or-nothing. If the client throws, or any single answer is missing or not a number, it returns null and the pipeline keeps the rubric scoring untouched, marking the verdict's judgment object as rubric with `fallback: true` and a reason. When the answers are valid:

- The winner is the option with the highest win probability. A gap under 0.05 between the top two is a near tie, with the same label wording the rubric uses.
- Confidence is the winner's probability times 100, rounded and clamped to 5 to 95. The rubric caps do not apply here; the probability is the confidence claim, and second-guessing it with rubric caps would mix the two systems being compared.
- Key claims and evidence statistics are recomputed for the possibly new winner using the synthesizer's own helpers, so the report body stays consistent with the flipped call. Rubric weighted totals and margin are kept as computed; they are part of the record the decision was made from.
- The verdict carries a judgment object: source (`jev` or `jev-fixture`), model ID, per-option probabilities, ranked driver probabilities, the evidence strength probability, and latency when known. The verdict's `mode` field reads `decision` for these runs.

The live client (`jev-client.js`) is the only network code in the decision path. It is fixture-tested with a stubbed fetch: the tests assert the URL, method, authorization header, model ID, and question shape, plus clamping and error handling. Live Jev calls are not verified in this environment, because no API key is available here. That is stated in the README and it is still true.

## 9. The synthetic decision fixtures

`data/decision-fixtures/` holds one recorded response per distinct decision (20 files: the 4 demo fixtures plus the benchmark decisions, deduped by decision ID). Each file says in its `note` field that it is synthetic. The generator (`eval/generate-decision-fixtures.js`) builds them deterministically from bundle rubric data:

- Win probabilities: softmax over the rubric weighted totals at temperature 1.2, plus a small jitter from an FNV-1a hash of the decision and option IDs (plus or minus 0.02 at most), clamped to 0.02 to 0.97.
- Driver probabilities: each criterion's plan weight times its top-two score gap, min-max normalized into 0.15 to 0.90 (all 0.5 when every raw value is equal).
- Evidence strength: a logistic of margin and C, `1 / (1 + exp(-(1.5 * (margin - 0.6) + 3.0 * (C - 0.75))))`.

Because the inputs are the rubric's own outputs, decision mode agreement with the rubric is expected to be high by construction. These fixtures test the adapter, the decision rule, and the comparison harness. They say nothing about the real model's accuracy, and every surface that reports decision mode numbers says so.

## 10. Storage

No database. Three kinds of JSON on disk:

- `data/fixtures/<fixtureId>.json`: the 4 authored demo bundles. Each holds decision, plan, evidence, claims, criterion scores, a sensitivity object, and an `expectedVerdictSummary` (expected call and confidence) that the pipeline never reads; tests compare pipeline output against it.
- `data/benchmark/cases.json` plus `data/benchmark/bundles/bench-NNN.json`: the 20 eval cases and their bundles, same bundle shape.
- `data/runs/<runId>.json`: one file per executed run, written when the run finishes. It holds the full run record: decision, plan, every event, the verdict, and the full claim and evidence lists including excluded claims. Run files are gitignored and safe to delete.

IDs: fixture runs are `run-<fixtureId>` and verdicts `verdict-<runId>`, both stable on purpose so share links are predictable. Custom runs get a `crypto.randomUUID()` run ID.

Two operational facts follow from the storage shape. A run that is still in progress exists only in the server's memory; if the server restarts mid-run, that run is gone and its ID returns 404. And verdict lookup by ID (`loadVerdictById`) scans and parses every run file on disk. At demo scale that is fine and keeps the store trivially inspectable; it is the first thing that would need an index if run files ever numbered in the thousands.

One mutation warning for anyone extending the pipeline: `runPipeline` mutates the bundle object it is handed. Score entries get their claim IDs filtered and, on the neutral replacement path, their score and rationale rewritten, in place. Callers that run the same parsed bundle twice must re-read it from disk between runs. The benchmark does exactly that for its second pass, and the API loads a fresh bundle per POST.

## 11. The benchmark: what it establishes and what it does not

`node eval/run-benchmark.js` runs each of the 20 cases through the full mock pipeline, twice (rubric judgment, then decision judgment against the fixture client), and writes `eval/results/latest.json`. Expected calls and expected confidence bands were authored with each case, from the case's own criteria, weights, constraints, and evidence, before the pipeline ran on them. The case mix is deliberate: 3 authored near ties with expected low confidence, and 3 constraint cases where the less obvious option is correct because the obvious one fails a hard requirement.

Metrics, as implemented in `eval/metrics.js`:

- Verdict agreement: share of cases where the system call equals the expected call.
- Brier-style score: mean of (confidence/100 minus outcome) squared, outcome 1 when the call matched. Lower is better.
- Expected calibration error: confidences are grouped into five bins (below 55, 55 to 64, 65 to 74, 75 to 84, 85 and above). Per bin, the gap between mean confidence and agreement rate, weighted by bin share. The per-bin table is in the results file and on the dashboard.
- Citation coverage: share of claims that reached synthesis carrying at least one evidence ID that resolves in the run's evidence set.
- Diagnostics: confidence band accuracy against the expected bands, and the critic exclusion rate (excluded claims over claims checked).

Current results (fixture-based): agreement 1.000, Brier-style 0.127, ECE 0.352, citation coverage 1.000. Read together, those numbers say the rubric is under-confident relative to its own fixture outcomes: it agrees with the pre-registered calls on every case while stating confidences in the 54 to 76 range. The ECE is mostly that gap, and the bin table shows it bin by bin.

The limit is stated in the README and repeated here because it is the easiest thing to misread: this benchmark measures whether the system implements its own stated reasoning faithfully, on cases built to be consistent with that reasoning, including cases built to be hard for it. It does not measure whether the calls are right about real laptops, jobs, or apartments. There is no external outcome data anywhere in the eval.

## 12. Tests: what they establish and their limits

58 tests, run with `node --test "tests/**/*.test.js"`, all passing at the time of writing. The numbering follows PLAN Section 9.4.

- Unit, scoring (T-U1 to T-U7): hand-worked weighted totals, the weight sum error, determinism over 50 identical runs, the worked confidence example at 65, the near tie and low coverage caps, band boundaries.
- Unit, citations (T-U8, T-U9): first appearance marker order, merged repeat citations, and the throw on a missing evidence ID.
- Unit, validators (T-U10) and critic (T-U11): rejection cases for each schema, and `checkClaim` outcomes for mismatched criteria, contradiction markers, and high reliability support.
- Unit, metrics (T-U12): agreement, Brier, ECE, coverage, and band accuracy on a small toy result set with hand-computed values (`tests/fixtures/toy-results.json`).
- Unit, decision layer: the Jev client request shape, clamping, and error cases against a stubbed fetch; the fixture client's recorded answers and its error cases; `buildDecisionRequest` shape; `applyDecision` winner selection, near tie rule, flipped-winner key claim recomputation, clamping, and null-on-failure behavior.
- Integration, pipeline (T-I1 to T-I4): every fixture run completes, validates, matches its `expectedVerdictSummary`, has no dangling claim or evidence IDs anywhere, excludes at least one claim per fixture with no excluded claim leaking into the verdict body, and never triggers the neutral score replacement.
- Integration, API (T-I5, T-I6): the HTTP flow end to end on an ephemeral port, event and verdict agreement with the permalink endpoint, and the error statuses (400 for malformed run requests, 404 for unknown IDs, 409 for a verdict requested on a running run).
- Integration, benchmark (T-I7): the harness writes `latest.json` with all headline metrics, and the decision pass adds the modes and comparison blocks.
- Integration, decision mode: a fixture client run completes with verdict mode `decision`, and a throwing client falls back to the rubric verdict.
- Integration, offline (T-I8): a source scan asserting every import in `src/`, `server/`, and `eval/` is a Node stdlib module or a relative path, and that `package.json` declares zero dependencies.

Limits, plainly: there are no browser tests, so the web app is verified by the demo and by the data-level API tests, not by DOM assertions. The live LLM and search clients have no tests of their own; only the Jev client is stub-tested. Live mode end to end is untested and unverified in this environment. The benchmark test asserts the harness runs and reports, not that any particular metric value is good.

## 13. Running it

```bash
node server/server.js              # the app, http://localhost:4173
node --test "tests/**/*.test.js"   # 58 tests
node eval/run-benchmark.js         # fixture benchmark, writes eval/results/latest.json
bash demo.sh                       # tests, one full fixture run through the real API, benchmark
node eval/generate-decision-fixtures.js   # regenerate the synthetic decision fixtures
```

Node 18 or newer. Nothing to install. Mock mode needs no keys and makes no network requests. Live and decision mode configuration is in `.env.example`; the server reads real environment variables, not the `.env.example` file itself.

## 14. Extending it

Adding a fixture decision. Create `data/fixtures/<fixtureId>.json` in the bundle shape (decision, plan, evidence, claims with authored critic objects, criterion scores, sensitivity, expectedVerdictSummary). Every score entry needs at least one claim ID, every claim at least one evidence ID, and criterion weights must sum to 1.0. Give the critic real work: at least one excluded claim, or the integration tests fail. Add the fixture ID to the category map in `fixture-store.js` if it should not land in "other". The picker picks it up from the summaries endpoint with no UI change.

Adding a benchmark case. Author a bundle under `data/benchmark/bundles/`, add the case to `data/benchmark/cases.json` with the expected call, expected band, and rationale written before running it, then run the benchmark. If the decision pass needs a recorded response for a new decision ID, regenerate the decision fixtures. Changing an expectation after seeing a failure needs a note in the PLAN.md Build Log explaining why the case, not the system, was wrong.

Adding a criterion or a whole decision shape. Nothing in the engine is criterion-specific. Weights, scores, and the top-two-criteria logic in key claim selection all read from the plan. The one hardcoded spot is the price sensitivity rule, which finds its criterion by testing the criterion ID against `cost|price|compensation|rent|salary`.

Adding a judgment source. Implement `decide(state, questions)` returning `{ answers: { <questionId>: { noul } } }`, pass it as `decisionClient` to `runPipeline`, and set judgment to `jev`. `applyDecision` handles validation, fallback, and the judgment object. A new source name needs one addition: the source detection in `applyDecision` and the `judgmentIsDecision` check in the synthesizer, which decides whether the verdict mode reads `decision`.

Adding a live provider. For the model, any provider that serves an OpenAI-style `POST /chat/completions` with JSON object responses works by setting the three `VERDICT_LLM_*` variables; the request and response shapes the code assumes are in `llm-client.js`. For search, the provider must serve `GET /search?q=` returning `results` or `items` with title, url or link, and snippet or description fields. Anything else means editing `search-client.js`, which is the intended seam.

Adding an API route. Register it in `server/api.js` with the router's `:param` patterns, return the shared error shape `{ error, details }`, and keep scoring out of the handler: routes call the pipeline or the stores, nothing else.

Adding a report section. Build the data in the synthesizer from surviving claims only, give every entry at least one claim ID (`validateVerdict` enforces this for tradeoffs, risks, and what-would-change, and a new field should get the same check), add the claim IDs to the citation ordering in `synthesizeVerdict`, and render it in `verdict-card.js` so the report view and the share page stay identical.

## 15. Known limitations

- Live mode is unverified end to end. The model and search clients assume the request and response shapes documented in Section 14, no provider was available to test against in this environment, and live runs are excluded from the benchmark by design.
- The runtime critic is a structural check, not a semantic one. It verifies that citations resolve, match the claim's option and criterion, are not flagged as contradicted, and are reliable enough on average. It does not verify that a source's text actually states the claim's fact. Fixture bundles carry authored critic results that encode that judgment; live drafts get only the structural check.
- Contradiction detection is narrow. It fires only on an explicit `contradictsClaimId` flag or the literal phrase "contradicts the claim" in an evidence summary or quote. A source that quietly states the opposite fact in other words will not trigger it.
- Downgraded wording is authored, not computed. Partially supported fixture claims ship with their weakened text already in place and a note explaining the narrowing. The runtime path records a generic downgrade note and keeps the original text.
- The synthesis layer is written around a winner and one runner-up. Decisions allow 2 to 3 options, and totals, calls, and win questions all handle three, but tradeoffs, risks, and what-would-change entries only ever compare the top two.
- Confidence band cutoffs (55, 75) and criterion bar color cutoffs (70, 40) come from different documents and were never fitted or validated against outcomes. See `eval/decision-threshold-design.md`.
- Fixture facts are snapshots. Prices, specs, and terms were authored at build time with retrievedAt dates; they go stale, and the report says so. Mock mode will happily produce a confident verdict from old facts, because checking freshness is not part of the pipeline.
- The benchmark is a self-consistency check on 20 authored cases (Section 11). Twenty cases is also too few to tune thresholds on; the design note in `eval/` puts the useful range at 50 to 100 labeled cases.
- One server process holds all active runs in memory. Two POSTs for the same fixture before the first finishes will both start pipelines under the same run ID, and whichever finishes last wins the run file. Completed runs are reused correctly; the race is only in the in-flight window.
- The event pacing constant `EVENT_DELAY_MS` is effectively unused (Section 4). It is exported and referenced by a pacing helper that agents do not receive. Removing it or wiring it through is a small cleanup that has not been done.
