# B10: Simulation in the default Answer First attempt

## Outcome

Partial. The simulation hook is blocked by a defect in the approved design (D8). Everything that does not depend
on where the recording comes from is done.

- **Blocked: the hook in `ending.ts` and the trail-to-trace adapter (`attempt/simulate/`).** The attempt's call
  trail cannot feed the state engine. The engine answers the Flow's **gateway commands** from **recorded wire
  answers**. The trail holds **LLM tool calls** and the judge's projection of their answers. These are different
  levels, and no adapter can rebuild one from the other. Built anyway, the hook would give every web attempt a
  wrong `simulation` verdict, and the person would see it. I did not build it, and I did not create the `simulate/`
  directory.
- **Done:** the two stale comments; the optional `traceStateDomain` domain port in Core; the downstream fill with
  `webTraceStateDomain`; a downstream test of that fill.

## Why D8 does not work (traced; this is the open question for the lead)

1. **What the state engine needs.** `runAutomationStudioOfflineStateTrial` (`service/offline-trial/state/run.ts:49`)
   loads `ClientGatewayTraceStateEngine` from a `ClientGatewayTraceStore` trace: recorded `server.execute_action`
   operations (`actionType`, `target`, `parameters`) and their `client.action_result` payloads. It answers each
   gateway command the saved Flow sends by comparing the domain's `canonicalKey` of the command with each recorded
   operation. It reads answers through the domain's `readAnswer`. The web domain's `readAnswer` reads the wire
   payload: `payload.url`, `payload.extracted` and `payload.validation`
   (`domain/src/runtime/offline-reads/state-domain/answer-reading.ts:20-38`).
2. **What the trail holds.** `run.trail` is `AutomationStudioResultTrailStep[]`
   (`runtime/result-verification/contracts/run-trail.ts:14-33`): `did`, `on`, `asked`, `outcome`, `where`, and
   `found`. `found` is the LLM-facing evidence minus its location (`run-trail/of/call.ts:17-37`). The call chain's
   raw material (`attempt/call-chain.ts:108-130`) is the model's tool call and the domain's
   `AutomationStudioLlmEvidenceToolExecutionResult`. That result is also LLM-facing: `evidence` and `draft`
   (`actionId`/`input`/`ranWith`), but no wire payload.
3. **One tool call is several gateway commands.** Each web tool call sends its own commands through
   `WebLlmEvidenceGateway.executeAction` and keeps the raw `ClientActionResult` inside the domain:
   - `actAndCapture` sends the act, then `web.dom.capture_snapshot` after it (`llm-evidence/capture.ts:734-741`);
   - `captureEvidence` sends a `capture_snapshot` (`:548`);
   - the node-run path adds navigation, re-reads and reacquires (`node-run/reach-page/reach-page.ts:44`,
     `node-run/retries/*.ts`).

   So the trail can say neither which gateway operations happened nor what they answered.
4. **The consequence.** An adapter that guessed `actionType = draft.actionId`, `parameters = draft.ranWith`, and
   `payload = evidence` would answer the Flow's reads with payloads that `readAnswer` reads as having no rows and no
   position. The Flow's record output would find no records, and its snapshot commands would not appear at all. The
   verdict would be `failed` or `inconclusive` on practically every web attempt, and the UI shows it as "checked
   against my recording" (`attempt-store/outcome-of-record.ts:86`). That is a wrong answer that is hard to detect,
   so I stopped.
5. **The product has no gateway-level record.** `programs/_shared/runtime.ts:183-203` builds the product
   `ClientGatewayService` with no trace source, because tracing is off in every product deployment. The only
   recording at the level the engine needs is the gateway tap.

### Ways forward (each needs paths outside B10; the lead decides)

- **A. A gateway trace per attempt, in memory only (my recommendation).** The product gateway always gets a capture
  source whose episodes go to a memory store. `withAutomationStudioGatewayTraceBuildActivity` already opens an
  episode per build (`runtime/recording/gateway-trace/wiring/build-activity.ts:24-43`). The episode is dropped after
  the simulation, so nothing is stored. That answers D8's storage concern, and secret screening matters much less
  when nothing is persisted. This is exactly the Lab's "exploration" arm
  (`packages/test-runner/src/offline-trial-experiment/state-rule/engine/replay.ts:110,174`), the only configuration
  anyone has measured. It touches `programs/_shared/runtime.ts` and the gateway-trace wiring (host/episodes), and
  the hook then passes `source: { store: <memory store>, traceId: <the build's episode> }` to the unchanged runner.
- **B. The domain carries its wire calls.** A new carried-never-shown member on
  `AutomationStudioLlmEvidenceToolExecutionResult` (every gateway command and answer the call made), filled by the web
  domain's evidence gateway and collected by the call chain into a memory trace. This touches `runtime/llm`
  contracts and the web domain's `llm-evidence` code. It holds whole page snapshots in memory per call. It is larger
  than A and duplicates what the tap already does.

Either way, the hook needs two more pieces I traced but could not settle:

- **Candidate trial ports.** The trial-ports seam would supply them: `AutomationStudioServiceTrialCollaboratorRegistry.of(owner)`
  plus `automationStudioServiceTrialEnvironment` and `automationStudioWholeTrialPorts` (`service/trial-ports/`), the
  same seam `flow-run/engine-of.ts` uses, with a judge port that calls no model.
- **The gateway.** The hook needs an `AutomationStudioOfflineTrialGateway` for the matcher session. The attempt
  input has no gateway today, so either the service hands one in (outside B10) or the hook makes a private
  `ClientGatewayService` with a private `RuntimeService` transport. The private gateway reaches no live client by
  construction, but it needs graph options with that runtime service swapped in.

## What changed and why

