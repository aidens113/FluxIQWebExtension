# Phase B report: FluxNode-only implementation (t1114), sub-supervisor

Date: 2026-12-01.
- Trees: Core `fxwork/t1114/!FluxIQ`, downstream `fxwork/t1114/!FluxIQWebExtension`.
- Frozen interfaces: `phase-b/interfaces.md` (I-1 to I-10).
- Lane reports: `phase-b/*.md`.

## Outcome

Partial. Phase B is built and verified at lane level in both trees, but phase C has not started. The next step is the
merge of t1113 into the t1114 branches. That is a git action only the lead can take, and it gates the t1113 hand-overs,
phase C, and the final docs page.

My own context is also near its limit after about 40 dispatches. The remaining work is listed below as ready-to-brief
lanes, so a fresh supervisor (or I, resumed) can finish it.

## What is true now (verified by me unless marked)

1. **One door into the engine.**
   - Only `service/fluxnode/**` and `service.ts` name the engine entry. Core's new `restricted-references` entry,
     "engine entry", enforces this with `tests: false`. A rule test plants a second caller for every name and string;
     each fails the build.
   - Core: `node scripts/structure-audit.mjs` -> `structure-audit: passed (441 warning(s), 1335 baselined)`, with 0
     violations and no baseline entry for the rule.
   - Downstream mirrors the rule (`core-mirror.mjs` matches, 88 files) and adds a "Core engine entry" entry.
     Downstream audit -> `1 violation(s)`: the held `packages/test-runner/src/commands.ts:4` barrel import (see lead
     items). Engine-entry violations are 0. I removed the last one myself: the dead `cancelRun` in
     `existing-fluxiq-control.ts` and its test lines.
2. **Removed doors.**
   - 14 endpoints are gone, each with its handler, contract name, IAM action, paired-client entry and assistant tool:
     generate, cancel-bootstrap, readiness, failure, run, start, cancel, pause, resume, run-control, run-project-part,
     replay-policy, run-task-again and carry-on.
   - The candidate, project and legacy modes are gone. `AUTOMATION_STUDIO_AUTHORING_MODES` is now `["answer-first"]`.
   - `runRuntimeSession` and `startRuntimeSession` are retired.
   - About 652 source files and about 760 tests went, proven dead symbol by symbol (B8a, B8b, B16).
   - Core `tsc --noEmit` (packages/fluxiq, 8 GB heap), run by me -> 0 errors.
3. **The FluxNode service is the product path.**
   - It accepts person callers (`panel_session`, `paired_client`, `api_key`), and a person sees only their own runs.
   - It supports home projects, words-plus-origin task identity (so saved chat Flows replay with zero calls) and the
     one permission question at start.
   - Runs persist across restarts.
   - New run features: control (take over / hand back on a live attempt), a setup outcome, a resume handle after a
     person's Stop, `addBudgetUsd`, and a resume that carries the same attempt on.
   - Admission selects the runtime through `forRuntime`. Every run event carries `activity` and `offline`.
   - Evidence read (now including `flowRuns` across carry-on segments and dataset schemas), Flow import and export
     (by name or by Flow id), and the run-this-Flow request `flow:{flowId}`, which is one resolution for every client.
   - Lane runs:
     - B14: `vitest service/fluxnode + answer-first + server/fluxnode-api` -> 249 files, 1534 passed.
     - My wave-3 combined run: 343 files, 2157 passed, 1 failing test, an em-dash case B8b has since fixed.
4. **The authenticated mount** (`apps/web/src/app/api/fluxnode/v1/[...path]`).
   - It accepts the panel session (same-origin CSRF check), paired-client tokens and API keys, as the person.
   - It checks IAM per endpoint, isolates tenants, and refuses revoked or disabled clients, keys and people, and any
     unauthenticated call.
   - An API key pays with its person's key through a key-session principal.
   - Open mode stays loopback-only.
   - Tests prove each condition (B5, B12, B15).
5. **The chat is a FluxNode wrapper.**
   - `@fluxiq/ui-components` adds `fluxNodeRunPortOverSdk(client)`, event and outcome mappers, `mode: "live"|"offline"`
     (no styling), and `followRun(runId)`.
   - The package still imports only `fluxiq/ui`, and the README is rewritten. B7 reports 946 tests passed; my own
     re-run of the wave-1 subset passed 33/33.
   - The panel chat, panel buttons and assistant (B9a, B9b), and the extension chat and screens (D1, D1b), all reach
     FluxNode only through `@fluxiq/sdk`'s client. Grep tests guard against the removed endpoint names.
   - A chat message becomes a FluxNode run server-side (B6). Its runtime comes from the environment, its start is
     environment-neutral, and the prompt wording is environment-neutral.
