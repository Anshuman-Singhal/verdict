# Verdict: PLAN.md

Project: Verdict, an AI research analyst for everyday decisions
Owner: Anshuman Singhal
Status: Plan only. No code in this document.
Location of this plan: `~/workspace/goals/fde-job-search/files/portfolio-projects/verdict/PLAN.md`
Future project root: the same `verdict/` folder. All file paths in this plan are relative to that root unless stated otherwise.

---

## 1. Overview, Goals, Non-Goals

### 1.1 One-line description

Verdict takes a real decision a person is facing (two laptops, two job offers, two apartments, two programs), runs a small visible team of agents that plan, gather evidence, check claims against sources, and synthesize a structured verdict with a call, a confidence score, key tradeoffs, and what would change the answer, all with citations, then renders the result as a polished, shareable report card.

### 1.2 The problem it demonstrates

Most AI answer tools give a single fluent paragraph with no visible sourcing, no separation between evidence and judgment, and no way to tell how confident the system should be. Verdict is built to show the opposite pattern, which is the pattern a forward deployed engineer needs in customer settings:

1. Decompose a vague question before answering it.
2. Attach every important claim to a source a reader can inspect.
3. Have a separate critic step try to break the claims, not just generate them.
4. Turn qualitative research into a transparent, reproducible score, so the call can be explained and disputed line by line.
5. Measure accuracy and confidence calibration on a benchmark instead of asserting quality.

### 1.3 Goals

- G1. End-to-end demo with zero API keys and zero network access. A visitor clones the repo, runs one command, opens a browser, picks a fixture decision, watches agents work, and gets a full report card.
- G2. Visible agent pipeline. The web app shows the planner, gatherers, critic, and synthesizer working in sequence, with a live activity feed and per-agent outputs, not a spinner.
- G3. Structured verdict, not prose only. Every run produces a `Verdict` JSON object (schema in Section 3.6) with a call, a confidence score from 0 to 100, weighted criterion scores, tradeoffs, risks, and a "what would change the answer" list.
- G4. Citations by construction. A claim enters the verdict only if it carries at least one `evidenceId`. The report card renders citations as numbered footnotes that resolve to real entries in the evidence bundle.
- G5. Deterministic mock mode. In mock mode the same input always produces the same verdict, the same scores, and the same confidence. Scores come from the rubric in Section 4.5, never from a hidden model call.
- G6. A real eval harness. A benchmark of 20 cases (Section 9) with pre-registered expected calls, run by one command, reporting verdict agreement, a Brier-style calibration score, expected calibration error by confidence bin, and citation coverage. All benchmark numbers are fixture-based and must be labeled as fixture-based wherever they appear in the UI, the README, or a report.
- G7. Shareable output. Every verdict gets a permalink view and a print-friendly card rendered from the verdict JSON alone, so a result can be linked, printed, or saved without re-running the pipeline.
- G8. Live mode behind the same interfaces. Optional real model and real search integrations, enabled only by environment variables (Section 5.3), with no change to schemas, API shapes, or UI components.
- G9. Portfolio-grade presentation. The report card and the live run view should look designed, not generated: consistent type scale, a restrained color system, and a clear visual hierarchy defined in Section 7.4.

### 1.4 Non-goals

- NG1. Not a general chatbot. No open-ended conversation, no follow-up chat thread in v1. The user submits one decision and gets one verdict.
- NG2. Not a real-time price or listing tracker. Fixture prices and specs are snapshots with a stated `retrievedAt` date. Live mode may refresh them, but Verdict does not monitor or alert.
- NG3. Not financial, medical, legal, or admissions advice. Verdict structures tradeoffs for everyday consumer and career choices. Every report card carries the disclaimer field from the verdict schema: this is decision support, not professional advice.
- NG4. No user accounts, no login, no database server, no cloud deployment in v1. Runs are stored as local JSON files (Section 2.4).
- NG5. No scraping at scale and no bypassing paywalls or site terms. Live gatherers use an official search API only (Section 5.3).
- NG6. No claim of real-world predictive accuracy. The benchmark measures agreement with pre-registered expected calls on fixture cases. It does not prove the system is right about real decisions, and no copy in the app may suggest otherwise.
- NG7. No build pipeline, no framework, no package installs. Enforced by the stack constraints in Section 5.4 and Section 10.

### 1.5 Success criteria for the finished build

1. `node server/server.js` from the project root starts the app and prints a local URL.
2. Opening that URL, choosing any fixture, and clicking Run produces a live agent feed followed by a complete report card, with the network cable effectively unplugged (no external requests in mock mode).
3. `node eval/run-benchmark.js` prints the four metrics from G6 and writes `eval/results/latest.json`.
4. `node --test tests/` passes every test listed in Section 9.4.
5. A shared permalink opened in a fresh browser tab renders the same report card from stored verdict JSON.

---

## 2. Architecture

### 2.1 Components and responsibilities

| Component | File or folder | Responsibility | Must not do |
|---|---|---|---|
| Web server | `server/server.js` | Serve static web files, implement the API in Section 6, own the run lifecycle, persist runs and verdicts as JSON files. Node stdlib `http`, `fs`, `path`, `url`, `crypto` only. | Business logic. It calls the pipeline, it does not score anything itself. |
| Pipeline orchestrator | `src/pipeline/run-pipeline.js` | Run agents in order, emit activity events, enforce step timeouts in live mode, assemble the final verdict, hand it to the run store. | Rendering, HTTP handling. |
| Planner agent | `src/agents/planner.js` | Turn a `Decision` into a `Plan`: sub-questions, criteria with weights, and a gather task list per option. | Gathering evidence or scoring. |
| Gatherer agents | `src/agents/gatherer.js` | Execute gather tasks, produce `EvidenceItem` records and draft `Claim` records. One gatherer instance per option, run in sequence in mock mode and in parallel in live mode. | Judging its own claims. |
| Critic agent | `src/agents/critic.js` | Check every draft claim against its cited evidence, assign a critic verdict per claim, drop or downgrade unsupported claims, record flags. | Adding new claims or changing scores directly. |
| Synthesizer agent | `src/agents/synthesizer.js` | Take surviving claims and criterion scores, call the scoring engine, write tradeoffs, risks, and what-would-change items, produce the final `Verdict`. | Inventing evidence. It may only cite claim IDs it was given. |
| Scoring and verdict engine | `src/engine/scoring.js` | Pure deterministic math from Section 4.5: weighted totals, margin, confidence, call selection, caps and tie handling. No I/O, no randomness, no clock. | Calling agents or models. |
| Evidence store | `src/store/evidence-store.js` | In-memory store keyed by decision ID, backed by fixture JSON files and run JSON files. Provides lookup by evidence ID and by claim ID for citation rendering. | Mutating evidence after the critic step. |
| Run store | `src/store/run-store.js` | Persist each run (decision, plan, events log, verdict) to `data/runs/<runId>.json`, load by ID for permalink and polling endpoints. | Scoring or agent work. |
| Eval harness | `eval/run-benchmark.js`, `eval/metrics.js` | Load benchmark cases, run the pipeline in mock mode per case, compare calls, compute the metrics in Section 9.3, write results JSON. | Sharing code paths that let benchmark answers leak into the pipeline. The pipeline never reads benchmark files. |
| Web app | `web/` | Intake form, fixture picker, live run view, report card, benchmark dashboard, share view. Plain HTML, CSS, and browser JavaScript. No framework, no bundler. | Recomputing scores. The browser displays server-computed numbers only. |
| Fixtures | `data/fixtures/` | Three to four fully worked decisions with complete evidence bundles (Section 8). The default data source for mock mode. | Depending on any external file or URL being reachable. URLs inside fixtures are citation metadata only. |

### 2.2 Text diagram

```
  Browser (web/)
  ----------------------------------------------------------------
  Intake view  ->  Live run view  ->  Report card  ->  Share view
       |                 ^                    |              |
       | POST decision   | poll events        | GET verdict  | GET verdict by id
       v                 |                    v              v
  ----------------------------------------------------------------
  Web server (server/server.js, Node stdlib http)
       |  /api/* routes (Section 6)        | static files from web/
       v
  Pipeline orchestrator (src/pipeline/run-pipeline.js)
       |
       |  1. plan        +-----------------------------+
       +---------------> | Planner (src/agents/)       |
       |                 +-----------------------------+
       |  2. gather      +-----------------------------+
       +---------------> | Gatherer x N options        | --+
       |                 +-----------------------------+   |
       |  3. critique    +-----------------------------+   | writes
       +---------------> | Critic                      |   v
       |                 +-----------------------------+  Evidence store
       |  4. score       +-----------------------------+  (src/store/)
       +---------------> | Scoring engine (pure math)  |
       |                 +-----------------------------+
       |  5. synthesize  +-----------------------------+
       +---------------> | Synthesizer                 |
       |                 +-----------------------------+
       v
  Run store (data/runs/<runId>.json)  ->  Verdict JSON  ->  Browser

  Eval harness (eval/run-benchmark.js)
       |  loads data/benchmark/cases.json (20 cases)
       +--> calls the same pipeline in mock mode
       +--> metrics.js compares call vs expected call
       +--> writes eval/results/latest.json -> Benchmark dashboard
```

### 2.3 Data flow, in words

1. The browser sends a `Decision` (either a fixture ID or a custom decision built by the intake form) to `POST /api/runs`.
2. The server creates a run record with status `queued`, returns a `runId`, and starts the orchestrator.
3. The orchestrator appends an activity event for every agent action (Section 6.4). The browser polls for events and renders the live feed.
4. Agents read and write only through the evidence store and the run context object defined in Section 4.1.
5. The scoring engine runs between the critic and the synthesizer. The synthesizer receives scores, it does not create them.
6. The orchestrator writes the finished run to `data/runs/<runId>.json`, sets status `complete`, and the browser fetches the verdict and renders the report card.
7. The share view later loads the same verdict JSON by ID and renders the identical card without re-running anything.

### 2.4 Storage model

- No database. Three kinds of JSON on disk:
  - `data/fixtures/<fixtureId>.json`: authored fixture bundles (decision, plan, evidence, claims, criterion scores).
  - `data/benchmark/cases.json`: the 20 benchmark cases.
  - `data/runs/<runId>.json`: one file per executed run, created at runtime, safe to delete.
- In-memory state lives only for in-progress runs (event buffer and status). Anything a permalink needs must be in the run file, because the server may restart.
- IDs: fixtures use stable slugs (`laptop-m3-vs-xps14`). Runs and verdicts use `crypto.randomUUID()` in live runs, and a deterministic ID in mock fixture runs: `run-<fixtureId>` so permalinks for the demo fixtures are stable and predictable.

### 2.5 Determinism rules