Core (`C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/packages/fluxiq/src/`):

- `framework/automation-service/service/answer-first/attempt/round.ts` line 2: now says the framework drafts the
  Flow from the calls that worked and the model edits it (D1, t1037).
- `framework/automation-service/service/answer-first/attempt/draft-save.ts` line 1: now says the steps the
  framework drafted from the calls that worked and the model edited (t1037).
- `runtime/native-nodes/native-node-runtime.ts`:
  - `AutomationStudioDomainTargetHooks` gains optional `traceStateDomain?: ClientGatewayTraceStateDomain`.
  - New `bindTraceStateDomain(domainId, domain): this` binds it, refusing a different one already bound, as for
    any target reading.
  - A later `register` keeps it, because `mergedTargetHooks` spreads the registered hooks.
  - Why a method and not a bundle key: the bundle type lives in `framework/automation-service/nodes/`, outside my
    paths.

Downstream (`C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/domain/src/`):

- `host.ts`: the native runtime the host binds now chains
  `.bindTraceStateDomain(manifest.domainId, webTraceStateDomain)`.
- `tests/trace-state-port.test.ts` (new): registering the web domain binds a runtime whose
  `getTargetHooks(WEB_AUTOMATION_DOMAIN_ID).traceStateDomain` is `webTraceStateDomain`, with the bundle's own
  readings still present.

Nothing reads `traceStateDomain` yet. It is the domain half every variant of the hook needs.

## Commands run and observed results

- `npx vitest run src/framework/automation-service/service/answer-first` (packages/fluxiq) -> `Test Files 2 failed
  | 205 passed (207)`, `Tests 2 failed | 1414 passed (1416)`, 1428 s. The two failures fail again when rerun alone
  (`Tests 2 failed | 10 passed (12)`), so they are not flaky. Neither is in a path I changed:
  - `rows/tests/row-sink-real-store.test.ts` > "reloads an actual zero-row read's schema…": the received object has an
    extra `source: { datasetCaptures: [], sourceState: "legacy_unknown" }`. The test was last changed `c7b2c989a`
    on 2026-11-23. The record-source code that produces `legacy_unknown` was committed later: `bc7be576c`
    (2026-11-28, `engine/automation/records/source/*`) and `e5b289429` (2026-11-30). So a committed change predates
    me.
  - `tests/endings/tests/stalls.test.ts` > "a provider silent then back…": the line "Waiting for th…" is said 6
    times, where 3 are expected (line 132). `git diff --stat HEAD` over `answer-first/`, `datasets/` and
    `runtime/llm/` shows only my two one-line comment edits. My one code change (`runtime/native-nodes`) is additive
    and is reached only by `bindTraceStateDomain`. I did not prove which commit broke this test.
- `npx vitest run src/framework/automation-service/tests/native-node-runtime.test.ts` -> `36 passed (36)`.
- `pnpm --filter fluxiq check` -> exit 2, two errors, both in another worker's untracked
  `service/runtime-selection/tests/slots.test.ts` (73,25 TS2559 and 89,43 TS2353). None are in my files.
- `node scripts/structure-audit.mjs` (Core) -> `6 violation(s) across 6 rule(s)`, all in other workers' in-flight
  files:
  - `ui-components/src/chat/tests/` directory-files;
  - `chat/fluxnode/follower.ts`, failure-as-empty and swallowed-failure;
  - `chat/conversation/controller.ts` imports;
  - `runtime-selection/tests/slots.test.ts` statement-packing;
  - web-domain-wording "You have the page" in `ui-components/src/chat/controls/hold-control.ts` and
    `chat/fluxnode/held.ts`.

  Grepping the audit for my three files finds nothing.
- `node scripts/check/core-build.mjs` (downstream) -> stale: Core's contracts, fluxiq and ui-components inputs had
  changed.
- `pnpm --filter @fluxiq/contracts --filter fluxiq build` (Core) -> exit 0. The fluxiq build is "not stamped,
  because inputs changed while it ran" (another worker edited `packages/fluxiq` during it).
- `pnpm --filter @fluxiq-web-extension/domain exec tsc --noEmit -p .` -> exit 0, no output.

## Not verified

- I did not run the new downstream test (`trace-state-port.test.ts`). The domain's `test` script runs Core's
  freshness gate first, and that gate is still stale for ui-components and client-gateway-websocket, which I did not
  build. It typechecks under `tsc -p .` (the src config). `tsconfig.test.json` was not run.
- Which commit broke `stalls.test.ts`.
- The brief's tests (a)-(c) for the hook do not exist, because the hook does not exist.
- Whether option A's per-attempt memory episode gives reliable verdicts on real answer-first traces. The Lab's
  exploration arm measures this; I did not read its results.

## Open questions or contradictions found

1. **D8 contradicts the code (above).** The lead must pick A, B or another recording source before the hook can be
   built. Both A and B touch paths this brief marks must-not-touch or does not own (`programs/_shared/runtime.ts`,
   gateway-trace wiring, `runtime/llm` contracts, the web domain's `llm-evidence`).
2. **Where the hook gets a gateway.** The attempt input has none. The design needs one: handed in by the service,
   or a private one.
3. **Dataset evidence in the run.** Whatever the source, a simulated run writes datasets through the trial ports'
   `onRecordBatch`. With the service's real `runDatasets`, the simulation's trial run would add datasets to the
   project. That needs a decision (a separate run id is already given by `newRunId`, but its rows would still be
   stored).
4. **Reference for the verdict.** `reference: "judged_yes"` fits only an `achieved` ending confirmed by a judge or a
   caller's check. `taken_unverified` and the zero-call replay acceptance should map to `"unjudged"`, which gives
   `inconclusive`.