6. **SDK.**
   - `FluxIQ.connect` takes the frozen `FluxIQServerConnection` (local, hosted, self-hosted or cloud; api-key,
     paired-client or panel-session).
   - The browser-safe `@fluxiq/sdk/client` entry is proven by an esbuild browser bundle; Node conveniences sit behind
     the Node entry.
   - New methods: `startRun`, `startFlowRun`, `follow` (now answers its events), `control`, `getRunEvidence`,
     `importFlow`, and `exportFlow` (by name or Flow id).
   - `run` and `stream` accept `context`. Client `settings` are sent as `context.clientSettings`.
7. **Recordings and the offline engine** (the headline feature).
   - **Recordings.** Every attempt that explores or repairs records its gateway trace, independent of
     `FLUXIQ_CLIENT_GATEWAY_TRACE`, and saves it with its Flow in the home project's database. Recordings are
     content-addressed, screened and kept even when an attempt fails.
   - **The engine.** After the draft is saved, the offline engine runs the Flow (the same assembly as the saved Flow)
     against every recording, using `runAutomationStudioOfflineStateTrial` unchanged, with zero provider calls. That
     zero is asserted: a call that reaches the engine throws.
   - **Repair.** On failure, a repair round is told the gaps and runs again, until every recording passes or the purse,
     a Stop or loop detection ends it.
   - **The model's tool.** `core.run_offline` runs the Flow or steps offline and marks recordings replaced (deleted,
     with the reason noted on the Flow).
   - **Settings.** The `recordings` and `offlineEngine` settings resolve through
     `service/offline-settings/resolve.ts`, layered default < server < workspace < project < client < fluxnode < run,
     and each run records the value and the layer that set it.
   - **Reporting.** When a setting is off or there is nothing to run on, the run says so plainly. When recordings
     exist but the engine cannot run, the run fails with `flow_bootstrap.offline_engine_failed`.
   - **Lab and panel.** A live Lab run refuses to start with either setting off. The panel has toggles for both.
   - **Proof so far.** B10b's lane tests cover two recordings with different states repaired until both pass,
     `providerCalls [0, 0]`, replay skipping the engine, and both off-cases. Phase C has not yet proven it inside a
     real FluxNode run with measured call counts.
8. **Lab.**
   - The flow lanes, the created-Flow lane, live-llm settlement, clone mode (`exportFlow`/`importFlow` by Flow id),
     attempt-lane preflight and the panel suites run on FluxNode runs judged from run evidence.
   - Experiments that measured only removed modes are deleted (D9).
   - Test-runner `tsc` has 0 errors outside held files and the unbuilt domain dist (LabA).

## Per-worker summary

| Lane | Tier | Outcome | My verification |
|---|---|---|---|
| A1, A2, A2b, A4 (phase A) | Sonnet | Done | spot-checked at the cited lines |
| A3 (phase A) | Opus | Done | key lines checked |
| B1, B1b contracts | Sonnet | Done | contracts vitest 218 passed, build |
| B2 FluxNode service (+3 follow-ups) | Opus | Done | combined runs |
| B3 events | Sonnet | Done | combined run |
| B4 per-call runtime view | Opus | Done | runtime-selection tests 10 passed |
| B5 authenticated mount | Opus | Done | its tests; mount in place |
| B6 chat onto FluxNode (+3 follow-ups) | Opus | Done | combined run; I fixed 2 task tests (`bindEnvironments`) and corrected `chat-runs.md` |
| B7 wrapper (+2 follow-ups) | Sonnet | Done | 33/33 re-run (wave 1) |
| B8a, B8b removal and rule | Opus | Partial, gaps closed by B14, B15, B16 | Core audit passed; tsc 0 errors |
| B9a, B9b panel | Sonnet | Done | their scratch-config runs (stale-dist guard) |
| B10 (blocked D8), B10a recordings, B10b/c offline engine | Opus | Done | combined run |
| B11 SDK connection | Opus | Done | sdk tests per report |
| B12 keys, IAM, CLI (+2 follow-ups) | Opus | Done | IAM tests per report |
| B13 evidence, import, bind, by-flow, export (+3 follow-ups) | Opus | Done | B14's directory run |
| B14 resume carries on | Opus | Done | 1534 passed per report; my tsc 0 errors and audit pass |
| B15 web IAM rows | Sonnet | Partial (web check waited on B16, now done) | not re-run |
| B16 dead branches | Opus | Done | tsc 0 errors |
| D1, D1b extension | Sonnet | Done | extension tests 737 per report |
| D2a, D2a-2, D2b, D2c, LabA, LabB, LabC (Lab) | Sonnet, Opus | Done in owned paths | downstream audit (above) |
| D3 downstream rule | Sonnet | Done | `core-mirror` matches; rule tests 17 passed |

