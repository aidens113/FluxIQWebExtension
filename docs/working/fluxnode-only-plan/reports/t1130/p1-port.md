# t1130 p1b-port report

Core paths are under `packages/fluxiq/src/`, `FA/` = `framework/automation-service/`, `FN/` = `FA/service/fluxnode/`.

## Outcome

Partial. 26 of the 27 old files are ported or dropped with evidence and pass. One case is left red as a product finding:
`FA/tests/refuted-result/tests/flow-purse-chain.test.ts`, case 1 (below).

## What changed and why

- Harness `FN/tests/harness/fluxnode-harness.ts` (p1's, kept). Exports `fluxNodeHarness(cleanups, laneOptions)`:
  `start(body, given)` returns a run left going (`stop`, `takeOver`, `handBack`, `end`); `hold(title, given, specOverrides)` holds a run before
  its first decision so its session is live (`session()`, `release()`, `cancel()`); `learned()` explores once and saves the Flow; `projectIdOf`,
  `sessionsOf`, `detailOf`, `datasetsOf`, `rowsOf` read the service's stores; everything else is `library-lane.ts`'s (`library`, `engine`,
  `engineFinds`, `payers`, `restartCore`). Run two runs of one FluxNode on one lane and the second replays the Flow the first saved; a call
  repeated exactly is refused before it reaches the target, so nothing is held for it.
- Part 1 fixes: the two run-detail tests picked "the replay's session" by an `explore.` prefix that the replay's own session also has, so they
  never found it; they now take the session that did not exist before the replay (`run-detail-reader`, `run-detail-preservation`).
  `run-detail-preservation` compared `metadata.eventStream`, which the typed store adds on reads (`summaries/run/detail-merge.ts:28-30`
  `STORE_DERIVED_METADATA_KEYS`) and a save's own answer lacks; that key and `collectionsPaged` are left out of the compared annotation.
  `flow-purse-chain` now stubs `FLUXIQ_LLM_RUN_COST_CEILING_SCOPE=test`, as the old test did (the Flow's record is kept only for a Lab-scoped run,
  `service/flow-bootstrap-commands/creation-purse.ts:88`).
- Structure fixes in my files: statement packing in `command-context`, `command-execution`, `command-run` controllers, `service-wiring`,
  `person-humanness-run-session`, harness; `as never` in `importer-record-capture` (a variable the row type accepts).
- Part 2 files written: `programs/automation-studio/api/handlers/tests/{runs,llm-permission,dataset-evidence-routes,run-control}.test.ts`,
  `programs/automation-studio/api/tests/instruction-led-service.test.ts`, `programs/_shared/tests/late-action-result-wiring.test.ts`,
  `tests/model-provider-disabled-run.test.ts`.

## Table (27 old files)

Result = last observed run of that file. "Cov" = covered elsewhere.

| # | Old file | New path | Cases | Result |
| - | - | - | - | - |
| 1 | FA/service/command-context/tests/controller | same | 3 of 3 kept | pass |
| 2 | FA/service/command-execution/tests/controller | same | 10 of 10 | pass |
| 3 | FA/service/command-execution/tests/required-transport | same | 2 of 2 | pass |
| 4 | FA/service/command-run/tests/controller-withdraw | same | 4 of 4 | pass |
| 5 | FA/service/command-run/tests/controller | same | 13 of 13 (21 with `each`) | pass |
| 6 | FA/service/datasets/tests/intermediate-output | same | 1 of 1 | pass |
| 7 | FA/service/datasets/tests/service-wiring | same | 4 of 8. Dropped: lineage read (cov `datasets/tests/source-reader.test.ts`; lending library has no capture read); store cannot be opened, x2 (cov `datasets/tests/run-datasets.test.ts:134`, `engine/automation/tests/node-execution.test.ts:546,625`, `summaries/run/tests/detail-writer.test.ts`); succeeded run's and failed run's dataset processed (cov `run-datasets.test.ts:307,327,405`); processing fails (kept) | pass |
| 8 | FA/service/project-parts/tests/pinned-flows | same | 4 of 6. Dropped: the two cases that ran a Flow pinning a part. A FluxNode replays only the Flow its own attempt saved, so a test cannot hand it a graph calling a part. Cov `engine/automation/frames/tests/call-subflow-pin.test.ts:54-112` (pin versions, `part_version_missing`, `call_subflow.unknown`) and `service/project-parts/run/tests/run-part.test.ts:315-394` | pass |
| 9 | FA/service/run-detail-read/tests/flow-run-detail-reader | same | 4 of 4 | pass |
| 10 | FA/service/summaries/tests/run-detail-preservation | same | 3 of 3 (annotation keys differ, see above) | pass |
| 11 | FA/tests/domain-hooks/tests/activity-control-hook | FA/tests/activity-control-hook | 5 of 5 | pass |
| 12 | FA/tests/importer-record-capture | same | 1 of 1 | pass |
| 13 | FA/tests/person-humanness/tests/run-session | FA/tests/person-humanness-run-session | 3 of 5. Dropped: Flow's own level above the request's (a FluxNode's Flow is made by the run and has none); "no unlocked key" (a signed-in caller is the person, case 1) (also cov `FA/tests/person-humanness-answer-first.test.ts:37-53`) | pass |
| 14 | FA/tests/refuted-result/tests/flow-purse-chain | same | 2 of 2 kept | case 2 pass, **case 1 red** (finding 1) |
| 15 | FA/tests/refuted-result/tests/repair-purse-chain | same | 1 of 1 (repair is the attempt's rounds on the check's "no") | pass |
| 16 | FA/tests/refuted-result/tests/repair-replay-chain | same | 1 of 1; the re-author build, adaptation record and tiers were the removed legacy repair's; refuted, repaired from directive, judged right, persisted, replayed at no call are kept (57 of 387 lines) | pass |
| 17 | programs/_shared/tests/late-action-result-wiring | same | 2 of 2; run is a record opened through the trial ports (`openRunSession`, as `run-example.ts`), the wiring is the host's | pass |
| 18 | programs/automation-studio/api/handlers/tests/assistant/tests/run-control-assistant | none | dropped: routes gone, `api-contracts/automation/endpoints.ts` has no `getRuntimeRunControl`, `pauseRuntimeSession`, `resumeRuntimeSession`; remaining run routes are `assistant/tests/runs-assistant.test.ts` | n/a |
| 19 | .../handlers/tests/cancel-runtime-session | none | dropped: `cancelRuntimeSession` and the stop endpoint gone (same file). Stop is `fluxNodes.stop`: cov `FN/tests/fluxnode-runs.test.ts:115-132` (ends stopped; stopping again is `run_ended`) and the stop case in #22 | n/a |
| 20 | .../handlers/tests/dataset-evidence-routes | same | 1 of 1, narrowed: every dataset, detail, audit and export route says none of the left-out row's tested cell, `"tested"` or `"evaluation"`. Dropped: the per-condition account and verification's own read. A FluxNode run's declared processing leaves a dataset summary with counts and passes only (no `conditions`; output of its first run quoted in the file header), so no account exists on these routes; the result check's left-out evidence is in `FA/service/answer-first/result-feed/tests/left-out.test.ts`, `read-evidence.test.ts` | pass |
| 21 | .../handlers/tests/llm-permission | same | 2 new FluxNode cases: allowed act lands for the signed-in caller, no grant; unallowed act is not pressed. Dropped: build and run endpoints (gone), the closed-error mapping. Cov `FN/tests/one-door.test.ts:39-40,110-134`, `FN/run-context/tests/attempt-request.test.ts:13` | pass |
| 22 | .../handlers/tests/run-control | same | 2 of 9. Kept: hold then hand back reaches the same completion as an unheld run; stopped while held ends the run and releases its control, one "Held for you". Dropped: registration, argument refusals, "not executing here" answers (routes gone). Also see finding 2 | pass |
| 23 | .../handlers/tests/runs | same | 7 of 7 (real run is a FluxNode replay-free run) | pass |
| 24 | .../handlers/tests/trace/tests/run-control | none | dropped: only `ask_answer` is still recorded as a control event (`runtime/automation-parking/conversation-port.ts:132`); the callers that recorded stop, pause, resume and cancel_build were the removed handlers. See finding 2 | n/a |
| 25 | programs/automation-studio/api/tests/instruction-led-service | same | 12 of 13 (`it.each` expanded). Run entries asserted on `instructionAuthority.assert` and `resume`; dropped "deterministic execution" and the `run-runtime-session` API refusal (route gone; replays are in `FN/tests/phase-c`) | pass |
| 26 | programs/automation-studio/tests/conversation-parking | none | dropped: the engine's own thread parking is removed from a Flow run (`FA/service/answer-first/flow-run/flow-run.ts:260`, `_theEnginesThread`); a person's answer is a `person_answer` event. A FluxNode cannot be given a hand-authored approval graph. Cov `engine/automation/tests/resume.test.ts` (approval, silence route), `runtime/automation-parking/tests/conversation-port.test.ts`, `FA/service/answer-first/flow-run/tests/person-check-port.test.ts:65-183`, `FA/executor/tests/ask-activity.test.ts` | n/a |
| 27 | tests/model-provider-disabled-run | same | 1 of 1: replay with no model resolvable: zero asked, zero calls, no fetch. Dropped: the secret-key reveal spies (the lane has no key service). Wider cases `FN/tests/phase-c/tests/replay-without-model.test.ts` | pass |

## Commands run and observed results

- First run of the 16 (`vitest-groups.mjs --groups=parallel,real-sql <files>`): 64 passed, 7 failed (run-detail-reader x4, preservation x2,
  flow-purse-chain x1). After the fixes above: reader 4/4, preservation 3/3 passed (p3, p5 runs); flow-purse-chain 1 of 2.
- Part 2: runs 7/7, llm-permission 2/2, instruction-led 13/13, late-action 2/2, model-provider-disabled 1/1 passed; run-control and
  dataset-evidence 3/3 passed (last run through the heavy slot: "Test Files 2 passed, Tests 3 passed").
- Core typecheck (8 GB, before my last edits): 2 errors, both in my files (`dataset-evidence-routes` `shelf`, `run-control` `exactOptionalPropertyTypes`).
  Both edited since (file rewritten; `?? "none"`). Not re-run (told not to).
- Structure audit (before last edits): none of my files except harness line 79, since fixed. Other violations seen belong to other lanes
  (`run-store.test.ts`, `secrets/*`, `service-adaptation/*`, `session-recovery`, `answer-first/attempt` file count, `evidence-loop`). Not re-run.

## Findings for the supervisor

1. **A Flow's record does not hold a FluxNode run's reading.** `flow-purse-chain` case 1 (`context.interpretationSpend` $0.002, run calls
   $0.001 each, ceiling $0.004, Lab scope on) fails: `AssertionError: expected 0.002 to be greater than 0.002` at the line
   `expect(recorded?.spentUsd).toBeGreaterThan(carried)`. Cause as read: `creation-purse.ts:92` `labCreation = flowPurse && !repair`; an
   answer-first attempt passes `repair: true` (`service.ts:1444`), so the reading is carried in the purse (`:94`) but never `store.add`ed (`:93`),
   and the record shows only one of the two figures. Whether the record should hold the reading is the supervisor's decision; the assertion is unchanged.
2. **A person's stop, pause and resume are no longer written into the run's trace episode.** Old `trace/run-control` asserted
   `control.run_control` events (pause, resume, cancel, cancel_build) in the open episode; no caller remains (`recordControl` is called
   only for `ask_answer`). Also the run's final activity event ("The task's work ended", `answer-first/run-control/open.ts`) carries `final: true` but not
   `stopped: true`, which the old stop case asserted ("Run cancelled"). I asserted `final` only.

## Not verified

Core typecheck and structure audit after my last edits; the full parallel-plus-real-sql run of every changed directory (files were run singly);
the table's "cases kept" counts for #5 and #25 count `it.each` rows; no live browser or Lab run.

## Supervisor note

Finding 1 was a product defect and is fixed (`creation-purse.ts`, `t1130-supervisor.md`); `flow-purse-chain` passes 2 of 2. tsc and the structure audit pass on the final tree.