- Mock mode: no `Math.random()`, no `Date.now()` inside scoring or agent logic. Timestamps that appear in output come from the fixture file or from the run record envelope, never from inside the scoring engine.
- The scoring engine is a pure function: identical inputs produce identical outputs, verified by test T-U3 in Section 9.4.
- Live mode may be non-deterministic at the gathering step, but once evidence and claim scores exist, scoring and synthesis formatting follow the same deterministic path.

---

## 3. Data Model

All schemas below are exact. Field names, nesting, and enum values are normative: the builder implements these shapes and the validators in `src/engine/validate.js` enforce them. Types are written in comments inside the JSON examples. Optional fields are marked `(optional)`.

### 3.1 Decision

The input. Created by the intake form or loaded from a fixture.

```json
{
  "id": "string, slug or uuid",
  "title": "string, short label, example: Which laptop for Penn and AI coursework?",
  "question": "string, the full decision question in the user's words",
  "context": "string, background: who is deciding, constraints in prose",
  "options": [
    {
      "id": "string, slug, unique within the decision",
      "name": "string, display name",
      "description": "string, one or two sentences",
      "headlineFacts": ["string, known starting facts supplied by the user"]
    }
  ],
  "criteriaHints": ["string, optional user-suggested criteria names, planner may adopt or rename"],
  "constraints": {
    "budgetUsd": "number or null",
    "deadline": "string ISO date or null",
    "location": "string or null",
    "hardRequirements": ["string"]
  },
  "createdAt": "string ISO 8601 timestamp",
  "mode": "mock | live, the mode requested for this run"
}
```

Rules: `options` has 2 to 3 entries in v1. Option IDs are referenced by every other schema, so they must never be renamed mid-run.

### 3.2 Plan (planner output, internal but persisted in the run file)

```json
{
  "decisionId": "string",
  "subQuestions": [
    { "id": "string, sq1, sq2, ...", "text": "string", "optionIds": ["string"] }
  ],
  "criteria": [
    {
      "id": "string, slug, example: total-cost",
      "name": "string, display name",
      "description": "string, what good looks like on this criterion",
      "weight": "number, 0 to 1, all criteria weights sum to exactly 1.0"
    }
  ],
  "gatherTasks": [
    {
      "id": "string, gt1, gt2, ...",
      "optionId": "string",
      "criterionId": "string",
      "subQuestionId": "string",
      "task": "string, what to find, example: Find the as-configured price with 16 GB RAM and 512 GB storage"
    }
  ]
}
```

Rules: 4 to 6 criteria per decision. Weights are set by the planner (in mock mode they come from the fixture) and are shown on the report card, so a reader can dispute the weighting itself.

### 3.3 EvidenceItem

One sourced fact. The atomic unit of citation.

```json
{
  "id": "string, ev-<option slug>-<nnn>, unique within the decision",
  "decisionId": "string",
  "optionId": "string",
  "criterionId": "string",
  "source": {
    "title": "string, page or document title",
    "publisher": "string, example: manufacturer spec page, retailer listing, employer offer letter, listing site",
    "url": "string, canonical URL, metadata only in mock mode",
    "retrievedAt": "string ISO date, the snapshot date for fixture data",
    "sourceType": "spec | review | listing | offer-document | official-page | dataset | article"
  },
  "quote": "string, the supporting excerpt or data line, kept short",
  "summary": "string, one sentence restating the fact in plain language",
  "stance": "supports | opposes | neutral, stance toward the option on this criterion",
  "reliability": "number, 0 to 1, source quality score assigned by the rubric in Section 4.4",
  "rawValue": "string or number or null, optional, the comparable value when one exists, example: 1499 or 14.5"
}
```

Rules: every EvidenceItem belongs to exactly one option and one criterion. Fixture bundles must contain evidence for and against each option (see Section 8), never only favorable items.

### 3.4 Claim

A single assertable statement derived from evidence, after critic review.

```json
{
  "id": "string, cl-<nnn>, unique within the decision",
  "decisionId": "string",
  "optionId": "string",
  "criterionId": "string",
  "text": "string, one sentence, falsifiable, no compound claims",
  "evidenceIds": ["string, at least 1, every id must resolve in the evidence store"],
  "importance": "high | medium | low",
  "critic": {
    "verdict": "supported | partially_supported | unsupported | contradicted",
    "score": "number, 0 to 1, critic confidence that the evidence backs the text as written",
    "notes": "string, what the critic checked, and what it changed if anything",
    "downgrade": "string or null, if the claim text was weakened by the critic, the reason"
  }
}
```

Rules: claims with critic verdict `unsupported` or `contradicted` are excluded from synthesis and from the report card body, but they are counted and listed in the run detail view, so the critic's work is visible. `partially_supported` claims may be used only with their downgraded wording.

### 3.5 CriterionScore

The scored judgment per criterion, produced with the synthesizer step using surviving claims.

```json
{
  "criterionId": "string",
  "criterionName": "string",
  "weight": "number, copied from the Plan, must match",
  "scores": [
    {
      "optionId": "string",
      "score": "number, 0 to 10, one decimal place allowed",
      "rationale": "string, two sentences maximum, grounded in claims",
      "claimIds": ["string, at least 1, claims that justify this score"]
    }
  ]
}
```

Rules: every option gets a score on every criterion. A score with no claim IDs is invalid and fails validation.

### 3.6 Verdict

The final output object. This is what the report card renders and what a permalink returns.

```json
{
  "id": "string, verdict-<runId>",
  "runId": "string",
  "decisionId": "string",
  "decisionTitle": "string",
  "call": {
    "optionId": "string, the recommended option",
    "optionName": "string",
    "label": "string, headline wording, example: Go with the MacBook Air M3 (16 GB, 512 GB)",
    "isTie": "boolean, true when the margin rule in Section 4.5 declares a near-tie"
  },
  "confidence": "integer, 5 to 95, computed by Section 4.5, never hand-set in mock mode",
  "confidenceBand": "low | medium | high, derived: below 55 low, 55 to 74 medium, 75 and above high",
  "weightedTotals": [
    { "optionId": "string", "optionName": "string", "total": "number, 0 to 10, two decimals" }
  ],
  "margin": "number, top total minus second total, two decimals",
  "criterionScores": ["CriterionScore objects, Section 3.5"],
  "keyClaims": ["string, claim IDs, the 3 to 5 claims that most drove the call, in impact order"],
  "keyTradeoffs": [
    { "text": "string", "favorsOptionId": "string", "claimIds": ["string"] }
  ],
  "risks": [
    { "text": "string", "optionId": "string, the option the risk attaches to", "claimIds": ["string"] }
  ],
  "whatWouldChange": [
    { "text": "string, a concrete condition, example: If the XPS 14 drops below 1300 dollars in a sale, the cost gap closes and the call flips", "claimIds": ["string"] }
  ],
  "criticSummary": {
    "claimsChecked": "integer",
    "supported": "integer",
    "partiallySupported": "integer",
    "unsupported": "integer",
    "contradicted": "integer",
    "citationCoverage": "number, 0 to 1, defined in Section 9.3"
  },
  "citations": [
    {
      "marker": "integer, 1-based footnote number in display order",
      "evidenceId": "string",
      "claimIds": ["string, claims that cite this evidence"],
      "sourceTitle": "string",
      "publisher": "string",
      "url": "string"
    }
  ],
  "mode": "mock | live",
  "isFixtureBased": "boolean, true for every mock-mode verdict",
  "generatedAt": "string ISO 8601 timestamp, set by the run envelope, not by the scoring engine",
  "disclaimer": "string, fixed text: Decision support based on the sources listed. Not professional advice. Prices and terms are snapshots as of the retrievedAt dates shown."
}
```

### 3.7 BenchmarkCase

One eval case. The full set lives in `data/benchmark/cases.json` as `{ "cases": [ ... ] }`.

```json
{
  "id": "string, bench-<nnn>",
  "category": "laptop | job-offer | apartment | headphones | program | other",
  "fixtureRef": "string or null, fixture ID when the case reuses a fixture decision, else null",
  "decision": "Decision object, Section 3.1, embedded in full when fixtureRef is null",
  "bundleRef": "string, path to the evidence bundle JSON the mock pipeline runs against",
  "expectedCallOptionId": "string, the pre-registered correct call",
  "expectedConfidenceBand": "low | medium | high",
  "rationaleForExpected": "string, why this call is expected, written before the pipeline output is seen",
  "outcomeDefinition": "string, how known-good was defined for this case, see Section 9.2",
  "isFixtureBased": true
}
```

Rule: `expectedCallOptionId`, `expectedConfidenceBand`, and `rationaleForExpected` are authored with the case and committed before the benchmark is run against it. Changing an expectation after seeing a failure requires a note in the Build Log (Section 13) explaining why the case, not the system, was wrong.

### 3.8 Run record and activity event

Run record, persisted to `data/runs/<runId>.json`:

```json
{
  "runId": "string",
  "status": "queued | running | complete | failed",
  "decision": "Decision object",
  "plan": "Plan object or null",
  "events": ["ActivityEvent objects"],
  "verdict": "Verdict object or null",
  "error": "string or null",
  "startedAt": "string ISO 8601",
  "finishedAt": "string ISO 8601 or null"
}
```

ActivityEvent, the unit of the live feed and the polling API:

```json
{
  "seq": "integer, 1-based, strictly increasing within a run",
  "runId": "string",
  "agent": "planner | gatherer | critic | scoring | synthesizer | system",
  "type": "start | progress | finding | flag | score | complete | error",
  "message": "string, human-readable, example: Critic flagged claim cl-014 as unsupported: no cited source states battery life under load",
  "payload": "object or null, optional structured detail such as an evidence ID, claim ID, or partial score",
  "at": "string ISO 8601 timestamp"
}
```

---

## 4. Agent Protocol

### 4.1 Shared run context

Every agent receives and returns plain JSON-compatible objects. The orchestrator holds one context object per run:

```json
{
  "runId": "string",
  "mode": "mock | live",
  "decision": "Decision",
  "plan": "Plan or null",
  "evidence": ["EvidenceItem"],
  "claims": ["Claim, draft first, critic-annotated later"],
  "criterionScores": ["CriterionScore"],
  "events": ["ActivityEvent, append-only, via emitEvent()"]
}
```

Function contract for every agent module: export one async function with the signature `run(ctx, emitEvent)` that mutates only its own section of `ctx`, appends events through `emitEvent`, and returns `ctx`. Agents never import each other. Only `run-pipeline.js` imports agents, in this order: planner, gatherer, critic, scoring engine, synthesizer.

Named functions the builder must implement:

- `src/agents/planner.js`: `planDecision(ctx, emitEvent)`
- `src/agents/gatherer.js`: `gatherForOption(ctx, optionId, emitEvent)` and `gatherEvidence(ctx, emitEvent)` (the second loops the first over options)
- `src/agents/critic.js`: `critiqueClaims(ctx, emitEvent)` and its helper `checkClaim(claim, evidenceById)`
- `src/agents/synthesizer.js`: `synthesizeVerdict(ctx, scoringResult, emitEvent)`
- `src/engine/scoring.js`: `scoreOptions(criterionScores)`, `computeConfidence(inputs)`, `selectCall(weightedTotals)`
- `src/engine/citations.js`: `buildCitationList(claims, evidenceById)` and `nextMarker()`
- `src/engine/validate.js`: `validateDecision(x)`, `validateVerdict(x)`, `validateClaim(x)`, each returning `{ ok: boolean, errors: [string] }`

### 4.2 Step-by-step flow

Step 0, Intake validation (server). `validateDecision` runs. Missing title, fewer than 2 options, or duplicate option IDs returns HTTP 400 with the validator errors. No run is created for an invalid decision.

Step 1, Plan (planner). Consumes: `Decision`. Produces: `Plan` in ctx, plus one `start` event, one `progress` event per criterion created, and a `complete` event listing the sub-question count. In mock mode the planner loads the plan stored in the fixture bundle. In live mode the planner prompts the model with the decision and the Plan schema, then validates the returned JSON with a Plan validator (same shape rules as Section 3.2, weights renormalized to sum to 1.0 only if the raw sum is within 0.05 of 1.0, otherwise the run fails with a clear error).

Step 2, Gather (one gatherer per option). Consumes: `Plan.gatherTasks` for its option. Produces: `EvidenceItem` records appended to ctx.evidence, and draft `Claim` records (critic field set to null at this stage) appended to ctx.claims. Emits one `finding` event per evidence item added, with the evidence ID in the payload. Mock mode: the gatherer loads the fixture bundle slice for its option and replays it task by task, emitting events in bundle order with a small fixed delay (Section 6.4) so the feed reads as work happening. Live mode: the gatherer calls the search provider per task, fetches top results, and asks the model to extract EvidenceItems and draft claims in schema shape, then validates each item and drops invalid ones with a `flag` event.

Step 3, Critique (critic). Consumes: all draft claims plus the evidence store. Produces: the same claims with the `critic` object filled in, following Section 4.4. Emits one event per claim checked: `finding` for supported, `flag` for partially supported, unsupported, or contradicted, with the claim ID in the payload. After this step, unsupported and contradicted claims are marked excluded. Nothing downstream may cite an excluded claim.

Step 4, Score (scoring engine, not an agent). Consumes: criterion scores derived from surviving claims. How scores are derived differs by mode: in mock mode the fixture bundle contains authored `CriterionScore` objects whose `claimIds` reference fixture claims; the orchestrator loads them after the critic step and drops any score whose supporting claims were all excluded, replacing it with a recomputed neutral score of 5.0 and a `flag` event (this path should not trigger for the shipped fixtures, and a test asserts it does not). In live mode the synthesizer model proposes scores with claim IDs and the engine validates them. Produces: `scoringResult` (Section 4.5) via the pure functions in `scoring.js`. Emits one `score` event per criterion and one for the final totals.

Step 5, Synthesize (synthesizer). Consumes: `scoringResult`, surviving claims, critic summary counts. Produces: the `Verdict` object. It selects `keyClaims` (the surviving high-importance claims attached to the winning option on the two highest-weight criteria, plus the strongest surviving claim for the runner-up), writes `keyTradeoffs` (one entry per criterion where the runner-up beats the winner), `risks` (from surviving claims with stance `opposes` against the winning option), and `whatWouldChange` (from the sensitivity rules in Section 4.6). It calls `buildCitationList` to assign footnote markers. It never writes a confidence number: it copies `confidence` and `confidenceBand` from `scoringResult`.

Step 6, Persist and publish (orchestrator). Validates the verdict with `validateVerdict`. On success, writes the run file, sets status `complete`, emits a final `complete` event containing the verdict ID. On validation failure, sets status `failed`, stores the error list, and emits an `error` event. The UI must render the failure state honestly rather than a partial card.

### 4.3 How citations attach to claims

1. A claim is born with `evidenceIds` in the gather step. A draft claim with an empty `evidenceIds` array is rejected by the gatherer itself and never reaches the critic.
2. The critic verifies that each cited EvidenceItem actually supports the claim text: the item's `criterionId` and `optionId` must match the claim, and the item's quote or summary must contain the fact the claim asserts. In mock mode this check is encoded in the fixture: each claim carries the critic result that the authored check produces, and `checkClaim` in live mode implements the same rules with model assistance plus the deterministic ID, option, and criterion matching checks.
3. The synthesizer cites claims, never evidence directly. Report text references claims; the renderer resolves claim to evidence to source.
4. `buildCitationList(claims, evidenceById)` walks the verdict in display order (call label, key claims, tradeoffs, risks, what-would-change), collects evidence IDs in first-appearance order, and assigns markers 1, 2, 3, and so on. The same evidence cited by three claims gets one marker and one footnote entry listing all three claim IDs.
5. The report card renders a marker as a superscript number after the sentence it supports. Clicking or tapping a marker highlights the footnote and the evidence drawer entry. A sentence in the verdict body with no marker is a rendering bug: test T-I4 (Section 9.4) checks that every tradeoff, risk, and what-would-change entry carries at least one claim ID and therefore at least one marker.

### 4.4 Reliability and critic scoring rubric

Evidence `reliability` (0 to 1) is assigned from source type, identically in mock fixtures and live mode:

| Source type | Base reliability |
|---|---|
| Official spec page or offer document | 0.90 |
| Established review outlet with named testing methodology | 0.80 |
| Retailer or listing site (facts only, not opinions) | 0.70 |
| Reputable article or dataset | 0.65 |
| Forum, social post, or unattributed roundup | 0.40 |

Adjustments: minus 0.10 if the item is older than 18 months relative to `retrievedAt` context for fast-moving categories (laptops, headphones), minus 0.10 if the quote is a paraphrase rather than a direct excerpt or data line. Floor 0.10, ceiling 0.95.

Critic `score` (0 to 1) per claim: start at the mean reliability of its cited evidence. Set verdict `supported` if score is 0.65 or above and at least one cited item directly states the asserted fact. Set `partially_supported` if score is 0.45 to 0.64, or if the evidence supports a weaker version of the claim (the critic then records the weakened wording in `downgrade` and the claim text is replaced by that wording). Set `unsupported` if no cited item states the fact, regardless of score. Set `contradicted` if any cited or same-criterion item states the opposite fact.

### 4.5 Scoring and confidence: the deterministic rubric

This math is the whole verdict engine. It is intentionally simple, fully inspectable, and identical in mock and live mode once criterion scores exist.

Inputs: for each criterion `i`, a weight `w_i` (from the Plan, weights sum to 1.0) and a score `s_i_o` from 0 to 10 for each option `o` (from CriterionScore objects).

Weighted total per option:

```
T_o = sum over i of ( w_i * s_i_o )
```

`T_o` is between 0 and 10. Round to two decimals for display; keep full precision internally until the final rounding.

Call selection (`selectCall`):

1. Sort options by `T_o` descending. The top option is the call.
2. Margin `M = T_top - T_second`, between 0 and 10.
3. Near-tie rule: if `M` is below 0.30, set `call.isTie` to true and the label must say so, using the wording pattern "Near tie: slight edge to (option name)". The call still names the top option so the benchmark stays scoreable.

Confidence (`computeConfidence`), integer from 5 to 95:

Inputs beyond the margin:

- `C`, citation-backed claim ratio: surviving claims (supported or partially supported) divided by all claims checked by the critic. Between 0 and 1.
- `Q`, source quality: mean `reliability` across all evidence cited by surviving claims. Between 0 and 1.
- `P`, critic penalty: 6 points per contradicted claim attached to the winning option that had to be excluded, plus 3 points per partially supported claim among the key claims, capped at a total penalty of 18.

Formula, in plain steps:

```
raw = 52 + (5 * M) + (18 * (C - 0.5)) + (12 * (Q - 0.5)) - P
confidence = round(raw), then clamp to the range 5 to 95
```

Caps applied after clamping, in this order:

1. If `M` is below 0.30 (near tie), confidence is capped at 54.
2. If `C` is below 0.60, confidence is capped at 59. A verdict built on mostly unchecked claims may not present as confident.
3. If the winning option has zero surviving claims on the highest-weight criterion, confidence is capped at 49 and the synthesizer must add a risk entry saying so.

Confidence band: below 55 is `low`, 55 to 74 is `medium`, 75 and above is `high`.

Worked example (from the laptop fixture, Section 8.1): margin 1.15, C = 0.86, Q = 0.78, P = 3. Raw = 52 + 5.75 + 6.48 + 3.36 - 3 = 64.59, rounds to 65, no cap applies, band `medium`. The builder must reproduce this number from the fixture data in test T-U4; if the test and this paragraph disagree, the fixture data and the formula win and this paragraph gets corrected in the Build Log.

Design intent, stated plainly for the README: confidence grows mainly with margin and with how much of the claim set survived sourced checking. It is a property of the evidence and the score gap, not a model's feeling about the answer.

### 4.6 What-would-change generation rules

The synthesizer produces 2 to 4 entries, each tied to claim IDs, from these deterministic templates applied to the scored data:

1. Price or terms sensitivity: if a single numeric criterion (cost, salary, rent) accounts for at least half the margin, state the numeric change in the runner-up that would erase the margin, computed by re-running `scoreOptions` with that criterion score adjusted. In mock mode the fixture precomputes the threshold value and stores it in the bundle under `sensitivity` so the text and the math match exactly.
2. Weight sensitivity: if swapping the top two criterion weights flips the call (checked by re-running `scoreOptions` with swapped weights), state that a user who weights those two criteria the other way should pick the other option.
3. Evidence sensitivity: if the winning option's key claim on the top criterion is only partially supported, state that confirming or refuting that claim with a stronger source would move the call.
4. Constraint sensitivity: if a hard requirement in `Decision.constraints` is met by only one option, state that removing or changing that requirement reopens the decision.

If no rule fires, the list contains one honest entry: "No single factor within a plausible range flips this call; the margin comes from several small advantages." That entry cites the top key claim.

---

## 5. Mock vs Live Modes

This follows the "fate" portfolio pattern: a deterministic fixture mode is the default and the demo path; real integrations are optional, sit behind the same interfaces, and are never required.

### 5.1 Mock mode (default)