No tier escalations. D2a-2 stopped on context once and was re-dispatched as LabA to LabC.

## Lead's dev-failure list (four files in t1114's paths, plus three more you named)

| File | Before (Core dev 7552e2f93) | After (t1114 tree) |
|---|---|---|
| `panel-assistant/tests/register.test.ts`, `project-chat.test.ts` | 4 and 2 failing (em dash) | fixed by B8b (colon form, per the no-em-dash rule) |
| `conversations/assistant/tests/panel-assistant.test.ts` | 1 failing | fixed by B6 |
| `ui-components` chat, 12 tests | failing | fixed by B7 (stale tests): 944, then 946 passed |
| `fluxnode/tests/managed-hosts.test.ts` | 2 failing | fixed by B2: the strict JSON serializer threw on a spec without `runtime`, so it is now refused as `invalid_spec` |
| `programs/_shared/assistant/tests/generated-module.test.ts` | failing | **not done**: regenerate assistant tools after the dev merge (`FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1`), taking t1117's IAM regeneration from dev |

The "After" column comes from the lane reports. I did not re-run these files after the final wave.

## Remaining work (ready to brief)

**Lead actions:**
1. Merge Core dev and downstream dev into the t1114 branches.

**After the merge:**

- **T2.** Delete `framework/environments/permission/act-consequences.ts` and import `FLUXNODE_ACT_CONSEQUENCES` from
  `service/fluxnode/index.ts`.
- **Connection type.** Swap the local `FluxIQServerConnection` in `client-gateway-websocket/src/environment-client/`
  for the contracts type. Lift its `api-key` refusal only if the hello can carry the key.
- **T1.** Bind the real `environmentScopeAllows` and the `scope.start` check into B2's `environmentScope` port, failing
  closed.
- **Registry wiring in `runtime.ts`:**
  - `runtimes: fluxiq.runtimeBundles` for the FluxNode service;
  - `automationStudio.conversations.bindEnvironments(automationStudioConversationEnvironmentsOf(fluxiq.runtimeBundles, automationStudio.projects))`.

  **Until the second line lands, chat tasks that must register a new FluxNode refuse in production.**
