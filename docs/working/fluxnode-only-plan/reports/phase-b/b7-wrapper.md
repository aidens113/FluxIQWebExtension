# B7: the chat as a wrapper over FluxNode runs (I-6)

Core tree: `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ/packages/ui-components/src/chat/`. Nothing outside it was touched.

## Outcome
Done, with 12 pre-existing test failures in the package left alone (listed below).

## What changed and why

**Ports (`ports/`)**
- New `ports/fluxnode.ts`: `FluxNodeRunPort` (I-6 verbatim: `start, events, answer, stop, control, read`) and the local structural view types `FluxNodeRunEventView`, `FluxNodeRunResultView`, `FluxNodeRunView`, `FluxNodeCostView`, `FluxNodeVerdictView`, `FluxNodeStartRequest`. No new package imports.
- `ChatTransport.fluxNodes?: FluxNodeRunPort`; `ChatConversationPort.send` value gains `run?: ChatRunStarted` (`{runId, name?}`). All exported from `ports/index.ts`.
- `ChatTaskOutcome` gains two local fields (not contract records, like `spendUnknown`): `resumeHandle?` (what Carry on starts from) and `waitingWords?` (setup words). `answer/model/answer-model.ts`: a wait carrying `waitingWords` shows headline "It needs setting up first" and those words as the lead.
- `lease-transport.ts` passes `fluxNodes` through, leasing every request (`events` passes through like `activity.subscribe`).