- Trigger: `VERDICT_MODE` unset or set to `mock`.
- Data source: `data/fixtures/` bundles and `data/benchmark/bundles/` for eval cases.
- Behavior: planner, gatherers, critic, and synthesizer load authored bundle content and replay it through the exact same pipeline steps, event shapes, validators, and scoring engine as live mode. Only the content source differs.
- Guarantees: zero API keys, zero network requests, byte-identical verdict JSON for a given fixture across runs (excluding the run envelope timestamps `startedAt`, `finishedAt`, and event `at` fields).
- Every mock verdict carries `"isFixtureBased": true` and the UI shows a visible "Fixture demo" badge on the report card and the benchmark dashboard.

### 5.2 What a fixture bundle contains

One JSON file per fixture, shape:

```json
{
  "fixtureId": "string",
  "decision": "Decision object",
  "plan": "Plan object",
  "evidence": ["EvidenceItem objects, complete bundle"],
  "claims": ["Claim objects with critic objects already filled by the authored check"],
  "criterionScores": ["CriterionScore objects"],
  "sensitivity": { "priceFlipThresholdUsd": "number or null", "notes": "string" },
  "expectedVerdictSummary": { "callOptionId": "string", "confidence": "integer, the value the rubric must reproduce" }
}
```

The `expectedVerdictSummary` is a build-time cross-check only. The pipeline never reads it; test T-I2 compares pipeline output against it.

### 5.3 Live mode (optional)

Enabled only when all of the following environment variables are set. If any is missing, the server logs which one is missing at startup and falls back to mock mode. The server never fails to start because live credentials are absent.

| Variable | Meaning |
|---|---|
| `VERDICT_MODE` | Set to `live` to request live mode. |
| `VERDICT_LLM_API_KEY` | API key for the language model provider. |
| `VERDICT_LLM_MODEL` | Model identifier string for planner, extraction, critic, and synthesis calls. |
| `VERDICT_LLM_BASE_URL` | Provider base URL. Read from env only, never hardcoded to a guessed endpoint. |
| `VERDICT_SEARCH_API_KEY` | API key for the search provider used by gatherers. |
| `VERDICT_SEARCH_BASE_URL` | Search provider base URL. Read from env only. |
| `VERDICT_PORT` | Optional. Port for the server in either mode. Default 4173. |

Live implementation notes for the builder:

- Live code lives in `src/live/` (`llm-client.js`, `search-client.js`) using Node stdlib `https` or global `fetch` (Node 18 plus). No SDK packages.
- Agent modules branch on `ctx.mode` at exactly one point: where bundle content would be loaded, live mode calls the clients in `src/live/` instead. All downstream steps (validation, critic rules for ID and criterion matching, scoring, citation building) are shared and unchanged.
- Every live model response must parse as JSON matching the target schema and pass the same validator as fixture content. On two consecutive validation failures for a step, the run ends as `failed` with the validator errors in the run record. There is no silent free-text fallback.
- Live verdicts carry `"isFixtureBased": false` and the report card badge reads "Live run". Live runs are excluded from the benchmark. The benchmark always runs in mock mode.

Addendum (2026-10-20): a third server mode, decision, exists alongside mock and live. VERDICT_MODE=decision with OPENROUTER_API_KEY set enables it; a missing key logs what is missing and falls back to mock. In decision mode the content source is unchanged (mock for fixture runs, live for custom runs), and an optional Jev decision model judgment layer runs in the synthesizer step under judgment "jev". The deterministic rubric remains the default and the fallback. Full detail is in the Build Log entry for 2026-10-20 below and in the README section "Decision mode: a System One judgment layer (optional)".

### 5.4 Stack choice and justification

Stack: Node 18 or newer, standard library only, for both the server and the pipeline. The web app is static HTML, CSS, and browser JavaScript served by that server.

Justification, briefly:

1. One language end to end. The pipeline, the server, the eval harness, and the browser code are all JavaScript, so JSON schemas move between layers with no serialization boundary or second runtime.
2. Node stdlib covers everything needed: `http` for the server, `fs` and `path` for JSON storage, `crypto` for IDs, and the built-in `node:test` runner for tests. Zero installs means the demo cannot break on dependency drift.
3. It matches the sibling portfolio projects' pattern of a single documented local command, keeping the whole portfolio consistent for a reviewer.

One command to run: `node server/server.js`, then open `http://localhost:4173`. One command to evaluate: `node eval/run-benchmark.js`. One command to test: `node --test tests/`.

Explicitly excluded: npm dependencies, bundlers, transpilers, CSS frameworks, frontend frameworks, databases, and any hosted service for the demo path.

---

## 6. API Surface

All API routes are implemented in `server/server.js` with a tiny hand-written router in `server/router.js`. Request and response bodies are JSON unless noted. Errors use the shape `{ "error": "string", "details": ["string"] }`.

### 6.1 Endpoints

| Method and path | Request | Response |
|---|---|---|
| `GET /` | none | `web/index.html` (intake view shell) |
| `GET /app/<file>` | none | Static files from `web/` (CSS, browser JS). The server must reject path traversal outside `web/`. |
| `GET /share/<verdictId>` | none | `web/share.html`, which loads the verdict by ID from the API and renders the card. |
| `GET /api/health` | none | `200 { "ok": true, "mode": "mock or live", "fixtures": integer }` |
| `GET /api/fixtures` | none | `200 { "fixtures": [ { "id": "string", "title": "string", "question": "string", "optionNames": ["string"], "category": "string" } ] }` Summaries only, not full bundles. |
| `GET /api/fixtures/<fixtureId>` | none | `200 { "decision": Decision }` or `404` |
| `POST /api/runs` | `{ "fixtureId": "string or null", "decision": "Decision object or null" }` Exactly one of the two must be non-null. | `201 { "runId": "string", "status": "queued" }`, or `400` with validator details |
| `GET /api/runs/<runId>` | none | `200` Run record (Section 3.8), with `verdict` null until complete. `404` for unknown ID. |
| `GET /api/runs/<runId>/events?since=<seq>` | Query param `since`, integer, default 0 | `200 { "events": ["ActivityEvent with seq greater than since"], "status": "run status", "lastSeq": integer }` This is the polling endpoint for the live feed. |
| `GET /api/runs/<runId>/verdict` | none | `200` Verdict object when status is complete. `409 { "error": "run not complete", "details": ["status is running"] }` otherwise. |
| `GET /api/verdicts/<verdictId>` | none | `200` Verdict object loaded from the run store. Backs the share view. `404` for unknown ID. |
| `GET /api/benchmark/latest` | none | `200` contents of `eval/results/latest.json`, or `404 { "error": "benchmark not run yet" }` if the file does not exist. Response includes `"isFixtureBased": true`. |
| `POST /api/benchmark/run` | empty body | `202 { "status": "started" }`, runs the harness in-process in mock mode, then `GET /api/benchmark/latest` returns fresh results. Intended for the dashboard refresh button. Must refuse with `409` while another benchmark run is in progress. |

### 6.2 Run lifecycle

States: `queued` to `running` to `complete` or `failed`. The server starts the pipeline asynchronously after responding to `POST /api/runs`, so the POST never blocks on agent work. In mock mode a fixture run still walks every step and emits every event; total wall time target is 4 to 8 seconds so the feed is watchable but not tedious.

### 6.3 IDs over the API

- Fixture run: `runId` is `run-<fixtureId>` on first run. If a run file with that ID already exists and is complete, `POST /api/runs` returns the existing run with status `complete` and a field `"reused": true`, and the UI jumps straight to replaying its recorded events (Section 7.3) rather than recomputing. This keeps demo permalinks stable.
- Custom decision run (live mode, or a mock-mode custom decision which the server rejects with `400` and the detail "custom decisions require live mode"): `runId` is a UUID.

Note on scope: in mock mode the intake form's custom-decision path is visibly present but submits to fixtures only, via a notice in the UI: "Demo build: pick a fixture decision, or enable live mode to run your own." The builder must implement that notice exactly as a UI state, not hide the form.

### 6.4 Activity feed design (polling)

Polling is chosen over streaming for v1: it needs no extra protocol handling in stdlib `http`, survives page refresh (the client re-polls with its last seen `seq`), and the event volume is small (a fixture run emits 40 to 90 events).

- Server side: the orchestrator appends events to the in-memory run and flushes the run file at each agent boundary. In mock mode, `run-pipeline.js` waits a fixed 120 ms between emitted events within an agent step (constant `EVENT_DELAY_MS` in `src/pipeline/run-pipeline.js`), and 400 ms at agent boundaries, using the recorded fixture content. Determinism rule: the delay affects timing only, never content or order.
- Client side: `web/js/run-view.js` polls `GET /api/runs/<runId>/events?since=<lastSeq>` every 500 ms while status is `queued` or `running`, appends new events to the feed, and stops polling on `complete` or `failed`, then fetches the verdict.
- Replay: for a reused completed run, the client fetches all events at once and replays them into the feed at the same cadence locally, with a "Skip to verdict" button that jumps straight to the card.
- The feed groups events by agent with a per-agent status chip (waiting, working, done, flagged count). A `flag` event renders in the critic's color with the claim ID, and clicking it opens the claim in the evidence drawer once the run completes.

---

## 7. Web App Structure

### 7.1 Pages and views

The app is a single-page shell (`web/index.html`) with four views switched by `web/js/app.js`, plus one standalone share page.

| View | Route in app | Purpose |
|---|---|---|
| Intake | `#/new` (default) | Pitch line, fixture picker (cards for each fixture decision), custom decision form (live mode only, with the mock-mode notice from Section 6.3), and a "How it works" strip naming the four agents. |
| Live run | `#/run/<runId>` | Agent pipeline visualization and activity feed while a run executes or replays. |
| Report | `#/report/<runId>` | The full report card for a completed run, plus evidence drawer and benchmark context link. |
| Benchmark | `#/benchmark` | Eval dashboard: the four metrics, per-case table, calibration bins. Labeled fixture-based in the heading. |
| Share | `/share/<verdictId>` (`web/share.html`) | Standalone permalink page: renders only the report card from verdict JSON, print-friendly, no app chrome except a small "Made with Verdict" footer and a link back to the intake view. |

### 7.2 Components

Browser components are plain JavaScript render functions in `web/js/components/`, one file per component, each taking data and returning an HTML string or DOM node. No component fetches data except the views.

