# Verdict

An AI research analyst for everyday decisions.

Verdict takes a real decision (two laptops, two job offers, two apartments, two headphones), runs a small visible team of agents that plan the question, gather cited evidence, try to break the claims, and synthesize a structured verdict: the call, a confidence score from a published rubric, weighted criterion scores, key tradeoffs, risks, and what would change the answer. Every load-bearing claim carries citations a reader can inspect.

Built by Anshuman Singhal as a portfolio project demonstrating the pattern a forward deployed engineer needs in customer settings: decompose before answering, attach claims to sources, separate evidence from judgment with a critic step, score transparently, and measure calibration instead of asserting quality.

For the full picture of how the system works internally (component map, a run traced end to end, the scoring and critic rules in detail, the decision layer, storage, what the tests and benchmark do and do not establish, how to extend it, and the known limitations), read [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it

Requirements: Node 18 or newer. Nothing to install. No API keys, no network access for the demo.

```bash
node server/server.js
```

Then open http://localhost:4173 , pick a fixture decision, and click Research This Decision. You will watch the briefing log fill in as the agents work, then get the full report card.

Other commands:

```bash
node --test "tests/**/*.test.js"   # full test suite (58 tests)
node eval/run-benchmark.js         # fixture benchmark, writes eval/results/latest.json
bash demo.sh                       # tests, one full fixture run, and the benchmark
```

## The four fixture decisions

| Fixture | Decision | The call | Confidence |
|---|---|---|---|
| laptop-m3-vs-xps14 | MacBook Air M3 (16 GB, 512 GB) vs Dell XPS 14 (16 GB, 512 GB) for Penn and AI coursework | MacBook Air M3 | 65 (medium) |
| job-fde-startup-vs-pm-bigco | Forward Deployed Engineer at a Series B startup (SF) vs Associate Product Manager at a large public company (NY) | The FDE offer | 57 (medium) |
| apartment-westphilly-vs-centercity | West Philadelphia at 1150 dollars per month vs Center City at 1475 dollars per month | West Philadelphia | 66 (medium) |
| headphones-xm5-vs-qc-ultra | Sony WH-1000XM5 vs Bose QuietComfort Ultra for study and flights | Sony WH-1000XM5 | 64 (medium) |

Each bundle has evidence on both sides, and each demo gives the critic real work: claims are downgraded to weaker sourced wording in every fixture, and unsupported or contradicted claims are excluded, with the exclusions kept visible in the run record and the evidence drawer.

Share links: every verdict has a permalink of the form http://localhost:4173/share/verdict-run-laptop-m3-vs-xps14 . Run files are local, so a fixture must be run once on a machine before its share link resolves there. Fixture run IDs are stable (run-<fixtureId>), so the laptop link above always resolves after one run. Download Verdict JSON and Print in the share bar cover the cases where a link cannot travel.

## How it works

Pipeline, in order (src/pipeline/run-pipeline.js is the only module that imports the agents):

1. Planner (src/agents/planner.js): turns the decision into sub-questions, 4 to 6 criteria with weights summing to 1.0, and a gather task list.
2. Gatherers (src/agents/gatherer.js): one pass per option, producing EvidenceItems and draft claims. A draft claim with no cited evidence is rejected on the spot.
3. Critic (src/agents/critic.js): checks every claim against its cited evidence using the reliability rubric in PLAN.md Section 4.4. Supported, partially supported (text downgraded to what the source actually says), unsupported, or contradicted. Excluded claims never reach the verdict body.
4. Scoring engine (src/engine/scoring.js): pure deterministic math, no model involved. Weighted total per option is the sum of weight times criterion score.
5. Synthesizer (src/agents/synthesizer.js): selects the key claims, writes tradeoffs, risks, and what-would-change entries from deterministic rules, and assigns citation footnotes in first appearance order. It copies the confidence number from the scoring engine; it never invents one.

### The confidence rubric

Confidence is a property of the evidence and the score gap, not a model's feeling about the answer:

```
raw = 52 + 5*M + 18*(C - 0.5) + 12*(Q - 0.5) - P
confidence = round(raw), clamped to 5 to 95
```

M is the margin between the top two weighted totals. C is the share of claims that survived the critic. Q is the mean reliability of the evidence behind surviving claims. P is a penalty: 6 points per contradicted claim attached to the winning option, 3 per partially supported key claim, capped at 18. Hard caps then apply: a margin under 0.30 caps confidence at 54 (and the call is labeled a near tie), C under 0.60 caps it at 59, and a winning option with no surviving claim on the top criterion caps it at 49. Bands: below 55 is low, 55 to 74 is medium, 75 and above is high.

Worked example, locked by a unit test: the laptop fixture has margin 1.15, C = 11/12, Q = 0.75, P = 3, which lands at confidence 65, band medium. The formula inputs in PLAN.md Section 4.5 (C 0.86, Q 0.78) reproduce the same 65 from the formula alone, and the fixture bundle reproduces 65 from its own authored data.

## Fixture benchmark (all numbers fixture-based)

Twenty cases in data/benchmark/cases.json: the 4 demo fixtures plus 16 variants and new decisions, including 3 authored near ties with expected low confidence and 3 constraint cases where the less obvious option is correct (a cheaper laptop that fails a hard Windows requirement, a lower-paid offer in a required city, a pricier apartment that meets a parking requirement). Expected calls were pre-registered with each case, written from the case's own criteria, weights, constraints, and evidence under the rubric, before the pipeline ran on them. This measures whether the system implements its own stated reasoning faithfully. It does not measure real world predictive accuracy.

Latest results (fixture-based), from eval/results/latest.json:

- Verdict agreement: 100 percent (20 of 20 cases), fixture-based
- Brier-style score: 0.127, fixture-based (lower is better)
- Expected calibration error (ECE): 0.352, fixture-based
- Citation coverage: 1.000, fixture-based
- Confidence band accuracy: 1.000, fixture-based (diagnostic)
- Critic exclusion rate: 0.101, fixture-based (diagnostic)

Read the ECE honestly: agreement on this self-consistent fixture set is perfect while stated confidence sits in the 54 to 76 range, so the ECE mostly records that the rubric is under-confident relative to its own fixture outcomes. The per-bin table on the benchmark dashboard and in the results file shows exactly where. A benchmark the system aces trivially would be a failed benchmark, so the case set includes near ties and constraint upsets by design; the agreement figure should be read together with the case mix, not as a quality claim about real decisions.

Two-mode comparison: the benchmark now runs a second pass per case, with the same mock content and judgment set to jev through the fixture decision client, and reports both modes side by side in eval/results/latest.json (modes.rubric and modes.decision), plus a comparison block with the cross-mode agreement and the list of cases where the two modes differ. Latest decision pass (synthetic recorded responses, not live Jev): agreement 1.000, Brier-style score 0.113, ECE 0.325, citation coverage 1.000, cross-mode agreement 1.000 with no differing cases. Those decision numbers measure the plumbing and the decision rule only: the recorded responses are synthetic, generated from the rubric data by eval/generate-decision-fixtures.js, so decision agreement with the rubric is expected to be high by construction and says nothing about the real Jev model's accuracy. The rubric headline numbers above are unchanged by the second pass.

## Tech stack

- Node 18+ standard library only: http, fs, path, crypto, and the built-in node:test runner. Zero dependencies, no build step, no framework, no database. Runs and verdicts are local JSON files under data/runs/.
- Web app: plain HTML, CSS, and browser JavaScript served by the same server. One VerdictCard component renders both the in-app report and the share page.
- Design: editorial broadsheet per DESIGN.md. Fraunces for display, Inter for UI and body, IBM Plex Mono in support. Paper #FAF8F3, ink #171512, printer-red accent #9E2B1E. Agents work in a ruled briefing log, distinguished typographically, never as chat bubbles.

## Live mode (optional, needs keys)

Mock mode is the default and the demo path: zero keys, zero network, byte-identical verdicts for a given fixture. Live mode swaps only the content source behind the same schemas, pipeline, validators, and scoring engine. It turns on only when all of these are set (see .env.example):

- VERDICT_MODE=live
- VERDICT_LLM_API_KEY, VERDICT_LLM_MODEL, VERDICT_LLM_BASE_URL
- VERDICT_SEARCH_API_KEY, VERDICT_SEARCH_BASE_URL
- VERDICT_PORT (optional, default 4173)

If any is missing, the server logs which one and falls back to mock mode. It never fails to start because live credentials are absent. In mock mode the custom decision form is visible with its demo notice; custom decisions run only in live mode.

Honest data note: fixture facts are authored snapshots from public spec, review, listing, and offer-style sources at build time. Every EvidenceItem carries a retrievedAt date, prices and terms go stale, and the report card disclaimer says so. Fixture facts carry retrievedAt dates so the staleness is visible instead of hidden.

## Decision mode: a System One judgment layer (optional)

Verdict can optionally add a System One decision model as a judgment layer in the synthesizer step. The model is Jev by TypeSafe AI (current version 1.14, model id typesafe/jev-1.14), reached through OpenRouter's Decisions API. Jev returns typed decisions with probabilities and no free text: the caller sends structured state plus typed questions and gets a probability back per question. That shape fits the synthesizer seam, where the open question is not what to write but how to weigh a finished, cited body of evidence.

How mode selection works: set VERDICT_MODE=decision and OPENROUTER_API_KEY. Fixture runs then use mock content with judgment set to jev, and custom runs are allowed like live mode (live content, judgment set to jev). If the key is missing, the server logs that OPENROUTER_API_KEY is missing and falls back to mock mode; it never fails to start. The deterministic rubric remains the default in every other configuration, and it is also the fallback inside a decision run: if the decision model errors, times out, or returns an invalid answer, the run completes on the rubric verdict and the verdict records judgment source rubric with fallback true.

What the decision layer receives and returns: src/decision/decision-layer.js builds a state object from the scored context (decision, options, criteria with weights, rubric weighted totals and margin, criterion scores with rationales, key claims with critic verdicts and scores, and the evidence stats C, Q, and P) and asks one noul question per option (win:<optionId>, whether that option is the best choice), one per criterion (driver:<criterionId>, whether that criterion is the single most important driver), and one evidence question (evidence:strength, whether the surviving evidence is strong enough that the leader still wins under reasonable reweighting). The call is then computed purely from the returned probabilities: the winner is the option with the highest win probability, a gap under 0.05 between the top two is labeled a near tie with the same phrasing the rubric uses, and confidence is the winner probability times 100, rounded and clamped to 5 to 95. Because the call may flip, key claims and evidence stats are recomputed for the new winner with the synthesizer's own helpers, so the verdict stays coherent. Rubric weighted totals and margin are kept as computed. The verdict carries a judgment object with the source (jev or jev-fixture), the model id, the per-option probabilities, the ranked driver probabilities, the evidence strength probability, and the latency when known, and verdict mode reads decision for these runs.

Honest verification note: live Jev calls are NOT verified in this environment, because no API key is available here. The adapter in src/decision/jev-client.js is fixture-tested against recorded responses in the documented API shape: unit tests stub fetch and assert the request URL, method, authorization header, model id, and noul question shape, plus clamping and error handling. The recorded responses used by the fixture client and the benchmark decision pass are synthetic: eval/generate-decision-fixtures.js generates them deterministically from bundle rubric data (softmax over weighted totals, weight times score gap for drivers, a logistic of margin and C for evidence strength), and each generated file says so in its note field. Decision-mode benchmark numbers therefore measure the plumbing and the decision rule only, never Jev's real accuracy.

## What a recruiter should notice

- Separation of concerns: gatherers cannot judge their own claims, the critic cannot add claims or touch scores, the synthesizer cannot invent evidence or set confidence. The scoring engine is a pure function with its own unit tests.
- Citations by construction: a claim enters the verdict only with at least one evidenceId, citation building throws on a dangling ID rather than skipping it, and a test asserts no dangling IDs anywhere in any fixture verdict.
- The critic does visible work: every fixture contains downgraded and excluded claims, the contradicted FDE travel claim is flagged against its own role description, and excluded claims stay inspectable in the evidence drawer.
- Calibration over vibes: confidence comes from a published formula with hard caps, and the benchmark reports ECE by bin, including the uncomfortable parts.
- Determinism: the same fixture produces the same verdict, scores, and confidence on every run, verified by tests T-U3, T-I2, and the benchmark reproduction of all 20 pre-registered confidences.
- Zero-dependency discipline: test T-I8 scans every import in src/, server/, and eval/ against a stdlib allowlist, so the one-command demo cannot break on dependency drift.
- The judgment layer seam: an optional System One decision model (Jev) can replace the call and confidence behind the same synthesizer interface, with typed probability questions in, a probability-derived call out, and the deterministic rubric as the always-available fallback when the model is missing or wrong.

## Project layout

PLAN.md is the build specification and carries the Build Log. DESIGN.md is the visual specification. ARCHITECTURE.md is the deep dive into how the built system works. Source lives in server/ (HTTP and API), src/ (pipeline, agents, engine, stores, live clients), web/ (the app), data/ (fixtures, benchmark cases and bundles, run output), eval/ (metrics and harness), and tests/ (unit and integration, mapped to the test list in PLAN.md Section 9.4).

## Disclaimer

Decision support based on the sources listed. Not professional advice. Prices and terms are snapshots as of the retrievedAt dates shown.
