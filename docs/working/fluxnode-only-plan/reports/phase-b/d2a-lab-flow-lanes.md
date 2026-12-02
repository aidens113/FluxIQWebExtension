# D2a: Lab flow lanes onto FluxNode runs (t1114 phase B)

## Outcome

Partial. Item 2 (live-run refusal) is done. Item 1 is done for its foundation only: the Lab now has one SDK door (`flow-lane/fluxnode-run/`)
that builds, replays, proves continuation and counts model calls, but the legacy call sites in my files (build-proposal, persisted-flow-run,
existing-flow-run, run-scenario, review/candidate promotion, http-control, isolated-flow-importer) are NOT yet switched to it. The reason is
a Core gap, not effort: see "Blockers".

## What changed and why

### Item 2: live-run refusal (done)
- `scripts/lab/live-guards/launch-settings.mjs` (new): `describeLaunchSettings(args, env)` reads the recordings and offline-engine values a launch
  would use: `--recordings`, `--offline-engine`, `--no-tracing`, `--no-recordings`, `--no-offline-engine`, and env `FLUXIQ_CLIENT_GATEWAY_TRACE`,
  `FLUXIQ_RECORDINGS`, `FLUXIQ_OFFLINE_ENGINE`. Default is on. A value that is not clearly on is read as off (fail closed).
- `scripts/lab/live-guards/rules/offline.mjs` (new): rule `offline`, NOT overridable (no override file works), refuses with plain words
  ("a live run uses recordings and the offline engine, and the offline engine would be off for this run (set by client: --offline-engine)").
- Wired: `rules/index.mjs`, `rules/guard-state.mjs` (RULE_NAMES, `settings` in the guard state), `evaluate-live-guards.mjs`, `admit-live-run.mjs`, `index.mjs`.
- Tests: `tests/rules.test.mjs` (2 new, state helper gets `settings`), `tests/admit-live-run.test.mjs` (1 new, end to end over real files, override file ignored).
- Second check at result level: `offlineSettingsOffReason(result)` fails a run whose own `offline.settings` says off.

### Item 1: FluxNode run foundation (new `packages/test-runner/src/flow-lane/fluxnode-run/`, exported from `flow-lane/index.ts`)
- `connectLabSdk({url, credential?, fetch?})`: `FluxIQ.connect` with the Lab's client settings `{recordings:true, offlineEngine:true}` on every run.
- `connectPanelSessionSdk({origin, sessionCookieValue()})` + `panelSessionFetch`: an SDK client over the Lab's panel session (cookie and origin added, Node has no cookie jar).
- `labFluxNode({name, goal, start, host, budgetUsd, check?, outputs?})`: a `web-automation` node; no option that turns either setting off.
- `runLabFluxNodeAttempts(sdk, node, {attempts, signal, onAttempt})`: `lab attempt --attempts N` semantics. Attempt 1 builds; each later attempt is proven
  to start from exactly its predecessor's saved Flow (flowId, flowVersion, stepsDigest via `exportFlow`) and to have `path === "replayed"` on that flowId;
  model calls (`cost.calls`), usd, duration, offline-engine counts are recorded per attempt; series stops at the first not-achieved, broken continuation or
  off-setting.
- Test: `fluxnode-run/tests/run-lab-fluxnode-attempts.test.ts` (4 tests, stand-in SDK, provider-free).
- Deliberately NOT added to `ExistingFluxIQControlClient` (file is exactly at the 800-line cap).