| Component | File | Renders |
|---|---|---|
| AppHeader | `web/js/components/header.js` | Wordmark, mode badge (Fixture demo or Live run), links to Benchmark and How it works. |
| FixturePicker | `web/js/components/fixture-picker.js` | Fixture cards with title, options, category tag, evidence count. |
| DecisionForm | `web/js/components/decision-form.js` | Custom decision inputs (live mode), or the mock-mode notice panel. |
| AgentTrack | `web/js/components/agent-track.js` | Horizontal pipeline diagram: Planner, Gatherers, Critic, Scoring, Synthesizer, each with status and a one-line summary of its output so far. |
| ActivityFeed | `web/js/components/activity-feed.js` | Scrolling event list grouped by agent, auto-scrolls, pauses auto-scroll when the user scrolls up. |
| EvidenceDrawer | `web/js/components/evidence-drawer.js` | Slide-over listing EvidenceItems and Claims for the run, filterable by option and criterion, showing critic verdicts including excluded claims. |
| ScoreTable | `web/js/components/score-table.js` | Criterion by option matrix with weights, per-cell rationale on expand, and weighted totals row. |
| VerdictCard | `web/js/components/verdict-card.js` | The report card itself (Section 7.4). Used identically by the Report view and the Share page. This is a hard requirement: one component, two hosts. |
| TradeoffList | `web/js/components/tradeoff-list.js` | Tradeoffs, risks, and what-would-change sections inside the card, with citation markers. |
| CitationList | `web/js/components/citation-list.js` | Numbered footnotes resolving markers to sources, with publisher and retrieved date. |
| ShareBar | `web/js/components/share-bar.js` | Copy permalink button, Print or Save PDF button (calls `window.print()`), Download verdict JSON button (serializes the loaded verdict object client-side). |
| BenchmarkTable | `web/js/components/benchmark-table.js` | Per-case results: expected call, system call, match, confidence, expected band, citation coverage. |
| CalibrationChart | `web/js/components/calibration-chart.js` | Hand-drawn inline SVG: confidence bins on one axis, empirical accuracy per bin on the other, with the diagonal reference line. No chart library. |

### 7.3 State flow

- `web/js/store.js` holds a single state object: `{ view, fixtures, currentRun: { runId, status, events, lastSeq, verdict }, benchmark }`, with a minimal `getState()`, `setState(patch)`, and `subscribe(fn)` implementation. Views re-render their section on state change; there is no virtual DOM and no diffing, sections are small enough for direct re-render.
- Flow for a run: Intake sets `currentRun.runId` from the POST response and navigates to the Live run view. `run-view.js` owns the polling loop and appends events into state. On `complete`, it stores the verdict and navigates to the Report view. On `failed`, it renders the error panel with the run's error details and a button back to Intake.
- The Report and Share views are pure functions of a Verdict object. Given the same JSON they must render the same card, which test T-I5 checks at the data level (same citation markers, same totals) rather than pixel comparison.
- No state is kept in `localStorage` in v1, except the last viewed run ID so a refresh on the Report view can reload its verdict from the API.

### 7.4 Report card design inputs

Design inputs the builder follows literally; detailed visual polish happens in the build's design pass, but these structural and stylistic decisions are fixed by this plan:

- Layout: single column card, max width 760 px, centered, generous whitespace. Sections in this exact order: (1) decision title and date line with mode badge, (2) the call, set large, with the winning option name and the one-line label, (3) confidence meter, (4) score table, (5) why this call (key claims), (6) key tradeoffs, (7) risks, (8) what would change the answer, (9) critic summary strip, (10) citations, (11) disclaimer and share bar (share bar hidden in print).
- Confidence meter: horizontal bar from 0 to 100 with the numeric score, the band word (low, medium, high), and a marker at 55 and 75 where bands change. Color is informational only and must be paired with the band word for accessibility.
- Type: system font stack only (no webfont downloads, so mock mode stays fully offline). Headings in a strong sans weight, body at 16 px minimum, citation markers as superscripts.
- Color system: define CSS custom properties in `web/css/tokens.css`: a near-black ink, one accent color used for the call and the confidence fill, one warning color reserved for critic flags, and light neutral surfaces. Agent colors: each of the five pipeline stages gets one consistent color used in the AgentTrack, the feed, and the critic or score strips on the card, so a reader can trace a card element back to the agent that produced it.
- Score table: weights shown as percentages, scores as numbers with a subtle per-cell background intensity scaled to the score. The winning option's column is marked. Totals row is bold with the margin called out.
- Print: `web/css/print.css` with `@media print` rules: hide header, share bar, and navigation; card expands to full page width; citations print in full; page break avoided inside the score table and inside any single tradeoff entry.
- Accessibility basics: semantic headings in order, buttons are real `button` elements, the confidence meter has an `aria-label` stating score and band, critic flags are text, not color alone.

### 7.5 Shareable card mechanism

- Every completed run's verdict ID is its permalink key: `/share/<verdictId>`.
- The share page loads `GET /api/verdicts/<verdictId>` and renders `VerdictCard` from that JSON alone. It needs no run events, no plan, and no session.
- Fixture verdicts have stable IDs (Section 2.4), so the demo links in the README (for example the laptop verdict) always resolve after a fresh clone and one fixture run. The README must state that a fixture must be run once before its share link resolves, since run files are local.
- Download JSON and Print cover the portable cases where a permalink cannot travel (different machine). Both operate on the already loaded verdict object; no extra endpoints.

---

## 8. Demo Fixtures

Four fixtures ship with v1. Each is concrete, relatable to a student or new grad, has exactly 2 options, 5 criteria, a complete evidence bundle with items on both sides, and at least one claim the critic downgrades or rejects, so the critic visibly does real work in every demo. All prices and facts are authored snapshots with `retrievedAt` dates in the bundle; the builder writes bundles from public spec and review knowledge at build time and records the source titles and publishers in each EvidenceItem. No bundle may present a price without a source entry.

### 8.1 Fixture 1: Laptop, MacBook Air M3 vs Dell XPS 14

- Fixture ID: `laptop-m3-vs-xps14`. Category: laptop.
- Decision: "Which laptop for Penn coursework, AI projects, and travel days: MacBook Air M3 (16 GB RAM, 512 GB storage) or Dell XPS 14 (16 GB, 512 GB)?" Context: M&T student, budget ceiling 1600 dollars, carries the machine daily, runs local dev and occasional model notebooks, owns an iPhone.
- Criteria and weights: total cost 0.25, performance for dev and AI work 0.25, battery and portability 0.20, display and build 0.15, ecosystem and resale 0.15.
- Evidence bundle: 14 EvidenceItems, 7 per option. Air side: manufacturer spec page (weight, chip, battery rating), two named reviews with benchmark and battery test results, retailer listing with as-configured price, trade-in or resale dataset entry. XPS side: manufacturer spec page (GPU option, display options, weight), two reviews (performance benchmarks, fan noise and thermals notes), retailer listing price, ports comparison from a review.
- Claims: 12 claims, 6 per option. Critic outcomes authored into the bundle: 9 supported, 2 partially supported (one battery claim weakened from "all day under load" to the tested figure, one performance claim narrowed to specific benchmarks), 1 unsupported and excluded (a claim about XPS resale value with no cited dataset), 0 contradicted.
- Expected verdict summary: call is the MacBook Air M3 configuration, weighted totals approximately Air 8.05 and XPS 6.90, margin 1.15, confidence 65 (the worked example in Section 4.5), band medium. Key tradeoff surfaced: the XPS wins display and GPU headroom criteria. What would change: XPS price drop below the threshold stored in the bundle `sensitivity.priceFlipThresholdUsd`, or the user weighting gaming and CUDA work highest.

### 8.2 Fixture 2: Job offers, FDE startup offer vs product role at a larger company