**`fluxnode/` (new, barrel, one export per file, `tests/`)**
- `activities.ts` `fluxNodeActivities(events, context)`: events to `ClientGatewayActivity` rows so `stepMessages`/`buildChatStream` render unchanged. Follows Core's own step convention (found by test): `started` = numbered step row (`step{index,count,nodeId,label}`), the next row settles it as done; `failed`/`retrying` = the "recovery opens" row that settles it failed and is no message; `succeeded` = bare status; `skipped` = already-done mark. `activity` kinds thought/tool/step/check/ask/note pass through; recovery/project become notes; status is a bare status. `person_needed` = ask row (ref = eventId, phase waiting_permission). `cost` = bare status. `ended` = final row (`stopped:true` on stopped; waiting_for_person is not final). `check_needed`/`transform_needed` draw nothing.
- `row-base.ts`, `ask-resolved.ts` (the row that settles an answered question, same ref/title, resolution answered/declined), `held.ts` (paused/running status rows after Take over / Hand back), `display.ts` (`fluxNodeDisplay`: the work header's paced display).
- `outcome.ts` `fluxNodeOutcome(result, context)` + `outputs-rows.ts`: rows (outputs list or first list in them, dataset id/row count), verdict to label, spend, path, `resumeHandle`, `waitingReason:"setup"` to `waitingWords`. An `achieved` run without a confirmed verdict is `finished_unchecked` (never ticked); stopped = `stopped_by_person`; wait = `waiting_for_person`.
- `follower.ts` `createFluxNodeFollower`: follows `port.events(runId, after)` per run, keeps rows, the pending question, outcomes; a stream that closes without `ended` is read once and, if still running, followed again from the last seq (until it ends or is disposed); `answer`, `stop`, `control` go through the port.
- `run-port.ts` `routeRunPort`: Stop routing by runId (a followed run goes to the FluxNode port, anything else to the client's own runs port); Take over/Hand back to `control`. `results-port.ts` `createFluxNodeResultsPort`: followed outcomes beside the client's own results; Run again to `start({name})`; Carry on to `start({resumeHandle, addBudgetUsd})` (budget omitted at 0). `run-started.ts` `runStarted(value)`. `followed-state.ts` `withFollowedRuns(state, follower)`. `ask-card.ts` `createRunAskCard` (dock card: reason + Continue / Not now, or Allow / Don't allow for `confirm`; no controls in the DOM while nothing is asked).

**Widget wiring**
- `conversation/controller.ts`: `reach.onRun` is told of `run` in a send's (or answer's) reply once Core took it.
- `chat-widget.ts`: a per-owner follower (only when `transport.fluxNodes`), made before the reader on every owner change; `viewState()` merges the followed rows/status into the activity state (so step messages, work header, Stop and Take over all work from them); `runs` is `routeRunPort(ownerRuns, follower)` and the answer turn's Stop uses it; results (reader and answer host) are the composed port when `fluxNodes` is present; the question card sits in the dock and a followed run's question never opens another thread. Absent `fluxNodes` every path is as before.
- `chat.css`: `.chat-run-ask*` rules. `index.ts`: exports of the above.

## Commands run and observed results
- `pnpm --filter @fluxiq/ui-components check` -> clean (no tsc errors printed).
- `cd packages/ui-components && npx vitest run src/chat/fluxnode` -> 4 files, 33 tests passed (activities 11, outcome 7, follower 8, widget 7).
- `npx vitest run` (whole package) -> `12 failed | 924 passed (936)`; none in my files. All 12 fail without my change too: I ran `build-request.test.ts` and `already-done.test.ts` (8 failures) and `chat-widget.test.ts`/`styles.test.ts` in the primary Core checkout `C:/Users/osrs_/FluxStuff/!FluxIQ`, where they fail the same way (the only chat-widget failure there is "a settled build's every decision..."). Causes visible in output: em-dash words ("Already done — not pressed again" expected, ": " received) and empty step titles. Failing files: already-done (6), skipped-step (1), build-request (1), chat-widget "settled build" (1), in-place-updates (1), thread-view (2).
- `node scripts/structure-audit.mjs` -> only violation `packages/fluxiq/.../runtime-selection/tests/slots.test.ts` (statement-packing, another lane's, not mine). No violations in my files (earlier runs flagged directory-files for `chat/tests/`, an import through a non-barrel, swallowed failures and the word "page" in `held.ts`; all fixed, re-run clean). It also says 1 baseline entry can be lowered (not mine).

## Not verified
- No live browser or real FluxNode adapter: the port is a fake in tests. Real SSE reconnection semantics (`after` is a seq number) are assumed from I-6.
- Export of rows for a followed run answers `unsupported` ("not available for this run here"): a file download is the host's (`ChatDownload`), not in the port. The answer turn's export buttons therefore show that sentence for FluxNode runs.
- Budget for the answer turn is the last `cost.budgetUsd` the follower saw (the whole spend on `budget_out`); a run that ended before any cost event reads 0, so "Carry on" (no "Add $") is offered.
- Step numbering is the order steps first appear (FluxNode has no step total); `skipped` is mapped to `already_done`, a guess at the reason.
- README of the package not updated (outside owned paths).

## Open questions or contradictions
- Clients still own conversation `send`: for the wrapper to engage, B6's turn answer must carry `run: {runId, name}` in the value the client's `conversation.send` returns (the transport adapter must pass `run` through; the controller reads `value.run`). The `answer` reply is read the same way.
- Take over / Hand back hold state is local (the follower marks paused/running after `control` succeeds); a FluxNode `status`/`activity` event with a paused phase is not defined in I-1, so a held state caused elsewhere will not show.

## Follow-up (wave 3)

Changed: `fluxnode/{sdk-port,mode}.ts` (new), `ports/{fluxnode,index,results}.ts`, `fluxnode/{activities,outcome,follower,index}.ts`, `answer/{model/answer-types,model/answer-model,view/body,words/offline-words,words/index}.ts`, `stream/step/messages.ts`, `index.ts`, README, tests.

1. `fluxNodeRunPortOverSdk(client)` over `FluxNodeSdkClient` (structural: `startRun, follow, answer, stop, control, getRun`); no dependency, no fetch in the package. An SDK throw becomes a failed `ChatResult` with its sentence and `code`. Carry on is `startRun({resumeHandle, addBudgetUsd})` (the SDK `resume` needs a node object, so it is not used).
2. `offline` event is a `detail.kind:"offline"` row (started, then the verdict and counts; failed when any recording failed); the stream tells it as a note. `fluxNodeMode(events)` and `follower.mode()` give `"live" | "offline"`, no styling. The answer gets an `offline` line (verdict and counts, or "did not run: note") from `result.offline`, carried on `ChatTaskOutcome.offline`.
3. Parity: `ports/tests/results.test.ts` passes with the local fields (`resumeHandle`, `waitingWords`, `offline`); the other `ChatTaskOutcome` tests in the package pass. No file under `apps/` uses it in a test.
4. `skipped`: the only producer in Core is a pinned change held for review (`pin/run-pin.ts`), so it means held back and not run, not already done. It is now a note ("Skipped, so it was not run."), no `already_done` mark.
5. The 12 failures were stale tests, the source was right: the source already writes `Already done: not ...` and `: reason` (no em dash), and a model decision now shows its screened message as the spoken line with the title hidden. Tests updated to those words; comments in `action-card.ts`, `card-words.ts`, `already-done.ts` corrected.
6. README: new section "The chat as a wrapper over FluxNode runs" (client call, what it supplies, live vs offline); no passage about removed paths needed correcting.

Results: `pnpm --filter @fluxiq/ui-components check` clean; `npx vitest run` -> 136 files, 944 tests passed; `node scripts/structure-audit.mjs` -> no violation in `packages/ui-components` (remaining ones are other lanes' files: fluxnodes/, fluxnode-api, answer-first/attempt, web-domain-wording, sdk test).
Not verified: the SDK port against a real SDK client (typed structurally and tested with a fake); mode in a live browser.

## Follow-up 2

`createChatWidget(...)`'s handle `followRun` is overloaded: `followRun(runId: string, { name? })` follows a FluxNode run a screen beside the chat started (same follower as a turn's `run.runId`: steps, question, Stop, Take over, answer turn, Run again by `name`); it does nothing without `transport.fluxNodes`, and following the same id twice follows once. The existing `followRun(activity)` is unchanged. Files: `widget/handle.ts`, `chat-widget.ts`, README (paragraph "Following a run a screen started"), test `fluxnode/tests/follow-run.test.ts` (2 tests).
Results: `pnpm --filter @fluxiq/ui-components check` clean; `npx vitest run` -> 137 files, 946 tests passed; structure audit -> 0 violations in ui-components (others belong to other lanes).
Not verified: a real screen calling it.