## Commands run and observed results
- `pnpm exec tsc -p tsconfig.json --noEmit` (test-runner) -> no error in my files. Remaining errors are others'/pre-existing: unbuilt `@fluxiq-web-extension/domain/node` and `browser-host/reaper` modules (many files incl. flow-lane/creation/authored-nodes.ts, secrets.ts, declared-secrets.ts), `automationStudioConversationCandidateDraftSaid` missing from `fluxiq/automation` (candidate-outcome.ts:39, build-from-chat.test.ts:4, a Core-side removal), fluxnode-host-proof/engine.ts, run-scenario/window-capture/find-browser-process.ts.
- Node test on my attempts test (esbuild bundle, `node --test`) -> "# pass 4 / # fail 0".
- `node --test scripts/lab/live-guards/tests/*.test.mjs` -> "# tests 64 / # pass 63 / # fail 1". The one failure is `facility-failure-run.test.mjs` "a Core refusal before any provider call records its status and screened sentence" (the `refusal` text for `update-flow-settings`/400 is missing); it does not touch the rules or settings I changed. Not confirmed pre-existing (no git stash allowed).
- `node scripts/structure-audit.mjs` -> FAILs exist elsewhere (others' lanes: extension background/panel fluxnode-run, commands.ts); `FAIL` grep over my paths (fluxnode-run, flow-lane, live-guards, http-control, run-scenario, existing-*, isolated) -> none. My first run had 3 FAILs of mine (800-line cap, `lab-` prefix, statement packing); all fixed.

## Not verified
- No live, Lab, browser, provider or panel run. No real Core: `connectPanelSessionSdk` (cookie + origin accepted by the B5 mount's panel-session / CSRF check) is untested.
- `path === "replayed"` as the proof of "ran the predecessor's Flow" relies on Core's `path` and `exportFlow.stepsDigest` semantics; tested with stand-ins only.
- The `facility-failure-run` failure above.

## Blockers: why the legacy call sites were not switched (needs a decision)
1. **No FluxNode run evidence read.** Every lane judge in my files (`persisted-flow-run.ts` `PersistedFlowRunOutcome`, `existing-flow-run.ts` `ExistingFlowExecution`, `run-scenario.ts` existing/clone modes, `flow-lane/creation/lane.ts`) is built from Core runtime-session reads: `get-flow-run-detail`, `list-flow-run-actions`, `list-flow-run-events`, datasets, recovery. A FluxNode run id is not a runtime-session id (nothing in `service/fluxnode/` maps one to the other), and `FluxNodeRunResult` carries only outputs, cost, path, flowId, projectId, attemptId, datasets refs, offline. Switching the trigger and keeping those reads would read the wrong run; dropping them would silently lose `assertFlowActions`, recovery attribution and dataset judging. Needs: a FluxNode run read of actions/steps/recovery (or a `runtimeRunId` on the result), decided by the lead/Core.
2. **Clone mode / `isolated-flow-importer.ts`.** It imports an existing Flow into an isolated project through `create-project`/`create-flow`/`save-flow`. The FluxNode API has `exportFlow` but no import, so there is no FluxNode replacement for cloning a Flow.
3. **Direct build (`build-proposal.ts`, `review-proposal.ts`, `candidate-outcome.ts`, `blank-flow.ts`).** The whole proposal/candidate/review lifecycle (`generate-flow-bootstrap-adaptation`, `review-flow-adaptation`) has no FluxNode counterpart: a FluxNode build saves the Flow directly. The "test-only direct build" would be replaced by `runLabFluxNodeAttempts`, which removes about 3.8k lines of `flow-lane/creation` plus their tests, `lane.ts`, `run-scenario`'s creation branches and `candidateOutcome` consumers; that is a deletion/rewrite larger than this brief and touches files t1109 holds.
4. **`executeClientAction`** (`http-control/index.ts:164`): no FluxNode "single act" run exists. Remaining callers: `core-action-probe/prove-core-action-round-trip.ts` (not mine). The perturbations caller is already deleted by another lane.
5. **Held files needed for the rest:** `src/commands.ts` (`--no-tracing` on `replay`, `lab attempt` wiring to `runLabFluxNodeAttempts`), `src/environment.ts` (`paths.tracing === false` sets `FLUXIQ_CLIENT_GATEWAY_TRACE=0`; I-7 says no switch may turn recordings off, so it should be removed), `src/attempt-lane/**` (the live `lab attempt` series should call `runLabFluxNodeAttempts`).

## Open questions
- Should `lab attempt --attempts 4` call `runLabFluxNodeAttempts` directly (needs t1109's `commands.ts`/`attempt-lane`), and is a replay's continuation proof `path === "replayed"` (mine) or also zero calls (the host proof's rule)? I report calls and do not require zero.
- Env names `FLUXIQ_RECORDINGS` / `FLUXIQ_OFFLINE_ENGINE` in the guard are invented refusals (nothing sets them today); delete if unwanted.
- Core `fluxNodeRunContextSchema.clientSettings` duplicates `fluxIQClientSettingsSchema` (from B11 report), unchanged here.
