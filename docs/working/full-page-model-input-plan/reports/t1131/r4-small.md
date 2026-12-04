# t1131 r4-small

## Outcome
Done, apart from the open points under Needs (the Loop is not ended by the progress rule; two preview cuts in service/answer-first). All six items are done in code, tests and docs.

## What changed and why
### 1. Message cuts, and the scanner's hole
- `script-statements/{called-parts,entry-points,guarded-steps,handler-blocks}.ts` and `authoring/assemble.ts`: every `"${x.slice(0, 60)}"` in a refusal the model reads now goes through `scriptStatementQuoted` (the model-view allowance). Also `authoring/condition.ts` `bounded` (79 characters) and `authoring/script-binding.ts` (`$row.`, `$step.` quotes, 64 characters), and `llm/harness-options/bootstrap-completion.ts` (a composed plan's unresolved-handle message cut at 400). Tests: `script-statements/tests/called-parts.test.ts`, `authoring/tests/refusal-words.test.ts`, `llm/harness-options/tests/bootstrap-completion/tests/composed.test.ts` ("t1131 finding 16: ...").
- Left: `handler-blocks.ts` `description` (200) and `situationLabel` (120) are a stored node name and description, bounded like a block's name, not a refusal; `entry-points.ts:142` and `assemble.ts` NAME_LIMIT/limit are symbol and name makers.
- The rule (`inline.mjs`): a slice whose chain ends in a span of a template literal is now form f. Measured: 30 new findings in Core and 44 downstream (74 in all, under the 150 limit), so the rule is widened. Holes stated in the rule header: logged slices, and a cut made in a helper a template calls. `rules/tests/bounds-register.test.mjs` updated (26 pass), copied byte for byte downstream, core-mirror reports "1 mirror set(s) match".
- The 74 new findings are classified from the code in `register-r4-small.json` (56 paths): 6 cloud smoke failure excerpts and the others of test scripts as `ui`; ids, formats and prefixes as `numeric`; llm-evidence as `owned` (t1134); the offline-engine two (`engine.ts` `said` 300, `recording-result.ts` gapWords 8) are `ui` but are real preview cuts in service/answer-first, which is off limits: Needs 1.
- Fixed besides: `sdk/src/client/finish-pipeline-run.ts` named ten of the records that miss the declared type and said nothing of the rest; it now says "and N more" (test in `client/tests/pipeline-run.test.ts`).

### 2. Loop and For Each default counts
- Loop's `maxIterations` (default 25, "Safety limit") was read by no executor: the node routes by its condition alone and only echoed the number among its outputs, so no default count ever ended a Loop. Removed the parameter, the output and `shared.ts` `maxIterations()`; the description says what the Loop does. Tests: `engine/automation/tests/repeat-progress/tests/loop-no-count.test.ts` (no parameter; 200 passes with its condition true; no count among its outputs).
- Gap I found and did not close: the engine's progress rule (`progress/frame-progress.ts` `passBegins`, `repeat-progress/no-progress.ts`) fails only a Repeat; a Loop's passes earn no steps and are never failed for getting nowhere, so a Loop whose condition always holds is ended only by the run's step budget. I tried extending the rule to the Loop; it ends a Loop in 3 unprogressed passes and so broke `no-progress-run.test.ts` "t1131 finding 3: a loop inside a cycle" (a Loop is its cycle carrier), and I reverted it. Whether to guard Loop is a decision for the lead (nothing in authoring emits `builtin.control.loop`; only the editor can).
- For Each: `maxIterations` is retired and read by nothing (`for-each.ts` execute never reads it); its test names "default of 100" and "ceiling of 10,000" label retired inputs and the test asserts the whole list is walked, so no ceiling exists. The parameter is kept because `engine/automation/tests/graph-run.test.ts:309`, `framework/.../run-repeat-guard.test.ts:210` and apps/web `worked-example-graphs.json:241` still write it (other lanes' files): Needs 2.

### 3. `waitingEventIds`
More than 64 can wait: `FluxNodeRun.waitFor` has no bound and parallel branches may each ask. `state()` now lists the oldest 64 and adds `waitingCount` (contract `run-state.ts`, ui-components port `ports/fluxnode.ts`, docs `http-api.md`, `limits.md`). Tests: `service/fluxnode/tests/fluxnode-run-waiting.test.ts`.

### 4. Chat step messages
Older steps past the newest 1,000 were unreachable in the chat. `CHAT_STEP_MESSAGE_LIMIT` is removed; `stepMessages(events, limit?)` keeps all unless a caller gives a limit, `buildChatStream` lost its limit parameter (outcomes and now moved up). Changed: `chat-widget.ts`, barrels (also downstream `apps/extension/src/panel/chat/index.ts`), tests (`stream-items.test.ts` "t1131 finding 16", `answer-items.test.ts`, apps/web `agent-attribution.test.ts`). Owner of what is shown: the chat reads the relay's `history` (`UnitHistory` keeps every event of the work each thread shows, client-gateway.md), so the chat now holds all of it. Not traced: whether the relay's history of a very long unit is itself bounded elsewhere.

### 5. Test-runner clock waits
Now end on no progress: `extension-chat-check/thread-reader.ts` waitFor (a new or growing turn resets it), `extension-chat-check/send-chat-message.ts` (a new Core call resets it), `demo-workspace/panel-run.ts` waitForPanelRunEnding (state, cost or waiting count changing; `panelRunStateOf` gained `progress`), `flow-lane/finalized-recording.ts` (an entry appended resets it). Tests: `finalized-recording.test.ts`, `thread-reader.test.ts`, `fluxnode-run-calls.test.ts`.
Stay timing: `trace-parity` replay deadline (an in-process harness call with no progress signal at its seam; a replay that does not return is the verdict), `existing-flow-run.ts` confirmStopped 5 s (one read of a run's state in the cleanup report, decides no verdict) and `read-decision-trace.ts` 10 s (one Core read in cleanup, what is not read is said by code). `waitForPanelRunResponse` (the start answer of a run) is one request, unchanged.

### 6. Documents
`docs/fluxnodes/reference/http-api.md`: `datasets` said at most 64, the contract says 200 (corrected), `waitingCount` added; `limits.md` states the waiting ids. Searched Core docs/fluxnodes and docs/architecture and downstream docs/architecture for the old Loop and step-limit figures, stream_lost, asks_exhausted and old passes: none still state them. Not searched exhaustively for every changed figure of r2 and r3.

## Commands run and observed results
- `node --test scripts/structure-audit/rules/tests/bounds-register.test.mjs` -> 26 pass, 0 fail.
- core-mirror -> "1 mirror set(s) match FluxIQ Core".
- Scanner (scratchpad `r4-measure.mjs`) with the fragment merged: Core and downstream have no unregistered key in `src` except `runtime/models/retry/limits.ts` `timeoutsInARow` (another lane's).
- Core vitest groups over script-statements, authoring, control-flow, engine/automation/{tests/repeat-progress,progress,repeat-progress}, fluxnode-run-waiting, bootstrap-completion: first run 3 failures, all in my new tests (wrong test setup, plus a Loop progress extension I reverted); rerun -> 14 files, 132 tests passed, "all groups passed".
- ui-components `vitest run src/chat/stream src/chat/view src/chat/tests` -> 51 files pass, 1 fails: `view/tests/styles.test.ts` (class `composer-attach-more` has no style; another lane's edit, not this change). First run of `src/chat/stream` 22 files 153 tests passed. sdk `vitest run src/client` -> 9 files, 61 tests passed.
- test-runner (`build-cache test-runner:build`, then `node --test` of finalized-recording, thread-reader, fluxnode-run-calls) -> 15 pass, 0 fail after I corrected the old 90 s test, which asserted a wait that an appended entry now restarts.

- `npx tsc --noEmit -p .` in packages/fluxiq (via the gate) -> no `error TS` line, run ended (TSC-DONE).

## Not verified
- apps/web tests and the extension build were not run for these edits; send-chat-message.ts and panel-run.ts (wait changes) have no test of their own; fluxiq tsc: see the Commands line.
- Whether the relay's history is bounded elsewhere.

## Needs in others' files
1. service/answer-first `offline-engine/engine.ts:104` `said` (300) and `recording-result.ts:106` gapWords (8 fields): preview cuts in sentences for the person.
2. For Each's retired `maxIterations` parameter and its writers: `engine/automation/tests/graph-run.test.ts`, `executor/step-loop/tests/run-repeat-guard.test.ts`, apps/web `worked-example-graphs.json`; remove with them.
3. `docs/reference/framework-reference.md` is generated: the lead runs `pnpm docs:reference` (Loop parameter, `CHAT_STEP_MESSAGE_LIMIT`).
