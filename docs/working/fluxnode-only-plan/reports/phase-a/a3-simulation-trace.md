# A3: Simulation and framework draft in the default Answer First attempt

Read-only trace of Core at `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ` (HEAD `5206f4085`). Paths below are
relative to `packages/fluxiq/src/` unless they say otherwise. "Traced" means I read the code at that line.
"Inferred" means I reasoned from code I read but did not run.

## Outcome

The path map's claim was half right.

- **Framework draft: refuted.** The framework draft (t1037) runs in every evidence-loop round, and the default
  Answer First attempt is made of those rounds. The model only edits the draft. It is not limited to other modes.
- **Offline simulation: confirmed for the default create path, with two corrections.**
  1. Neither simulation implementation is reached by an Answer First attempt.
  2. The one simulation wired into a build (P6 "offline-first") is reached by candidate and project builds. In the
     default configuration, an *extend* (improve) build becomes a candidate build, so the default product can reach
     it, but only when gateway tracing is on.

     The simulation that matches the user's 2026-11-03 rule is the state-engine simulation: it replays one
     exploration's recording by page position and acts done. It is wired into no Core path. Only the web repo's Lab
     experiment calls it.
  3. `offline-first`, `offline-trial` and `candidate-trial` are service directories, not authoring modes. The modes
     are `legacy | candidate | project | answer-first` (`flows/authoring/model/authoring-mode/authoring-mode.ts:47`).

## 1. Call graph of the default attempt (traced)

The default mode is `answer-first` (`authoring-mode.ts:52`). An `extend` request under `answer-first` becomes
`candidate` (`flows/authoring/model/authoring-mode/build-authoring-mode.ts:19`;
`service/flow-bootstrap-commands/generation/request.ts:90`). A FluxNode run always asks for `answer-first`
(`service/fluxnode/run-fluxnode.ts:123-126`). The service turns caller options into answer-first
(`framework/automation-service/service.ts:1483`).

```
service.generateFlowBootstrapAdaptation                      service.ts:1483
  withAutomationStudioGatewayTraceBuildActivity              runtime/recording/gateway-trace/wiring/build-activity.ts:24
    (opens a traced "exploration" episode build.<uuid> only when tracing is installed, :26-43)
  generateFlowBootstrapAdaptationInternal                    service.ts:1484
    ...common prep: binding, instructions, provider, purse   :1493-1563
    authoringMode === "answer-first" -> runAutomationStudioAnswerFirstAttempt   service.ts:1569
    else candidate|project -> whole trials + candidate draft / project build    service.ts:1569-1574
runAutomationStudioAnswerFirstAttempt                        answer-first/attempt/run-attempt.ts:89
  opened(): opening (route build|use|repair), act record, row sink, result feed,
            completion check, call chain, permission gate     run-attempt.ts:172-372; opening.ts
  stagedThenRounds                                            run-attempt.ts:141-155
    automationStudioAnswerFirstFlowStage   (later attempt, route "use" only)   attempt/flow-stage.ts:66-73
      automationStudioAnswerFirstFlowRun: the saved Flow, LIVE on the real engine,
        no model (runAutomationStudioDetachedCandidate, live environment)      flow-run/flow-run.ts:1-8,169-171
      judged(): one judge call, or a zero-call acceptance on the record          flow-stage.ts:150,159-164;
                                                                                 completion/replay-stands.ts:1-25, replay-of.ts
    automationStudioAnswerFirstRounds      (first attempt; later attempt if the run was not the result)
                                                                                 attempt/rounds.ts:61,93-135
      automationStudioAnswerFirstRound -> runAutomationStudioLlmEvidenceLoop   attempt/round.ts:52,160
        dryRun:false, rerunsInPlace, draft:{seed, carried, resultRead, acts...} round.ts:103-139
  automationStudioAnswerFirstFinish                                              attempt/ending.ts
    saveDraft: assemble the steps and save them as an unverified candidate draft  ending.ts:62; draft-save.ts:42-60
    storedEnding, remember (task memory: steps and label for the next attempt)    ending.ts:69-70
    applyProven: write into the person's Flow only when a later attempt's whole
                 run proved this exact steps digest                               ending.ts:71; apply-proven/apply-proven.ts:41-52
```

**Who writes the Flow.**

- During the rounds, the framework writes the draft. The model edits it (section 3).
- At the end, the framework assembles and saves that draft as a candidate draft (`draft-save.ts:50-60`) and keeps the
  steps in task memory.