- Regenerate the assistant tools, then re-run `generated-module.test.ts`.
- Narrow `framework/automation-service/public/index.ts` (the lead's go is pending). B8b removed only the dead line 10.

**Core defects found and not yet fixed:**
- `answer-first/attempt/run-attempt.ts` `carriedOn()` restores a never-published result, which blocks completion
  after a carry-on (B14). An `it.fails` test marks it.
- `programs/automation-studio/api/tests/answer-first-run-task-flow.test.ts` "Carry on" must drop its outer carry-on
  wrapper. B14 gives the exact fix.
- The `standing` principal kind can go once `apps/web/src/server/connect/key-principal-authority.ts:9` is dropped
  (B16).
- B16 listed dead candidate leftovers: `recoverStall`, context-window `currentFlow`, activity candidate words, the
  `fluxiq/automation/candidate-authoring` export.

**Downstream items:**
- `domain:build` fails with 6 errors in `domain/src/runtime/llm-evidence`, because Core no longer exports two types it
  uses (LabA). This must be fixed, and it is not in `domain/src/client`.
- `flow-lane/persisted-flow-run.ts` should read evidence `flowRuns` before the trail (LabA).
- `scripts/lab/live-guards/live-launch.mjs` still says `project` (guard drift that predates this task).
- Domain test files outside `client/` still name removed endpoints; they are listed in `d3-downstream-rule.md`.
- `apps/extension/e2e` cancel specs still name removed endpoints.

**Held files, lines for the lead after t1109** (detail in `laba-created-lane.md`, `labb-attempt-lane.md`,
`d2b-lab-experiments.md`, `d2c-lab-cleanup.md`):
- `cli.ts:16, 169-175, 184` and `:172-173`;
- `commands.ts:3`, the `--authoring-mode` lines `234-263`, `286-287`, `:40` and `:195`, and the barrel import at `:4`;
- `package.json` export lines 8, 10 and 14 (keep line 9);
- the `lab attempt` wiring to `runLabFluxNodeAttempts` in `continuation.ts` and `live/attempt/session.ts`;
- `run-attempt-command.ts`'s `withoutAuthoringMode` shim, to remove afterwards.

**Phase C** (not started; the lead's acceptance list applies). One Opus worker, provider-free, on merged code:
- **Library-lane harness.** A chat turn becomes a FluxNode run: exploration, then the offline engine after the draft,
  then a later attempt that replays with zero model calls. Record measured model-call counts for exploration,
  simulation and replay.
- **Engine coverage.** Every build and repair route goes through the engine when on. Each setting off gives a plain
  note. Recordings with a failing engine give a failure. A replay skips the engine. Two recordings are repaired until
  both pass, with zero provider calls. A replaced recording is deleted with its reason noted. The model's tool costs
  zero provider calls. Offline events arrive in order through the API and the SDK.
- **Other proofs.** The Lab refusal, the panel showing the Flow in the person's project, the rule failing on a second
  caller (already proven), and one ten-scenario fixture proof downstream with the web trace-state domain against a
  saved recording, with no browser.

**Docs:**
- After phase C, a hand-written `docs/fluxnodes/guides/replay-and-offline-building.md` with the measured counts,
  prominently linked.
- `docs/fluxnodes` already holds `runs-and-people`, `authenticating`, `chat-runs`, `reference/http-api` and
  `reference/sdk-connect`, plus the SDK README and the ui-components README. B8a, B8b and B16 corrected the
  architecture docs. Each lane report lists its docs.

## Open decisions (my recommendation in each)

- **Member Flow import.** Members may export but not import. I recommend allowing import into their own home project:
  the import writes only there, and the owner check already applies.
- **Long API-key runs.** A run's model calls stop paying when its key session expires (1 hour). I recommend moving the
  run to the person's newer valid session at release time, re-validated each time.
- **SDK refuses plain-http non-loopback URLs**, which is a breaking change for LAN self-hosting. I recommend allowing
  plain http only with an explicit `allowInsecureHttp` for `paired-client` and `panel-session`, and never for
  `api-key`.
- **Bare resume of `budget_out` is now refused** (`resume.no_budget_added`), as the carry-on rule intends. Clients send
  `addBudgetUsd`; keep it.
- **Prompt start shown verbatim.** The chat prompt now shows the start exactly as the client sends it, query included.
  Clients must keep tokens out of it. I recommend a screening note in the SDK docs.

## Packages whose public API changed (for versions)

- **`@fluxiq/contracts`:**
  - FluxNode run additions: `activity` and `offline` events, `context`, `addBudgetUsd`, `flow`, control, evidence,
    import, export by id, offline result, spec `recordings`/`offlineEngine`;
  - new `./connection` entry;
  - IAM catalog `variant`;
  - removed program-api inputs.
- **`@fluxiq/sdk`:**
  - new `./client` entry and connection;
  - new methods;
  - **breaking:** http non-loopback is refused, and `follow` behaviour changed.
- **`fluxiq`** (**breaking**): 14 endpoints removed; non-answer-first modes removed; `runRuntimeSession` and
  `startRuntimeSession` removed; `runAutomationStudioRecordedTraceSession` export removed; FluxNode service API
  additions; offline settings; key-session principal.
- **`@fluxiq/ui-components`:** FluxNode wrapper exports, `followRun`, `mode`.
- **`@fluxiq/client-gateway-websocket`:** unchanged.

Dependencies added: `@fluxiq/sdk` to `apps/web` (workspace) and to `apps/extension` (link). Each lockfile gained 3
lines.

## Commands I ran (selected)

- Core `tsc --noEmit` (packages/fluxiq, `--max-old-space-size=8192`) -> 0 errors (final).
- Core `node scripts/structure-audit.mjs` -> passed (441 warnings, 1335 baselined); "17 baseline entries can be lowered".
- Downstream `node scripts/structure-audit.mjs` -> 1 violation, the held `commands.ts:4`.
- Contracts `npx vitest run src/fluxnode src/connection` -> 37 files, 218 passed (after I reused the connection
  `clientSettings` schema in `run/context.ts`).
- Wave-3 combined fluxiq vitest -> 343 files, 2157 passed, 1 failing test (since fixed by B8b).
- Built Core packages for downstream (contracts, sdk, fluxiq, client-gateway-websocket, ui-components) -> exit 0.

## Not verified

- No live, Lab, browser, panel or provider run. That was by brief.
- A full re-run of every changed test directory after the final wave. Lane-level runs only, on a machine saturated by
  t1113's suites.
- Web tests against a fresh dist: lanes used scratch source-alias configs because of the stale-dist guard.
- Downstream test-runner tests through its own script (dist builds blocked by `domain:build`).
- Phase C in its entirety.