- Fixture ID: `job-fde-startup-vs-pm-bigco`. Category: job-offer.
- Decision: "Two new-grad offers: Forward Deployed Engineer at a Series B startup in San Francisco, 150,000 dollars base plus equity, or Associate Product Manager at a large public company in New York, 125,000 dollars base plus annual bonus and RSUs. Which should a graduating M&T student targeting customer-facing AI work take?" Context includes stated priorities: learning speed and customer exposure first, cash compensation second, New York preference noted but not decisive. All compensation figures come from the two offer documents inside the fiction of the fixture, which are modeled as `offer-document` sources.
- Criteria and weights: role fit for stated goals 0.30, total first-year compensation 0.25, learning and mentorship 0.20, risk and stability 0.15, location and lifestyle 0.10.
- Evidence bundle: 12 EvidenceItems, 6 per option. Each side: offer document excerpt (base, equity or RSU terms, bonus), cost-of-living dataset entry for the city, company stage and funding article (startup side) or earnings and headcount article (large company side), role description page excerpt, alumni outcome or review source for mentorship claims, vesting schedule document excerpt.
- Claims: 11 claims. Critic outcomes: 8 supported, 2 partially supported (an equity-value claim downgraded to state it is illiquid and could be worth zero, a mentorship claim narrowed to team size facts), 1 contradicted and excluded (a claim that the startup role has no on-call or travel component, contradicted by its own role description evidence item, which the critic surfaces as the demo's clearest flag), 0 unsupported.
- Expected verdict summary: call is the FDE startup offer, driven by the top-weight criterion (role fit) and compensation, with the startup risk stated as the top risk entry. Confidence lands in the medium band by the rubric (medium margin, high coverage, one contradicted claim penalty applied to a non-winning-option claim, so P counts only key-claim partial support: see Section 4.5, the builder computes the exact number from bundle data and records it in `expectedVerdictSummary`). What would change: if the user weights stability highest (weight-swap rule), or if equity is valued at zero and the New York preference becomes a hard constraint.

### 8.3 Fixture 3: Apartment, West Philadelphia vs Center City

- Fixture ID: `apartment-westphilly-vs-centercity`. Category: apartment.
- Decision: "One-bedroom near Penn for the final school year: a West Philadelphia apartment at 1,150 dollars per month, 12 minute walk to campus, or a Center City apartment at 1,475 dollars per month, 25 minutes by transit, newer building with gym and package room. Which lease to sign?" Context: budget soft ceiling 1,300 dollars, frequent late returns from the library, roommate-free living, 12 month lease.
- Criteria and weights: total monthly cost (rent plus utilities plus transit pass) 0.30, commute and campus access 0.25, safety and late-night comfort 0.20, building quality and amenities 0.15, lease flexibility 0.10.
- Evidence bundle: 12 EvidenceItems, 6 per option. Each side: listing page facts (rent, fees, lease term), utility estimate source, transit agency schedule or walk-time map data entry, neighborhood safety dataset entry (city open data, cited as `dataset`), building review source, management or listing terms excerpt for flexibility (subletting, early termination).
- Claims: 11 claims. Critic outcomes: 8 supported, 2 partially supported (a safety claim narrowed from a general statement to the specific dataset figures for the blocks involved, a commute claim adjusted to the transit schedule's off-peak headway), 1 unsupported and excluded (a claim about the West Philadelphia building's renovation date with no source), 0 contradicted.
- Expected verdict summary: call is the West Philadelphia apartment on cost and commute, with building quality going to Center City as the headline tradeoff and the safety criterion scored close (within 1 point) between options. Confidence medium band. What would change: if the monthly budget ceiling rises by the computed threshold, or if late-night safety is weighted above cost (weight-swap rule fires, and the bundle is authored so that it does).

### 8.4 Fixture 4: Headphones, Sony WH-1000XM5 vs Bose QuietComfort Ultra

- Fixture ID: `headphones-xm5-vs-qc-ultra`. Category: headphones.
- Decision: "Noise-cancelling headphones for long study sessions and frequent flights: Sony WH-1000XM5 or Bose QuietComfort Ultra Headphones?" Context: glasses wearer, 4 plus hour wear sessions, mostly Apple and Windows devices, budget ceiling 400 dollars.
- Criteria and weights: noise cancellation 0.25, comfort for long wear 0.25, sound quality 0.20, battery and features 0.15, price and value 0.15.
- Evidence bundle: 12 EvidenceItems, 6 per option. Each side: manufacturer spec page (weight, battery rating, codecs), two reviews with measured noise-cancellation results from a named test methodology, comfort notes from long-wear reviews, retailer price listing, firmware or feature article.
- Claims: 10 claims. Critic outcomes: 8 supported, 1 partially supported (a battery claim adjusted from rated to tested hours), 1 contradicted and excluded (a claim that one model folds flat, contradicted by its spec page design description), 0 unsupported.
- Expected verdict summary: a deliberately close call. The bundle is authored so the margin lands between 0.30 and 0.60, demonstrating a low-to-medium confidence verdict (confidence in the 55 to 64 range) rather than another comfortable win. Key tradeoff: measured cancellation strength vs long-wear comfort, which split across the two top-weight criteria. What would change: if the trailing model goes on sale at the stored threshold price, the call flips (price sensitivity rule).

### 8.5 Fixture authoring rules

1. Both-sides rule: each option gets evidence with stance `supports` and at least one item with stance `opposes` or a claim the critic weakens. One-sided bundles are a build defect.
2. Every numeric fact in a claim (price, weight, hours, salary) must trace to an EvidenceItem whose `rawValue` holds that number.
3. Authored critic results must follow the rubric in Section 4.4 applied to the bundle's own reliability values. The builder writes a short per-fixture check by hand while authoring; test T-I2 then locks the result.
4. Fixture bundles state a single `retrievedAt` snapshot date per source. Mixed dates are realistic and allowed; invented future dates are not.

---

## 9. Eval and Testing Plan

### 9.1 Benchmark design

- Size: 20 cases in `data/benchmark/cases.json`, each with its own evidence bundle in `data/benchmark/bundles/<caseId>.json` in the same bundle shape as Section 5.2.
- Composition: the 4 demo fixtures contribute 4 cases directly (`fixtureRef` set). The other 16 are authored variants and new decisions spread across categories: 4 laptop and device variants (different budgets, a gaming-first weighting, a Windows-required constraint), 4 job and program cases (two offers with closer compensation, a research program vs industry internship choice, an offer with a location hard constraint), 4 apartment and living cases (roommate vs solo, shorter lease, parking requirement), 4 headphones and consumer variants (earbuds vs over-ear, a sale-price scenario, a call-quality-first weighting). Variants deliberately reuse decision structures with changed weights or one changed fact, because sensitivity to exactly those changes is what the benchmark exists to test.
- At least 3 cases are authored as near ties whose expected confidence band is `low`, and at least 2 are authored so the expected call is the less popular or less obvious option (for example the cheaper laptop losing because a hard requirement eliminates it). A benchmark the system aces trivially is a failed benchmark.

### 9.2 How known-good outcomes are defined, honestly

- Each case's expected call is pre-registered: written into `cases.json` with `rationaleForExpected` and `outcomeDefinition` at authoring time, before the pipeline is run on that case.
- The definition used is rubric-grounded, not outcome-grounded, and the benchmark dashboard and README must say so in these terms: the expected call is the call that follows from the case's own stated criteria, weights, constraints, and bundle evidence, as determined by the case author working the rubric by hand. For the constraint cases, the expected call is the only option that satisfies the stated hard requirement.
- This measures whether the system implements its own stated reasoning faithfully and calibrates its confidence to its evidence. It does not measure whether real buyers were happy with real purchases, and no artifact may describe it that way.
- Every case and every results file carries `"isFixtureBased": true`. The dashboard heading reads "Fixture benchmark" and the results JSON is named and labeled accordingly. Any number quoted outside the app (README, portfolio page) must carry the words "fixture-based" next to it.

### 9.3 Metrics

Implemented in `eval/metrics.js` as pure functions over arrays of per-case results:

- Verdict agreement: cases where the system call option ID equals `expectedCallOptionId`, divided by total cases. Reported as a fraction and a percentage.
- Brier-style score: for each case, let `p` be confidence divided by 100 for the system's chosen call, and `y` be 1 if the call matches expected, else 0. Score is the mean of `(p - y)` squared across cases. Lower is better. Reported to three decimals, labeled "Brier-style (fixture-based)".
- Expected calibration error (ECE): group cases into bins by confidence (below 55, 55 to 64, 65 to 74, 75 to 84, 85 and above). Per bin, take the absolute difference between mean confidence (as a fraction) and empirical agreement rate, weight by bin size, sum. Also report the per-bin table so the CalibrationChart can render it.
- Citation coverage: across all benchmark runs, claims that reached synthesis with at least one valid evidence ID, divided by all claims that reached synthesis. Also report critic exclusion rate (unsupported plus contradicted, divided by all claims checked) as a diagnostic, not a headline metric.
- Band accuracy: fraction of cases where the system's confidence band equals `expectedConfidenceBand`. Reported as a diagnostic.
- Output: `eval/results/latest.json` with shape `{ "runAt": "ISO string", "isFixtureBased": true, "caseCount": 20, "agreement": {}, "brier": {}, "ece": {}, "bins": [], "citationCoverage": {}, "perCase": [] }` where each summary object carries its numeric value and a human-readable label. `eval/run-benchmark.js` also prints a plain-text summary to the terminal.

### 9.4 Test list

Runner: Node built-in test runner (`node --test tests/`), assertions from `node:assert`. No test dependencies. Test files mirror source files.

Unit tests, in `tests/unit/`:

- T-U1 `scoring.test.js`: weighted total computation on a hand-worked 2-option, 3-criterion example matches the arithmetic to two decimals.
- T-U2 `scoring.test.js`: weights that do not sum to 1.0 (beyond a 0.001 tolerance) cause `scoreOptions` to throw a named error.
- T-U3 `scoring.test.js`: determinism, calling `scoreOptions` and `computeConfidence` 50 times on the laptop fixture inputs returns identical results every time.
- T-U4 `scoring.test.js`: the Section 4.5 worked example reproduces confidence 65 from margin 1.15, C 0.86, Q 0.78, P 3.
- T-U5 `scoring.test.js`: near-tie cap, a margin of 0.20 yields `isTie` true and confidence at or below 54 regardless of C and Q.
- T-U6 `scoring.test.js`: low-coverage cap, C of 0.50 caps confidence at 59.
- T-U7 `scoring.test.js`: band boundaries, 54 is low, 55 and 74 are medium, 75 is high.
- T-U8 `citations.test.js`: `buildCitationList` assigns markers in first-appearance order and merges repeat citations of one evidence item into one footnote listing all citing claims.
- T-U9 `citations.test.js`: a claim with an evidence ID missing from the store makes citation building throw, not silently skip.
- T-U10 `validate.test.js`: each validator rejects its schema's key violations (decision with 1 option, claim with empty `evidenceIds`, criterion score with no `claimIds`, verdict with confidence 97).
- T-U11 `critic.test.js`: `checkClaim` rule checks on synthetic inputs: mismatched criterion ID yields not supported, a contradicting same-criterion item yields contradicted.
- T-U12 `metrics.test.js`: agreement, Brier-style score, and ECE on a fixed 4-case toy result set match hand-computed values.

Integration tests, in `tests/integration/`:

- T-I1 `pipeline-fixtures.test.js`: running the pipeline in mock mode on each of the 4 fixtures completes with status complete and a verdict that passes `validateVerdict`.
- T-I2 `pipeline-fixtures.test.js`: each fixture's pipeline call option ID and confidence equal its bundle's `expectedVerdictSummary`.
- T-I3 `pipeline-fixtures.test.js`: every claim in every fixture verdict's key claims, tradeoffs, risks, and what-would-change entries resolves to evidence present in the bundle (no dangling IDs anywhere).
- T-I4 `pipeline-fixtures.test.js`: excluded claims (unsupported or contradicted) appear in the run record's claim list with their critic verdicts, and never appear in verdict body fields.
- T-I5 `api.test.js`: server-level flow using Node `http` against an ephemeral port: `POST /api/runs` with a fixture ID returns 201, polling events ends at status complete with strictly increasing `seq`, `GET` verdict returns 200, and `GET /api/verdicts/<id>` returns the identical verdict JSON.
- T-I6 `api.test.js`: invalid decision POST returns 400 with details, unknown run ID returns 404, verdict request on a running run returns 409.
- T-I7 `benchmark.test.js`: running the harness produces `latest.json` with `caseCount` 20, all four headline metrics present, and `isFixtureBased` true. The test asserts structure and metric ranges, not specific agreement values, so an honest regression in agreement fails review visibly in the results file rather than as a test hack.
- T-I8 `offline.test.js`: with network access unused by construction, the full fixture flow and benchmark run with only fixture files present (the test renames nothing and mocks nothing; it asserts no file in `src/` or `server/` imports a non-stdlib module, by scanning import and require statements against an allowlist).

End-to-end manual check (documented in the README, performed before calling the build done): fresh clone, one command, run each fixture in the browser, open each share link in a new tab, print one card to PDF, run the benchmark from the dashboard button.

---

## 10. File Layout

Full tree for the project root (`verdict/`). One line per file. The builder creates exactly these files in v1; new files require a Build Log note.

```
verdict/
  PLAN.md                        - This plan. The source of truth for the build.
  README.md                      - What Verdict is, the one run command, fixture list, fixture-based eval summary, live mode env vars.
  package.json                   - Name, private flag, and scripts only (start, eval, test). Zero dependencies, enforced by T-I8.
  .env.example                   - The Section 5.3 variables with empty values and comments. Never a real key.
  .gitignore                     - Ignores data/runs/ contents and eval/results/ except a committed sample results file.
  server/
    server.js                    - Entry point. Creates the http server, loads fixtures index, prints the local URL, handles shutdown.
    router.js                    - Tiny method and path router with path-parameter extraction and traversal-safe static serving.
    api.js                       - Handlers for every endpoint in Section 6.1, translating between HTTP and the pipeline and stores.
  src/
    pipeline/
      run-pipeline.js            - Orchestrator: step order, event emission with EVENT_DELAY_MS, run record assembly, persistence calls.
    agents/
      planner.js                 - planDecision(ctx, emitEvent). Mock: bundle plan. Live: model call plus Plan validation.
      gatherer.js                - gatherEvidence and gatherForOption. Mock: bundle replay. Live: search plus extraction.
      critic.js                  - critiqueClaims and checkClaim, implementing Section 4.4.
      synthesizer.js             - synthesizeVerdict: key claims, tradeoffs, risks, what-would-change (Section 4.6), citation list assembly.
    engine/
      scoring.js                 - scoreOptions, computeConfidence, selectCall. Pure functions, Section 4.5.
      citations.js               - buildCitationList and marker assignment, Section 4.3.
      validate.js                - validateDecision, validatePlan, validateClaim, validateCriterionScore, validateVerdict.
    store/
      evidence-store.js          - In-memory evidence and claim lookup by ID, loaded per run from a bundle or live gathering.
      run-store.js               - Read and write data/runs/<runId>.json, list verdicts by verdict ID.
      fixture-store.js           - Load and index data/fixtures/ at startup, serve fixture summaries for the API.
    live/
      llm-client.js                - Minimal JSON-mode model client over stdlib https or fetch, env-configured. Live mode only.
      search-client.js             - Minimal search API client, env-configured, returns normalized result records. Live mode only.
  web/
    index.html                   - App shell: header, view containers, script and style includes.
    share.html                   - Standalone share page shell that renders VerdictCard from a verdict ID.
    css/
      tokens.css                 - Design tokens: colors, spacing, type scale, agent colors (Section 7.4).
      app.css                    - Layout and component styles for intake, run, report, and benchmark views.
      print.css                  - Print rules for the report card and share page.
    js/
      app.js                     - View routing by hash, initial fixture load, global navigation.
      store.js                   - Client state object with getState, setState, subscribe (Section 7.3).
      api-client.js              - Fetch wrappers for every Section 6 endpoint used by the browser.
      views/
        intake-view.js           - Intake view composition: FixturePicker, DecisionForm, How it works strip.
        run-view.js              - Live run view: polling loop, AgentTrack, ActivityFeed, replay and skip logic.
        report-view.js           - Report view: VerdictCard plus EvidenceDrawer toggle and ShareBar.
        benchmark-view.js        - Benchmark dashboard: metric summaries, CalibrationChart, BenchmarkTable, run button.
        share-view.js            - Share page logic: parse verdict ID from path, load verdict, render VerdictCard.
      components/
        header.js                - AppHeader component.
        fixture-picker.js        - FixturePicker component.
        decision-form.js         - DecisionForm component, including the mock-mode notice state.
        agent-track.js           - AgentTrack component.
        activity-feed.js         - ActivityFeed component.
        evidence-drawer.js       - EvidenceDrawer component.
        score-table.js           - ScoreTable component.
        verdict-card.js          - VerdictCard component. The single card implementation for report and share.
        tradeoff-list.js         - TradeoffList component for tradeoffs, risks, and what-would-change.
        citation-list.js         - CitationList component.
        share-bar.js             - ShareBar component: copy link, print, download JSON.
        benchmark-table.js       - BenchmarkTable component.
        calibration-chart.js     - CalibrationChart component, inline SVG.
  data/
    fixtures/
      laptop-m3-vs-xps14.json            - Fixture 1 bundle (Section 8.1).
      job-fde-startup-vs-pm-bigco.json   - Fixture 2 bundle (Section 8.2).
      apartment-westphilly-vs-centercity.json - Fixture 3 bundle (Section 8.3).
      headphones-xm5-vs-qc-ultra.json    - Fixture 4 bundle (Section 8.4).
    benchmark/
      cases.json                 - The 20 BenchmarkCase records (Sections 3.7 and 9.1).
      bundles/
        bench-001.json           - Evidence bundle for benchmark case 1. One file per case, bench-001 through bench-020, same bundle shape as fixtures.
        (bench-002.json through bench-020.json follow the same one-line pattern, one bundle per case)
    runs/
      .gitkeep                   - Keeps the folder in version control. Run JSON files here are runtime output, not committed.
  eval/
    run-benchmark.js             - CLI entry: loads cases, runs the mock pipeline per case, computes metrics, writes results, prints summary.
    metrics.js                   - Pure metric functions: agreement, Brier-style score, ECE and bins, citation coverage, band accuracy.
    results/
      latest.json                - Most recent benchmark output. Generated, committed only as the labeled fixture-based sample.
  tests/
    unit/
      scoring.test.js            - Tests T-U1 through T-U7.
      citations.test.js          - Tests T-U8 and T-U9.
      validate.test.js           - Test T-U10.
      critic.test.js             - Test T-U11.
      metrics.test.js            - Test T-U12.
    integration/
      pipeline-fixtures.test.js  - Tests T-I1 through T-I4.
      api.test.js                - Tests T-I5 and T-I6.
      benchmark.test.js          - Test T-I7.
      offline.test.js            - Test T-I8, the stdlib-only import scan.
    fixtures/
      toy-results.json           - Fixed 4-case result set used by metrics.test.js for hand-checked values.
```

Note on the benchmark bundles line: the tree abbreviates bench-002 through bench-020 into one line to keep the tree readable. The builder creates all 20 individual files, one per case, named exactly `bench-<NNN>.json` matching the case ID.

---

## 11. Build Order

Milestones in dependency order. A milestone is done when its listed checks pass, not when its files merely exist.

- M0, Skeleton and server. Create the tree, `package.json`, `server/server.js`, `server/router.js`, static serving, and `GET /api/health`. Check: one command starts the server, the shell page loads, traversal attempts outside `web/` return 404.
- M1, Schemas and validators. `src/engine/validate.js` with all five validators, plus `tests/fixtures/toy-results.json`. Check: T-U10 passes.
- M2, Scoring engine. `src/engine/scoring.js` and `src/engine/citations.js` as pure modules. Check: T-U1 through T-U9 pass, including the Section 4.5 worked example (T-U4).
- M3, Fixture authoring, laptop first. Author the laptop bundle completely (decision, plan, evidence, claims with critic results, criterion scores, sensitivity). Then author the other three bundles to the same standard (Sections 8.1 to 8.5). Check: every bundle parses, passes its validators, and satisfies the both-sides rule on manual review.
- M4, Pipeline in mock mode. Evidence store, run store, fixture store, the four agent modules in mock branches, and `run-pipeline.js` with event emission. Check: T-I1 through T-I4 pass for all four fixtures.
- M5, API completion. `server/api.js` with all Section 6 endpoints including events polling, verdict fetch, share lookup, and benchmark endpoints (benchmark run may return 404 for latest until M7). Check: T-I5 and T-I6 pass.
- M6, Web app. Tokens and CSS, store, API client, all views and components, with VerdictCard built once and used by both report and share. Check: the manual end-to-end flow works in a browser for all four fixtures, including replay, skip to verdict, evidence drawer, print preview, and share page in a fresh tab.
- M7, Benchmark. The 20 cases and bundles, `eval/metrics.js`, `eval/run-benchmark.js`, results output, and the benchmark dashboard view with its fixture-based labeling. Check: T-U12 and T-I7 pass, `node eval/run-benchmark.js` prints all metrics, and the dashboard renders them from `latest.json`.
- M8, Live mode (optional, after everything above is solid). `src/live/` clients and the live branches in the agents, the `.env.example` file, and mode badges. Check: with no env vars set, startup logs the fallback and the full mock demo still passes every test. Live mode is verified manually against one custom decision if credentials are available; it is never a blocker for calling v1 done.
- M9, Polish and README. Design pass on the card and run view within the Section 7.4 inputs, accessibility basics, README with the run command, fixture list, share-link note, and the labeled fixture-based benchmark summary copied from `latest.json`. Check: the full manual check in Section 9.4, plus T-I8 (stdlib-only scan) green on the final tree.

Dependency notes: M2 before M4 (the pipeline calls the engine). M3 before M4 (the mock pipeline replays bundles). M4 before M5 (the API serves pipeline output). M7 depends on M4 and M5 but not on M6, except for its dashboard view. M8 depends on everything and gates nothing.

---

## 12. Risks and Mitigations

| Risk | Why it matters | Mitigation in this plan |
|---|---|---|
| Fabricated or drifting fixture facts | A portfolio reviewer who spots an invented price or spec discounts the whole project, and invented numbers would break the no-fabricated-claims rule. | Section 8.5 rules: every numeric claim traces to an EvidenceItem with `rawValue` and a named source, a single snapshot date per source, and T-I3 checks claim-to-evidence resolution. Remaining risk, flagged honestly: fixture facts are authored from public knowledge at build time and go stale; the `retrievedAt` dates and disclaimer make the staleness visible instead of hiding it. |
| The benchmark looks like it proves real-world accuracy | Overclaiming eval results is the fastest way to lose credibility with a technical reviewer. | Sections 1.4 (NG6), 9.2, and 9.3: pre-registered rubric-grounded expectations, `isFixtureBased` flags in data, API, and UI, mandatory "fixture-based" wording next to any quoted number, and near-tie plus upset cases so the benchmark is not a victory lap. |
| Confidence reads as false precision | A single number invites more trust than a fixture demo earns. | Transparent formula (Section 4.5) shown in the README and linked from the card, hard caps for near ties and low coverage, band words always displayed next to the number, and calibration measured rather than asserted (Section 9.3). |
| Critic becomes theater | If the critic never changes anything, the multi-agent design is decoration. | Every fixture bundle is required to contain downgraded and excluded claims (Section 8), excluded claims stay visible in the run record and evidence drawer (T-I4), and the card prints a critic summary strip with real counts. |
| Scope creep into a general research assistant | Accounts, chat, live prices, and deployment would each sink the one-command demo. | Non-goals NG1 through NG7 are explicit, the file layout is closed (new files need a Build Log note), and live mode (M8) is sequenced last and marked optional. |
| Mock replay feels fake | If events appear instantly or all at once, the live-work visualization, a headline feature, falls flat. | Fixed event cadence (`EVENT_DELAY_MS`, Section 6.4), per-agent grouping with status chips, and replay with skip for returning viewers. The UI labels fixture runs honestly instead of pretending the work is live research. |
| Polling and persistence edge cases | A refresh mid-run or a server restart could lose a run or strand the UI. | Runs persist to disk at each agent boundary (Section 6.4), polling is resumable by `seq`, the report view reloads its verdict from the API on refresh (Section 7.3), and failure states render honestly (Step 6, Section 4.2). |
| Live mode rots or leaks keys | Optional integrations tend to break silently, and a committed key would be a serious incident. | Live clients are isolated in `src/live/`, config comes only from env vars listed in Section 5.3, `.env.example` ships empty, the server falls back to mock with a logged reason, and mock mode passing all tests is the definition of v1 done. |
| Weight choices look arbitrary | A reviewer can reasonably ask why cost is 0.25 and not 0.40. | Weights are planner output, displayed on the card, and stress-tested by the weight-swap what-would-change rule (Section 4.6) and by benchmark variant cases that change only weights (Section 9.1). The design treats weights as a stated judgment, not a hidden constant. |
| Accessibility and print are afterthoughts | The shareable card is the artifact most likely to be printed or read with assistive tech. | Section 7.4 fixes semantic structure, text labels for flags and bands, and print CSS as build inputs in M6, not polish items in M9. |

---

## 13. Build Log

Progress notes will be appended here as the build proceeds, newest at the bottom. Each entry: date, milestone, what changed, and any deviation from this plan with the reason.

### 2026-10-20, M0 to M9 (full v1 build, mock mode complete, live mode behind env vars)

What was built: the complete project per Sections 2 to 10. Server (server/server.js, router.js, api.js) implementing every endpoint in Section 6.1 with traversal-safe static serving and run reuse for fixture permalinks. Pipeline (src/pipeline/run-pipeline.js) running planner, gatherers, critic, scoring, and synthesizer in the Section 4.2 order, with the Section 6.4 event cadence (120 ms within a step, 400 ms at boundaries). Pure scoring and citation engines implementing Section 4.5 exactly, all five validators, the three stores, and the live clients in src/live/ behind the Section 5.3 environment variables (mock fallback with a logged reason when any variable is missing). Four fixture bundles per Section 8 (laptop, job offers, apartment, headphones), each with evidence on both sides, downgraded claims, and at least one excluded claim. The 20-case benchmark (data/benchmark/cases.json plus 20 bundle files) with eval/metrics.js and eval/run-benchmark.js reporting agreement, Brier-style score, ECE with the per-bin table, and citation coverage, all labeled fixture-based in the CLI output, the results JSON, the dashboard, and the README. The web app per DESIGN.md: masthead with double rule, fixture list, decision form with the exact mock-mode notice from Section 6.3, typographic agent track, ruled briefing log (no chat bubbles), evidence drawer, the report card in the DESIGN 5.6 structure with the verdict stamp, Fraunces confidence numeral, flat criteria bars, tradeoffs table, dissent block when the critic contradicted a claim, citation popovers, sources list, share bar, print stylesheet, and the standalone share page rendering the same VerdictCard component.

Test results: 40 tests, 40 passing, 0 failing (21 unit: T-U1 to T-U12; 19 integration: T-I1 to T-I8 across the four fixtures, the API flow, the benchmark structure, and the stdlib-only import scan). The pipeline reproduces every fixture's expectedVerdictSummary exactly, including the laptop worked example at confidence 65, and reproduces all 20 pre-registered benchmark calls, bands, and confidences. demo.sh runs the suite, one full laptop fixture decision through the server API (49 agent events, verdict: Go with the MacBook Air M3 (16 GB, 512 GB), confidence 65 medium, margin 1.15, totals 8.05 to 6.90), and the benchmark, all green.

Benchmark summary (fixture-based): verdict agreement 100 percent (20 of 20), Brier-style score 0.127, ECE 0.352, citation coverage 1.000, band accuracy 1.000 (diagnostic), critic exclusion rate 0.101 (diagnostic). The ECE is reported as-is: agreement on this self-consistent fixture set is perfect while stated confidence sits between 54 and 76, so the ECE mostly records that the rubric runs under-confident against its own fixture outcomes. The README says this in plain words.

Deviations from this plan, with reasons:

1. Test command form. Section 5.4 names `node --test tests/` as the test command. On the Node v24 runtime in this environment, a bare directory argument is treated as an entry module and the command fails before any test loads. The package.json test script and the documented command use the glob form, `node --test "tests/**/*.test.js"`, which runs the identical suite (every test in Section 9.4). No test was changed in substance.
2. Fixture claim counts. Section 8.2 sketches 11 claims (8 supported) for the job fixture and Section 8.4 sketches 10 claims (8 supported) for headphones. The shipped bundles carry 12 claims (9 supported) and 11 claims (9 supported) respectively. Reason: the Step 4 rule that no shipped fixture may trigger the neutral score replacement path requires every criterion cell of every option to keep a surviving claim, and the extra base-salary claim (job) and extra Bose comfort claim (headphones) are what make that true while keeping the authored critic stories intact. Calls, margins, and confidence targets are unaffected: job confidence is 57, computed from bundle data exactly as Section 8.2 instructs the builder to do, and headphones lands at margin 0.35 and confidence 64, inside the ranges Section 8.4 specifies.
3. Share page enrichment. A card rendered from the Section 3.6 verdict JSON alone cannot print key claim texts, because the verdict carries claim IDs, not texts. VerdictCard renders every other element from the verdict alone, identically in both hosts; when the originating run exists on the same machine, the share page also loads it through the verdict's runId to enrich claim texts and citation popover quotes. The component is the same one in both hosts, which was the hard requirement.
4. Report card order and band naming (plan versus design conflict). PLAN 7.4 and DESIGN 5.6 order card sections differently, and DESIGN 10.2 names the middle confidence band Moderate with thresholds at 40 and 70, while PLAN 4.5 uses medium with thresholds at 55 and 75. Resolution, per the build instruction that the plan governs behavior and the design governs visuals: the card follows the DESIGN section order with PLAN's score table, why-this-call, risks, and critic strip placed inside the same card; bands, caps, and meter ticks use the PLAN thresholds (55 and 75) and the PLAN band names; criteria bar colors use the DESIGN 5.6a numeric thresholds.
5. demo.sh at the project root. The commissioning brief required a one-command demo script, which the Section 10 tree does not list. It runs the test suite, one full fixture decision through the server API, and the benchmark.
6. Benchmark bundles for the fixture cases. Section 10 requires one bundle file per case, so data/benchmark/bundles/bench-001.json to bench-004.json are verbatim copies of the four fixture bundles, and cases.json points at the copies.
7. Event delay override. VERDICT_EVENT_DELAY_MS may override the within-step delay (default stays 120 ms per Section 6.4). Tests set it to 0 and the benchmark runs the pipeline in fast mode. The override affects timing only, never content or order.
8. Worked example cross-check. The Section 4.5 paragraph inputs (margin 1.15, C 0.86, Q 0.78, P 3) reproduce confidence 65 from the formula alone (locked by T-U4), and the shipped laptop bundle's own authored data (C 11 of 12, Q 0.75, P 3, margin 1.15) also reproduces exactly 65 (locked by T-I2). No correction to the paragraph is needed.

### 2026-10-20, Decision mode: optional Jev System One judgment layer

What changed: an optional decision model judgment layer in the synthesizer step, behind judgment "jev", with the deterministic rubric unchanged as the default and the fallback. New folder src/decision/ with three files: jev-client.js (live adapter for TypeSafe Jev 1.14, model id typesafe/jev-1.14, through OpenRouter's Decisions API at https://openrouter.ai/api/alpha/decisions, 15 second timeout, probabilities clamped to 0 to 1, clear errors on HTTP failure or a missing or invalid noul answer, hasOpenRouterKey() helper), fixture-client.js (same decide interface, reads data/decision-fixtures/<decisionId>.json, verifies every requested question id, source marker jev-fixture, no network), and decision-layer.js (buildDecisionRequest with deterministic win:<optionId>, driver:<criterionId>, and evidence:strength question ids and a state object carrying the decision, criteria with weights, rubric weighted totals and margin, criterion scores with rationales, key claims with critic verdicts and scores, and evidence stats C, Q, P; applyDecision computes the call purely from the returned probabilities, flags near ties under a 0.05 gap with selectCall phrasing, sets confidence from the winner probability clamped to 5 to 95, recomputes key claims and stats for a flipped winner with the synthesizer helpers, and returns null on any client error).

Recorded fixtures: eval/generate-decision-fixtures.js, a deterministic re-runnable generator, produced data/decision-fixtures/ for 20 distinct decisions (24 source files across data/fixtures/ and data/benchmark/bundles/, deduped by decision.id because the first 4 bundles duplicate the fixtures). The recorded responses are synthetic, generated from bundle rubric data by the documented procedure in the generator header (softmax over weighted totals at temperature 1.2 plus a hash jitter, weight times top-two score gap normalized for drivers, a logistic of margin and C for evidence strength). Every generated file carries a note field saying so. They are not outputs of the real Jev model and support no claim about Jev's accuracy.

Pipeline and server: runPipeline gained judgment ("rubric" default, or "jev") and decisionClient options; ctx.mode keeps its content meaning and agent branching is untouched, except that judgment "jev" with no bundle uses proposeCriterionScores like live. On a decision model failure the pipeline emits a flag event and the rubric verdict stands with judgment { source: "rubric", fallback: true, reason }. Verdicts now carry a judgment field (validateVerdict in src/engine/validate.js was read and verified to tolerate the extra field, since it checks only the fields it knows), and verdict mode reads "decision" when a jev judgment landed, with isFixtureBased still following the content mode. server/server.js resolveMode returns "decision" for VERDICT_MODE=decision with OPENROUTER_API_KEY set, and logs the missing key and falls back to mock otherwise. server/api.js runs fixture runs in decision mode as mode mock with judgment jev, and allows custom runs in decision mode as mode live with judgment jev; the health endpoint still reports the server mode string. .env.example gained OPENROUTER_API_KEY and the decision mode explanation.

Benchmark: eval/run-benchmark.js now runs a second pass per case (mode mock, judgment jev, fixture decision client) and adds modes.rubric, modes.decision (judgmentSource jev-fixture), a comparison block (crossModeAgreement, differingCaseIds), and per-case decisionCallOptionId, decisionConfidence, and decisionMatch. The rubric headline numbers are identical to before: agreement 1.0, Brier 0.127, ECE 0.352. The decision pass (synthetic recorded responses, not live Jev) reports agreement 1.0, Brier 0.113, ECE 0.325, citation coverage 1.0, and cross-mode agreement 1.0 with no differing cases. printSummary labels that section as synthetic recorded responses, not live Jev.

Tests: before 40 passing, after 58 passing, 0 failing. New tests: tests/unit/decision-client.test.js (8), tests/unit/decision-layer.test.js (7), tests/integration/decision-mode.test.js (2, including the throwing client fallback to the laptop rubric verdict at confidence 65), and tests/integration/benchmark-decision.test.js (1). No existing test was modified, and mock mode call, confidence, and totals outputs are unchanged (laptop confidence 65 locked as before). demo.sh runs green end to end with no keys.

What remains unverified: live Jev calls are not verified in this environment, because no OPENROUTER_API_KEY is available here. The adapter is tested against stubbed fetch responses and recorded fixtures in the documented API shape only. No claim is made anywhere in the code, README, or benchmark output about the real Jev model's accuracy.