- The person's Flow changes only through `applyProven`, on a later attempt whose live whole run was judged (or
  accepted on its record) (`apply-proven.ts:48`; `attempt-store/outcome-of-record.ts:84`).
- Repair is done by a fresh live round on the repair model role (`round.ts:159-160`).
- Zero-call reuse means two things:
  - the saved Flow's run makes no model call (`flow-run.ts:5-8`);
  - the judge is skipped when the replay matches its judged whole run (`replay-stands.ts:1-25`).

## 2. Offline simulation: every implementation (traced)

| # | Implementation | Entry | Reached by | Default attempt? |
|---|---|---|---|---|
| A | P6 offline-first trial (strict trace matcher) | `service/offline-first/whole.ts:27` (`automationStudioOfflineFirstWhole`), `offline-first/subflow.ts:45`; runner `service/offline-trial/run.ts:34` (`runAutomationStudioOfflineCandidateTrial`) over `offline-trial/matcher-session.ts:58` | candidate and project builds, through `project-build/whole-trials.ts:88` (built at `service.ts:1573` for both) and `project-build/subflow-trials.ts:114` (project). The trial gate asks it at `runtime/flow-authoring/bootstrap/candidate/trial/gate.ts:464,616-621` | **No.** No answer-first module imports it (grep over `answer-first/` and `runtime/answer-first/`). It is reachable in the default config only through extend builds, which run as candidate. |
| B | State-engine simulation ("Answer First, the Simulation") | `service/offline-trial/state/run.ts:49` (`runAutomationStudioOfflineStateTrial`) over `client-gateway/trace-state/engine.ts` | No Core caller. Its header says "Wired into no live path" (`state/run.ts:10`; `state/index.ts:1-2`; `trace-state/engine.ts:33-34`). The only caller is the web Lab experiment `packages/test-runner/src/offline-trial-experiment/state-rule/engine/replay.ts:13` | **No.** |
| C | Strict recorded-trace session (public) | `service/recorded-trace-session/session.ts:6` (`runAutomationStudioRecordedTraceSession`), exported at `framework/automation-service/public/index.ts:10` | No Core caller. Downstream, the Lab's `packages/test-runner/src/recorded-attempt-replay/product-runtime.ts:76` replays a whole recorded build with recorded model replies (Lab only) | **No.** |

**What each consumes.**

- **A** reads a client-gateway trace from `ClientGatewayTraceStore`. The trace is the latest eligible *live candidate
  trial* of the same candidate, never the exploration (`offline-first/sources.ts:1-16`; `whole.ts:34,41-42`). With no
  live trial yet, it answers `no_live_source` and the trial runs live.
  - It refuses the `exploration` phase (`matcher-session.ts:53`).
  - It asks the judge, a paid call, about the offline run (`offline-trial/run.ts:15-16`).
  - Only an offline `no` or `execution_failed` is kept. An offline yes never stands (`bootstrap/offline-first/gate-step.ts:6-11`).
- **B** answers the run's commands from *one exploration's recording* by page position and acts done.
  - `upToFirstChild` cuts a saved build's exploration at its first trial. The header says "Answer First's does not"
    go on around trials (`trace-state/engine.ts:27-31`).
  - Its verdict is pure. No judge decides it: hand it a judge port that calls no model (`state/run.ts:8-10`).
  - It needs a `reference` (whether the recording's own result had a live yes, `state/run.ts:28-29`).

**Where recordings come from.** Every build, Answer First included, runs inside a traced "exploration" episode whose
id is the build id (`build-activity.ts:1-7,30-43`). This happens only when tracing is installed:
`FLUXIQ_CLIENT_GATEWAY_TRACE` is unset/off in the product and on in the Lab
(`runtime/recording/gateway-trace/environment.ts:1-7`; `from-environment.ts:23-27`; `programs/_shared/runtime.ts:189-190`).
The P6 host is installed only inside that enabled host (`runtime/recording/gateway-trace/wiring/host.ts:85-87`), and
`FLUXIQ_OFFLINE_TRIALS=0` turns it off (`offline-first/installation.ts:6,30-32`). So in the product as shipped, A has
no installation and B would have no recording.

**A contract slot exists but is never filled.** `AutomationStudioTaskAttempt.simulation`, meaning "checked against my
recording, not yet run live", is defined at `packages/contracts/src/task-attempts/task-attempt.ts:57-71,114`. The
saved state reads it at `answer-first/attempt-store/outcome-of-record.ts:86`. The UI has words for it
(`packages/ui-components/src/chat/answer/words/saved-words.ts`). No module in `packages/fluxiq/src` sets it: a grep for
`simulation:` outside tests finds nothing. The witnesses module cites "study-simulation" (`answer-first/witnesses/witnesses.ts:5`).

## 3. Framework draft (traced: built, and in the default path)

- **Composer.** `runtime/flow-authoring/draft/compose/compose.ts:1-38,53` (`automationStudioFlowDraftCompose`) and
  `in-place.ts:15`. It applies six ordered rules: replaced, look, or did_not_work; not_the_result; undone; dead_end
  and after-result; repeat; superseded loop. That matches "what landed, in order, dead ends dropped".
- **Evidence loop.** `runtime/llm/evidence-loop.ts:158,173` (`composeDraft`) runs after every append (`:175-182`) and
  every rerun (`:479`). It is unconditional, except for `discoveryOnly` (`:175`), which requires `draft:false`
  (`:134`). The result read comes from `evidence-loop/framework-draft/read-tests.ts:1-18`.
- **Model edits.** The model gets seven edits through `amend_draft`
  (`runtime/flow-authoring/draft/amendment/edits/changes.ts:1`). The model is told this at
  `runtime/flow-authoring/draft/entry.ts:72-78` ("Core drafts the Flow from the calls that worked…").
- **Answer First uses it.** Every round passes `draft:{…}` with `resultRead` (`attempt/round.ts:124-139`), and
  `decide.ts:113-115` says "The framework drafts the Flow from the calls that worked (t1037), so every call joins it".
  It is also used in candidate and project builds, which run the same loop.
- **Stale comments.** `round.ts:2` ("the draft on with the model authoring (D1)") and `draft-save.ts:1` ("the steps
  the model authored") predate t1037. They say the opposite of the code.

## 4. Environment neutrality

**Framework draft (traced): neutral.**
- `compose/*` imports only draft-local modules (`compose.ts:40-48` and the sibling imports). It works on
  `AutomationStudioFlowDraftStep` facts that the host states on each call.
- `read-tests.ts` uses Core's `readRows` key or the domain's declared `readRowsKey` and column keys, never values
  (`read-tests.ts:16-18,26`).
- Its comments use "page" as vocabulary, not as a dependency.
- Ports: the binding's `readRowsKey`, `namedColumns` and `resultRead` (`round.ts:91,123,129`).

**Simulation B (traced): Core side is neutral; the domain half lives in the web repo.**
- `ClientGatewayTraceStateDomain` (`client-gateway/trace-state/types.ts:64-77`) defines `labelCall`, `pageMoveForm`,
  `canonicalKey`, `siblingKey`, `waitMs`, `readAnswer`, `isOneTimeLayerAct`, `handleScope`, `unansweredCall`,
  `computeRead` and `recordedAnswerFits`. The index says it is "Domain-neutral" (`trace-state/index.ts:6-7`).
- The only implementation is the web domain's `webTraceStateDomain`
  (`!FluxIQWebExtension/domain/src/runtime/offline-reads/state-domain/web-trace-state-domain.ts:14`).
- It is not exposed through the domain target hooks Core reads (`getTargetHooks`): a grep for `traceStateDomain`
  finds no Core match.
- B and A both assume the domain's traffic goes through the **client gateway**: the trace store, the
  `attachScopedSession` socket and the session view (`offline-first/contracts.ts:27-32`).
- Not verified: whether a FluxNode's runtime talks to its client through the client gateway. If it does not, its
  traffic is not recorded and neither simulation can run.

**Simulation A:** same gateway dependency, plus a live trial first.

## 5. Design: the smallest change for every client (inferred from the traced code)

**Framework draft: no change needed.** It is already in the default path. Only fix the two stale comments.

**Simulation: one hook, at the end of the first attempt.**

1. **Hook.** In `answer-first/attempt/ending.ts` (`automationStudioAnswerFirstFinish`), after
   `automationStudioAnswerFirstSaveDraft` returns `saved` (`ending.ts:62`) and before `storedEnding` (`:69`):
   - Run `runAutomationStudioOfflineStateTrial` (`offline-trial/state/run.ts:49`, reused unchanged) on the saved
     candidate. The trace is this attempt's own episode: the build id from `build-activity.ts:30` and the store from
     the installed host.
   - Use `phase:"test"` and `upToFirstChild:false`, with `reference` = the attempt's own `achieved`.
   - Use a judge port that calls no model.
   - Write `run.simulation = {verdict, flags: stepGaps.length}` so the existing `simulation` slot is filled. The
     attempt row writer then carries it (`attempt-store/outcome-of-record.ts:86` already reads it).
   - Gate: route `build` or `repair`, no `prior`. Skip when the route is `use` and the Flow run reached its end
     (`flow-stage.ts:150`), so zero-call reuse is untouched.
2. **New.** A domain port: an optional `traceStateDomain` on the domain target hooks (Core types), filled by the web
   domain with `webTraceStateDomain`. A domain with none gets `verdict:"not_run"`. Add one small Core module beside
   `draft-save.ts` (e.g. `attempt/simulate.ts`) that builds the input and maps the outcome.
3. **Recording.** B needs the exploration trace. Two options:
   - Turn capture on for answer-first episodes in the product. This is a trace-retention and payload-screening
     decision (`gateway-trace/payload-screen.ts`) for the lead.
   - Feed B from the attempt's own trail. Every call and answer already passes through the call chain
     (`attempt/call-chain.ts`, `trailed` at `run-attempt.ts:320`). That needs a trail-to-`ClientGatewayTraceOperation`
     adapter: larger, but it would be truly client-neutral.
4. **"Improve" with it (phase 2, not smallest).**
   - On `failed` with step gaps, start one fresh round that is told the gaps. The note goes through
     `automationStudioAnswerFirstRoundNote`, like `refusedAgainNote` (`rounds.ts:133,138`).
   - Its forward runs execute in the trace environment, so repairs are proven offline. This spends model calls but
     no live calls, and it must keep "only result or budget ends a task".

**Reused:** `runAutomationStudioOfflineStateTrial`, `ClientGatewayTraceStateEngine`, the matcher session lifecycle, the
`simulation` contract fields, and the UI words.

**Risks.**
- **Spend.** B calls no model if the judge port is a stub (`state/run.ts:8-10`). Do not reuse A, which pays a judge.
  A phase-2 repair round spends purse money.
- **Zero-call reuse.** A simulation must never change `steps`, `stepsDigest`, `label` or `provenWhole`; otherwise
  `replay-stands.ts` reads `flow_not_proven` or `shape_differs` and pays a judge each replay. Keep it read-only in
  phase 1. `trust.ts:5` already says a simulated pass is never proof.
- **Latency.** It runs after the result is stored or answered. Do it after `storedEnding` if the person must not wait.
- **Tracing.** Turning capture on in the product has storage and secret-screening implications.
- **Gateway.** A FluxNode client not on the client gateway gets `not_run` (not verified).

**Provider-free tests that would prove it.**
- (a) `answer-first/attempt/tests/simulate.test.ts`: a fake binding records calls into `ClientGatewayTraceMemoryStore`
  with a stub state domain. The first attempt ends `achieved` with `simulation.verdict:"passed"`, and
  `purse.spentCalls()` is unchanged across the simulation.
- (b) A draft step absent from the recording gives `failed` or `inconclusive` and `flags>0`, with the steps digest
  unchanged.
- (c) Tracing off, or no domain port, gives `not_run`, and the attempt is otherwise byte-identical.
- (d) Regression: the existing `completion/tests` replay-stands suites and `attempt/tests/caller-replay.test.ts` still
  accept a matching replay with zero judge calls.
- (e) Downstream: run `webTraceStateDomain` through the existing `offline-trial-experiment/state-rule` harness on a
  saved Lab trace.

## Commands run and observed results

Read-only: `cat`/`sed`/`grep`/`ls` and the Grep tool over the Core tree and the web worktree. No builds, tests or
runs, and no source edits.

## Not verified

- Whether FluxNode client traffic flows through the client gateway, and so whether it is traced.
- The `legacy` mode's trial path.
- Whether B's verdict on a real answer-first trace is reliable. The web Lab experiment measures this; I did not read
  its results.
- The line numbers in `service.ts` are for very long single lines (`:1483`, `:1569`, `:1573`).

## Open questions or contradictions

- The path map's "only in non-default modes" is wrong for the framework draft. It is incomplete for simulation:
  extend builds run as candidate in the default config and can reach A when tracing is on.
- The comments at `round.ts:2` and `draft-save.ts:1` contradict t1037.
- The contract and UI promise a `simulation` verdict that nothing produces.
