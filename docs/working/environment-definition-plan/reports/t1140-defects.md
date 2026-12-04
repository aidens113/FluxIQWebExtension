# t1140: confirmed product defects, as they are found

One entry per defect, appended as soon as a run shows it on the packages built with t1134 merged. Each says what,
where, the one command that shows it, and the root cause as far as it was traced. Anything exploitable is not here.
A defect that is still only suspected is not here either.


## WF-1. A run started with no client connected tells the program nothing in words, and goes on spending model calls on an empty view.

What: With the engine up and no client ever connected, `fluxiq.run` goes into the model. The model is shown `{"ok":false,"code":"environment.no_client","message":"No Home hub client has sent a view."}` as evidence, decides, and is refused again, round after round ("Carrying on ... something unexpected went wrong"). No event or result says in plain words that no client is connected: the only trace is the activity detail `Result: environment.no_client` on a "Looking over the page the Flow starts on" note. The run ends only when the program stops it. A developer who starts the program before the client sees a run that works and pays for nothing.
Where: `packages/fluxiq/src/framework/environments/views/client-session.ts:25` (the refusal), `.../dispatch/dispatcher.ts:96` (refused as `blocked_by_capability_or_policy`, unacted), `.../evidence/run-node/retries/not-ready.ts:5` (`environment.no_client` is a transient not-ready the model may retry).
Command: `node scripts/any-environment/run.mjs --situation no-client-at-start --out scripts/any-environment/runs/wf-nc-1`
Root cause (as far as traced): a missing client is treated as a retryable state of the world, like a slow screen, and handed to the model, instead of being a state of the run (waiting for a client) that the run reports to the program and waits on without model calls. Nothing before the first model call checks that any client session exists.
Seen in: `runs/wf-nc-1/situation.no-client-at-start/before-any-client/` (5 model calls, 0 acts, events.jsonl, row "1 told there is no client" and "1 no model call without a client").

## WF-2. A recording made by a run that never had a client makes every later run of the Flow fail `offline_engine_failed`.

What: The run above, once stopped, saved a recording (`claimed_completeness: "complete"`) whose trace holds no session view (it never had a client). The next run of the same Flow, with the client connected, explored and did its two acts correctly (oracle ok), and ended `failed` with `endingCode: "offline_engine_failed"`: "the engine refused its recording (incomplete_capture): the source trace recorded no session view (no session.claimed event) and the caller supplied none: there is no client for the trial's commands to reach". The recording is the dead one's, not the new run's. The Flow then replays fine, so only the run that meets the bad recording fails.
Where: `packages/fluxiq/src/framework/automation-service/service/recorded-trace-session/lifecycle.ts:27` refuses it; the recording is kept as a Flow recording by the attempt (`automation_flow_recordings`, route `explore`) and its trace is marked complete.
Command: as WF-1; read `runs/wf-nc-1/situation.no-client-at-start/run-1/row.json` (`outcome.endingCause`).
Root cause (as far as traced): a trace with no `session.claimed` is kept as a Flow recording and claimed complete, so it is offered to the offline engine, which cannot use it and, by the rule that a run that has recordings it cannot run fails, fails an unrelated good run. Either such a trace is not a recording, or the engine skips it saying why.
Seen in: `runs/wf-nc-1/situation.no-client-at-start/run-1/` (row "2 run again with the client there").

## WE-1. A client built with `createEnvironmentClient` cannot start, stop or hear a recording, so a person's acts are never recorded.

What: The environment declares `recording` and the client passes `record(emit)`, and the person's acts reach Core through `emit` as `client.recording_event`. But the client the library gives back has only `start`, `stop`, `refresh` and `state`: nothing sends `client.start_recording` or `client.stop_recording`, and the library never listens for the server's `server.start_recording` / `server.stop_recording` (the transport turns them into connection events that nothing in the environment client hears). `emit` is wired when the client starts, with no recording id, so events go out whether or not a recording exists, and Core stores them only while a recording is active for the session (a started recording has to come from somewhere else).
Where: `packages/client-gateway-websocket/src/environment-client/create-environment-client.ts:284` (the only `connection.on("execute_action", ...)`; no `start_recording` / `stop_recording` handler) and `:292-326` (the returned object); `.../types.ts:62-70` (`EnvironmentClient` has no recording member); the events are raised at `.../transport.ts:205-206` and heard by nobody. Core's side that needs a started recording: `packages/fluxiq/src/runtime/recording/client-gateway/bridge.ts:228-260` (`handleGatewayEvent`, `awaitClientStart`, `storeClientMessage`).
Command: `node scripts/any-environment/run.mjs --situation recording --out scripts/any-environment/runs/we-recording-N`
Root cause (as far as traced): recording was built for the panel starting it (`startClientRecording` in the studio API) and for the old browser client, which sends `client.start_recording` itself over the low-level connection. The library for outside developers wraps the connection and exposes none of it, so `docs/fluxnodes/guides/defining-an-environment.md` ("A person's own acts can become recordings too") describes a mapper that no outside client can ever have a recording for.
Seen in: `runs/we-recording-*/situation.recording/` rows "the person's acts reach the client library as recorded acts" (passes) and "the client starts and stops a recording through the client library" (pending on this entry; the situation prints the keys of the client the library gives: `refresh, start, state, stop`).

## WF-3. A replay of a Flow whose run asked its permission question at start still makes a model call, to read the instruction.

What: With `context: { confirmActs: "at_start" }` and a lasting dangerous act (orders `refund`, class money), run 1 explores (4 calls, one of them kind `instruction`). Every later run of the same Flow is a replay (`path: "replayed"`, oracle ok) but makes one model call of kind `instruction` (cost $0.001), where a replay must make none. The replay is not asked the question again (correct, the answer is held for the Flow); only the instruction read is paid for. With a standing scope (no `confirmActs`) a replay makes no call.
Where: `packages/fluxiq/src/framework/automation-service/service/answer-first/caller/applied.ts` (with a `taskActs` question at start the gate keeps `deriveInstructed`, the read of the instruction, which a standing grant drops: `const { deriveInstructed: _read, ...unread } = ground` is used only when `standing`); `runtime/action-permission-requests/gate.ts`, `runtime/flow-authoring/bootstrap/action-permissions.ts`. `start-asking.ts` says "No model call is made for it", but the gate still reads.
Command: `node scripts/any-environment/run.mjs --situation person-question --out scripts/any-environment/runs/wf-person-question-3`
Root cause (as far as traced): the permission gate is given the instruction read whenever the run is not a standing-grant run, and a replay's start still calls it even when the answer for the Flow is already held, so the answer held in the chat is not consulted before paying for the read.
Seen in: `runs/wf-person-question-2/situation.person-question/run-5/calls.jsonl` (also run-2 and run-3 there, which were replays too).

## WF-4. A permission question nobody answers does not end the run waiting for a person: after two minutes the run carries on as if refused and keeps going.

What: A FluxNode run with `context.confirmActs: "at_start"` on a money act, from a program with no `onPersonNeeded`. The run tells the program one `person_needed` event (need `confirm`: "To do this task, FluxIQ needs to spend, refund or move money..."), then, 120 s later, the activity "Asked a question (permission): Nobody answered in time." The run does not end `waiting_for_person` with a handle, as the docs say a run with no answerer does (`docs/fluxnodes/README.md` "How a run ends"; `person_needed` "unanswered ... the run ends waiting_for_person"). It goes on: the model is told `orders.refund needs permission to move_money` (no `declined`), repeats the act, is caught repeating, and so on. In four minutes of the run: 412 model calls, 183 "Noticed it was repeating itself", no end, no result, and the question never asked again.
Where: `packages/fluxiq/src/runtime/parking/permission-ask.ts:40` (`AUTOMATION_STUDIO_PERMISSION_ASK_TIMEOUT_MS = 120_000`), the person sink at `packages/fluxiq/src/framework/automation-service/service/fluxnode/events/person-sink.ts`; the start question at `answer-first/chat-permission/start.ts`.
Command: `node scripts/any-environment/run.mjs --situation person-question --out scripts/any-environment/runs/wf-person-question-3` (the "unanswered" part; stopped by me after 412 calls).
Root cause (as far as traced): the unanswered question times out into an ordinary "not permitted" for the attempt instead of parking the run as waiting for a person; so a run whose only way on is a person's answer keeps spending model calls on an act it will never be allowed to make. Not traced to the line that should park it.
Seen in: `runs/wf-person-question-3/situation.person-question/unanswered/` (events.jsonl seq 6 and 7, calls.jsonl 412 lines).

## WE-3. A repeat over a read's rows skips the second row of a record entered twice, as "already done".

What: A Flow that pauses each row of a read (`{"$row": "row"}`, a repeat over the read) did 7 of the 8 lines the list held. The 8th was line 133, the second entry of a record that line 33 also enters; every cell the read returned (account, name, town, owed, opened, paused, limit) is alike on the two lines, and only the row's own node (its `line` attribute) tells them apart. Core's forward run answered "Rows: 7 done, 1 skipped as already done, 0 failed", and the client never got an act for line 133, so the program was left with a line not paused.
Where: `packages/fluxiq/src/engine/automation/lifecycle-run/act-identity.ts:30-110` (the completed-act ledger keys a per-row act by `rowFields(item)`: the row's own fields, with every key matching `/^\$|handle|evidence/` left out, so the row's node record is not part of it); the skip is `engine/automation/step-loop/already-done.ts`.
Command: `node scripts/any-environment/run.mjs --world records --task pause-twins --runs 2 --out scripts/any-environment/runs/we-rec-N`
Root cause (as far as traced): a row is the same row when its fields are the same. Two lines that a person sees as two (the same record entered twice) are one row to the ledger, although `docs/architecture/environments.md` says the node a row holds is "an identity record Core wrote" and that twins "are two acts ... when the rows they are in are known to be two". The row's node is dropped from the identity, so the repeat cannot tell them apart; the environment has no way to say they differ (the `line` attribute is on the node, not a column the model or Core compares).
Seen in: `runs/we-rec-3/records.pause-owing/run-1/` (the earlier form of the task, Malton 700: lines 33 and 133; model/0008 answer of `core.run_flow`: `"rows":{"done":7,"skipped":1,"failed":0}`) and `runs/we-rec-5/records.pause-twins/`.

## WE-4. A saved Flow whose typed input narrows a list cannot replay with another input: it stops at that step as `core.step.effect_not_seen`.

What: `records.pause-owing` run 1 (explore, repeat over the read) is achieved with the oracle ok. Run 2 replays the saved Flow with another town. Its first step types the new town into the "Town is" field; the client performs the act (the field now holds it) and Core answers `core.step.effect_not_seen`, "The step's act answered success, but nothing it brought when the Flow was built appeared on the page", does not repeat the step, stops the replay, and the run falls back to exploring with model calls. Every later run would do the same.
Where: `packages/fluxiq/src/engine/automation/node-execution/recorded-effect.ts:76-100` (applies to a step Core counts as lasting; the environment's `type` is one), `packages/fluxiq/src/framework/environments/host-runtime/route-state/effect/seen.ts:18-31` (`not_seen` when the recorded effect brought at least 3 controls and none is there).
Command: `node scripts/any-environment/run.mjs --world records --task pause-owing --runs 2 --out scripts/any-environment/runs/we-rec-N`
Root cause (as far as traced): the recorded effect of typing the first town is the controls it brought, here the rows of that town. Replayed with another town those rows are not there, which is what is asked for, but the check reads it as the act having done nothing. A bound input that decides what the step brings makes its own recorded effect unreachable. A narrowing of 3 or fewer controls is judged "unknown", which is why `set-limit` (a typed account) replays with other inputs.
Seen in: `runs/we-rec-4/records.pause-owing/run-2/` (`steps/0001-flow-records.type/meta.json`: `resultCode core.step.effect_not_seen`, span `recorded-effect` 2,094 ms; `events.jsonl` seq 7).

## WE-5. The words "records", "rows" and "columns" in an instruction are read as a request for data, so a task that acts on records and asks for none cannot say so.

What: A task whose goal was "In the town {town}, every record that owes at least {amount} is entered on a line, and some records are entered on two lines. Pause every one of those lines ..." asks for no data. The FluxNode declares `core.set_result_processing {process: null}` (action only) and Core refuses it `result_processing.invalid`: "An explicit records/data-output requirement cannot be replaced by action-only N/A." The model cannot get past it. The same task worded with the singular "record" is accepted.
Where: `packages/fluxiq/src/runtime/flow-authoring/bootstrap/answerability/instruction-ask.ts:50-57` (`RECORD_SET_TERMS`: "records", "rows", "columns", "list of", "extract", ...), read at `framework/automation-service/service/answer-first/result-feed/feed.ts:154` and refused at `.../result-feed/stage.ts:114`.
Command: `node scripts/any-environment/run.mjs --world records --task pause-twins --runs 1 --out scripts/any-environment/runs/we-rec-N` with the goal above (the world's task now words it with the singular so the row can show WE-3).
Root cause (as far as traced): Core reads English words out of the person's sentence to decide whether it asks for rows. For an environment whose own things are called records, rows or columns (a ledger, a table of settings) any task about them reads as a data task. The comment in the file says a false refusal "costs a whole build" and accepts it; it is also English-only text matching, in a framework that is meant to automate any environment.
Seen in: `runs/we-rec-4/records.pause-twins/run-1/model/0002-decision/` (answer of the "declare" call).

## WF-5. A run that ended before its first act reached the client leaves a recording with no session view, and the next run of the Flow, a resume with more budget included, fails `offline_engine_failed` (the same cause as WF-2, with a client connected).

What: A run given `budgetUsd: 0.0025` ends `budget_out` after 2 simulated calls, with the client connected and ready the whole time. It saved a recording (`claimed_completeness: "complete"`) of its exploration. Resuming it with `addBudgetUsd: 1` explored, made both acts exactly once, and ended `failed` with `offline_engine_failed`: "the engine refused its recording (incomplete_capture): the source trace recorded no session view (no session.claimed event) and the caller supplied none". So the dead recording is not specific to a missing client: a trace closed before the session was claimed is kept and claimed complete. (The first act reached the client 1.6 s after the run had ended `budget_out`; the trace closed before it.)
Where: `packages/fluxiq/src/framework/automation-service/service/recorded-trace-session/lifecycle.ts:27` refuses it; kept as a Flow recording in `automation_flow_recordings` (route `explore`).
Command: `node scripts/any-environment/run.mjs --situation budget-spent --out scripts/any-environment/runs/wf-budget-spent-1`
Root cause (as far as traced): as WF-2; a recording that has no session view is neither dropped nor skipped by the offline engine, so it fails the next run that has the engine on.
Seen in: `runs/wf-budget-spent-1/situation.budget-spent/budget-added/` (row "2 the resume achieves"); recordings `recording.fb26b9a9-...` in `engine-data/.../project.sqlite`.

## WF-6. `defineEnvironment` with `attributes`, `identity` or `actions` left out throws a plain `TypeError`, not an `EnvironmentDefinitionError` that names the missing part.

What: Each of the three is left out of an otherwise right definition. The developer gets `TypeError: Cannot convert undefined or null to object` (attributes, actions) or `TypeError: Cannot read properties of undefined (reading 'idFrom')` (identity), with a stack into Core's `dist`, both from `fluxiq dev` (host module) and from a client's own import. The message names none of the three parts. Every other documented mistake in the definition (unknown id attribute, bad action name, bad lasting class, params not a zod object, negative weight, empty guidance, bad id) gets an `environment.*` code and a sentence naming the part and the rule.
Where: `packages/contracts/src/environment-nodes/definition/validate/attributes.ts:8`, `.../identity.ts:7`, `.../actions.ts:12` (the validators read the member before checking it is there; `define-environment.ts` hands them `definition.attributes`, `.identity`, `.actions` unchecked).
Command: `node scripts/any-environment/run.mjs --situation wrong-definition-refused --out scripts/any-environment/runs/wf-wrong-definition-refused-1` (cases `no-attributes`, `no-identity`, `no-actions`).
Root cause: a missing member reaches `Object.entries` / a property read; no presence check precedes it.
Seen in: `runs/wf-wrong-definition-refused-1/output.txt` (rows "no-attributes (R1): fluxiq dev is not a crash and says what to do", "createEnvironmentClient names the part", and the same for identity and actions).

## WF-7. A runtime id no FluxNode can name (`ticket_kiosk`) is accepted by `defineEnvironment` and by `createEnvironmentClient`, and `fluxiq dev` refuses it with a message that does not say what a runtime id may hold.

What: `defineEnvironment({ runtime: "ticket_kiosk", ... })` returns an environment; a client made from it starts and connects. Only `fluxiq dev` refuses it, with `environment.register.invalid_runtime: "ticket_kiosk" is not a FluxNode runtime id.`, after a stack trace. The rule (1 to 32 of lowercase a-z, 0-9 and "-", starting with a letter, "such as web or android") is in the contracts' own schema message and is dropped from the registration error. `defineEnvironment` allows `_` in an id but not in the runtime it must equal in practice.
Where: `packages/contracts/src/environment-nodes/definition/define-environment.ts:25` (`runtime` only checked non-empty), `packages/fluxiq/src/framework/environments/register/register-environment.ts:87` (message), `packages/contracts/src/fluxnode/spec/runtime.ts:18` (the rule and its good message).
Command: as WF-6 (case `runtime-no-flux-node-can-name`).
Root cause: the runtime rule is checked once, late, in registration, and its message is rewritten without the rule.
Seen in: `runs/wf-wrong-definition-refused-1/output.txt` (rows "runtime-no-flux-node-can-name (R2): ...").

## WF-8. `createEnvironmentClient` given a plain object (not made by `defineEnvironment`) fails with a raw `TypeError`, naming nothing.

What: `createEnvironmentClient({ id, runtime, title }, options)` throws `TypeError: Cannot convert undefined or null to object` from `Object.keys(environment.actions)`. It does not check what it is given, while the host does (with `FLUXIQ_HOST_MODULE must export registerFluxIQHost(), a default registration function or a default environment`).
Where: `packages/client-gateway-websocket/src/environment-client/create-environment-client.ts:~63` (`Object.keys(environment.actions)` before any check).
Command: as WF-6 (cases `no-title-in-a-plain-object`, `plain-object-for-the-client`).
Root cause: no check that the argument is a defined environment.
Seen in: `runs/wf-wrong-definition-refused-1/output.txt`.

## WD-1. A text input that equals something the chosen node shows stops the Flow from being saved, so every later run explores again.

What: "Choose {mode} for the hall heating mode" with inputs heat, cool, off, heat. Run 1 ends `achieved`, `explored`, and so does every later run (3 model calls each), with the Flow never reused. The engine's own note says: "The saved steps did not assemble, so this attempt repairs them and does not run them: flow_bootstrap.evidence_completion_parameters_unresolved, environment.target_unsaved at plan.subflows.0.nodes.0.parameters". The run still ends achieved, so nothing tells the developer.
Where: `packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-bound-steps.ts:45-55` (a text equal to an input's text is bound wherever it stands, at any depth), then `packages/fluxiq/src/framework/environments/evidence/plan-parameters.ts` (`environment.target_unsaved`: the saved target no longer matches once its own shown value "heat" in `choices` and `value` is replaced by the binding).
Command: `node scripts/any-environment/run.mjs --world hub --task mode-by-name --runs 4 --out scripts/any-environment/runs/wd-mode-1`.
Root cause: the bind-by-equality pass walks the whole parameters object, which for a node parameter includes the saved identity record of the target (its shown attributes), not only the values the step typed. Numbers are only bound one level down, so number inputs are not hit.
Seen in: `runs/wd-hub-1/hub.mode-by-name/run-2/steps/0001-note/meta.json` and `output.txt` rows "hub mode-by-name 2 to 4" (explored, 3 calls each). First found by h1 as D3; stands on the packages built with t1134 merged.

## WE-2. An outside developer has no public way to finish or describe a recording, or to get its id, so a FluxNode run cannot take a person's recording as evidence.

What: `context.evidence.recordingIds` is in the run's context (`packages/contracts/src/fluxnode/run/context.ts`, `start-run.ts`), but `@fluxiq/sdk` has no method, option or helper that starts a recording, finishes it, describes it or returns its id (the `FluxIQ` class has no member whose name mentions a recording or evidence; the situation prints its list). Core keeps a client's recording events only while a recording is active for the session, and starting one exists only in the panel's studio API or as a raw `client.start_recording` message.
Where: `packages/sdk/src/` (no recording or evidence member in `node/`, `client/`, `session/`); `packages/contracts/src/program-api/automation-studio/projects/recording.ts` (panel API only).
Command: `node scripts/any-environment/run.mjs --situation recording --out scripts/any-environment/runs/we-recording-N`
Root cause (as far as traced): recording was built for the panel and the old browser client. The user has said recording joins the SDK; what is missing is exactly: (a) a call that starts and stops a recording for a connected client, (b) a call that finishes and describes it and returns its id, (c) `evidence` accepted among the SDK's run options so the id reaches `context.evidence.recordingIds`. With WE-1 (the client library cannot start, stop or hear a recording) that is the whole path.
Seen in: `runs/we-recording-*/situation.recording/` rows "the SDK finishes and describes a recording and gives its id" and "run 1 takes the person's recording as evidence" (both pending on this entry).

## WE-6. A client's `perform` can answer data only whole, in one outcome; there is no way to write rows as they are read.

What: `perform(action, refs, params)` returns an `EnvironmentActionOutcome` whose `data` carries every row at once (`action-outcome.ts`). A client reading a long list must hold all of it and answer in one message; the only streaming is the low-level `client.dataset_capture` message, which `createEnvironmentClient` does not expose. The records world reads 300 lines in one outcome and passes, so this is a limit, not a failure, found by reading the source and not by a run that broke.
Where: `packages/client-gateway-websocket/src/environment-client/types.ts:29`, `action-outcome.ts:8-24`.
Command: `node scripts/any-environment/run.mjs --world records --out scripts/any-environment/runs/we-records-N` (owing-list passes with all rows in one outcome).
Root cause (as far as traced): the data answer was designed as a value, not a stream. Not a blocker for the harness; recorded so a client with a very long table knows.
Seen in: `worlds/records/truth.mjs` (the `read` answer).

## WE-7. Core's note to the model about a stopped saved Flow says "The page is where it left it" in an environment that has no pages.

What: On a phone, after a saved step's control was not found, the round note's `flowRun.happened` reads "The step's control was not found on the page. The page is where it left it. Fix that step, then run forward. ..." and a second sentence says the page was read again. The environment declares no pages.
Where: `packages/fluxiq/src/framework/automation-service/service/answer-first/attempt/round-note.ts:24-25` (`THE_PAGE`, `PAGE_AS_READ`) and `flow-run/stop-observed.ts`.
Command: `node scripts/any-environment/run.mjs --situation phone-redesign --out scripts/any-environment/runs/we-redesign-N`
Root cause (as far as traced): the words were written for the web and never made neutral; `AGENTS.md` says Core knows nothing of the web.
Seen in: `runs/we-redesign-5/situation.phone-redesign/run-3/model/0006-decision/request.json` (`core.attempt_note`, `flowRun.happened`).

## WF-9 A person's no ends the run as "stopped", with no word that the person did not allow it

Found by `situations/person-question.mjs` (row "1 no: it says in plain words that it was not allowed"). A run asked its
at-start permission question and answered no ends `status: "stopped"` with no summary; the only words in its events are the
offline engine's "You stopped the task, so the Flow was not checked against its recordings." A developer whose program said
no on behalf of a person reads that as the program having stopped it. Expected: a status or words that say the person did not
allow it (Core already tells the model `permission_required` with `declined: true`).

Correction to WE-2 (we): `FluxIQ` does have `getRunEvidence`, but it reads the evidence of a run that already happened; it does not make, finish or describe a recording. The full member list printed by the situation is: answer, control, exportFlow, follow, getRun, getRunEvidence, importFlow, learn, listRuns, register, registerPipeline, resume, resumePipeline, run, runPipeline, startFlowRun, startRun, stop, stream, streamPipeline. WE-2's claim stands: none of them starts, finishes or describes a recording.

## WD-2. A goal that uses the word "clear" (or "enter", "press", "open", "scroll", "key" and the like) is refused before any model call unless some action of the environment is named with that word.

What: the FluxNode goal "Clear the waste line of the instrument by running buffer through it once." on an environment whose actions are move, dispense, more, correct, flush, readings. The run ends `waiting_for_person`, waitingReason `setup`, waitingFor "The steps this needs are not available here. Update FluxIQ and connect it, then ask again.", with 0 model calls and no act. The task is one a person could do (run the waste line once); the action `flush` does it.
Where: `packages/fluxiq/src/runtime/flow-authoring/bootstrap/plan/required-terms.ts:19-29` (`BOOTSTRAP_INTENT_EQUIVALENTS`: fill/type/enter/input, select/choose/pick/option, click/submit/button/press/activate/tap, assert/verify/expect/check/wait/exists/appears/extract/text, navigate/open/visit/url, clear/empty/erase, scroll, keypress/keyboard/key, capture/snapshot; a goal word in a group needs an offered node whose id, label or tags hold a word of the group), thrown at `packages/fluxiq/src/framework/automation-service/service/flow-bootstrap-commands/generation/context.ts:37` as `flow_bootstrap.required_capabilities_unavailable`, worded at `packages/fluxiq/src/runtime/answer-first/pre-model/table.ts:59`.
Command: `node scripts/any-environment/run.mjs --world field --task clear-waste --runs 1 --out scripts/any-environment/runs/wd-clear-1`.
Root cause: a word list of web actions (click, navigate, scroll, keypress, url) is matched against the goal's English words as a pre-model refusal, so an ordinary word in any environment's goal ("open the valve", "press on", "check", "text", "key", "enter") fails the run when no action is named with it. It is web-specific text in Core's logical part, and it refuses by words, not by what the environment can do.
Seen in: `runs/wd-field-1/field.clear-waste/run-1/row.json` (status waiting_for_person, `waitingFor` as above, calls 0).

## WD-3. A number a step typed that equals, by chance, one of the person's input numbers is bound to that input, so a replay with another input acts somewhere else.

What: well C2 stands at x 27, y 45; the task "Dispense {volume} uL into well C2" ran first with volume 45. The model moved the stage with y 45 (read from the view, not from the person). The saved Flow bound that y to the input `volume`. Run 2 (volume 18.5) moved the stage to x 27, y 18.5, so no well was under the nozzle and the dispense failed ("No well is under the nozzle"); a later run explored again. With another coincidence the dispense would have gone into a different well.
Where: `packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-bound-steps.ts:45-55` (`bindableOf`, `numbers`: "a number equal to an input's number where it is a step's own parameter" is bound by equality alone).
Command: `node scripts/any-environment/run.mjs --world field --task dispense-c2 --runs 4 --out scripts/any-environment/runs/wd-c2-1`.
Root cause: binding by equality of a number cannot tell a value the person gave from a value the model read off the view that happens to be the same. The file says "No model, no guess" and then guesses; the bound number's source (typed by the person's words or read from a node) is known to the draft but not used.
Seen in: `runs/wd-field-1/field.dispense-c2/run-2` (acts: move(x=27, y=18.5), dispense(volume=18.5) failed; steps/0003-note "The saved Flow's run stopped at step 3").

## WF-10 An engine told to stop mid-run loses the run it was running

Found by `situations/engine-restart-during-run.mjs` (episode "engine stopped mid-run"). `stage.engine.restart({ hard: false })`
after the run's first act: the program's run ends `status: "stopped"` with the words "You stopped the task, so the Flow was
not checked against its recordings.", no `resumeHandle`, and the engine's `runs` list shows it `stopped`. A developer restarting
an engine for an upgrade did not stop the task. A killed engine, by contrast, leaves the run `waiting_for_person` with a handle
that can be carried on. Expected: a graceful stop parks the run so it can be carried on, as a kill does.

## WD-4. A value the model copied from an earlier step's answer into a later step is saved as the first run's literal, so a replay on another input acts on the wrong thing, and the run still ends achieved and confirmed.

What: "Look up the part named {name}, then take {count} units of the part that was found, in one go." Run 1 (copper elbow, 4): the lookup answered code E-7702, the model took with the code typed as "E-7702". The draft Core kept shows `commands.take` with `"parameters":{"code":"E-7702","count":4}`, no `bindable` for `code`, and the Flow saved. Run 2 (pine shim, 7) replayed with no model call: `find(name="pine shim")` answered S-4406 and `take(code="E-7702", count=7)` was made, 7 units of the copper elbow taken; run 3 (brass hinge plate, 2) took 2 of E-7702 too. Both ended `achieved`, `replayed`, "confirmed by check", and a lasting act was made on the wrong part twice. Nothing told the model, the developer or the run.
Where: the draft (`runtime/flow-authoring/draft/`) offers `bind` only for "a value a step typed, or a read's condition" to `{$input}` or `{$row}`; a value copied from an earlier answer is neither, so nothing lifts it. `packages/fluxiq/src/framework/automation-service/service/answer-first/flow-run/input-bound-steps.ts` binds only values equal to an input.
Command: `node scripts/any-environment/run.mjs --world commands --task find-take-asked --runs 4 --out scripts/any-environment/runs/wd-cmd-2` with the plan of the simulated model as it stood at wd-cmd-2 (code typed from the lookup's answer; later the task's plan was mended to repeat the take over the lookup's row and bind the code to `{$row: code}`, which is the way the draft offers).
Root cause (not fully traced): Core saves a step whose literal came from an earlier answer without noticing the equality (the earlier step's rows hold that exact value), and the validation of a replay (`check`, here the count of acts) does not compare what was acted on. The model's only way to make the chain general is a repeat over the lookup's rows; a model that does not know that writes a Flow that is right for its first input only. The earlier C1 (data actions left out of the Flow as did_not_work) is fixed on t1134: find and count are kept.
Seen in: `runs/wd-cmd-2/output.txt`, rows "find-take-asked 2" and "3" (oracle: took E-7702 instead of S-4406 and H-3311).

## WD-5. A Flow whose first run lost its client (it ended and came back as a new session) cannot be run by the offline engine, so the next run ends `failed` though its act was made once and right.

What: situation `lost-answer-not-twice`: the first run's refund is made, the client process ends before the answer leaves, and the client is started again on its folder. Run 1 then settles by looking and counts the refund done. Run 2 (another amount) replays: its acts are right (the list read, then `refund 7.25`, once), but it ends `failed`, path `repaired`, 3 model calls: "The offline engine could not run the Flow on 1 of its recordings: recording.<id>: the engine refused its recording (ambiguous_context): the trace's operations went to more than one session and none was named." A client that comes back after its process ended is normal.
Where: `packages/fluxiq/src/client-gateway/trace-matcher/trace-admission.ts:44-45` (`servedSession`: when the recorded operations went to several sessions and `input.sessionRef` is absent, the trace is refused `ambiguous_context`); the caller that runs the recording offline does not name a session.
Command: `node scripts/any-environment/run.mjs --situation lost-answer-not-twice --out scripts/any-environment/runs/wd-sit-lost-2`.
Root cause: the matcher stands in for one session and is asked for none; a recording that a reconnecting client split across two sessions has no one session to stand in for, and nothing chooses the last or the only one that served the acts.
Seen in: `runs/wd-sit-lost-2/situation.lost-answer-not-twice/run-2/row.json` (status failed, path repaired).

## WD-6. A step that types into a field that keeps a secret always ends `unknown`, even when its client answers `succeeded`, so a FluxNode with a secret input can never finish.

What: `orders.sign-off` ("put {passphrase} into the supervisor passphrase field, then use the button that signs the day off", `passphrase: secret()`). The model can only write the typing step (`write: true`, bound to `{$input: "passphrase"}`): `core.run_flow` on it answers `run_flow.nothing_to_run`, and completing with written steps only is refused `answer_first.nothing_to_judge`. When the saved Flow does run the typing step, the client answers `succeeded` (its act log shows `enter` with the digest of the right passphrase) and Core records `orders.enter failed orders.enter.unknown`; the step is retried 3 times (4 enters in all) and the run stops "at step 3". No press ever follows, nobody is signed off.
Where: `packages/fluxiq/src/framework/environments/evidence/run-node/effect/act-effect.ts:20` (`targets.some((node) => (node.secret ?? []).length > 0)` returns "unknown" for an act on a node that keeps a secret); `packages/fluxiq/src/framework/environments/call-outcome/did.ts:46` ("Done by its client's word, and not by the environment's: neither can be taken alone" returns "unknown" when the client says succeeded and the environment says unknown).
Command: `node scripts/any-environment/run.mjs --situation secret-input-on-resume --out scripts/any-environment/runs/wd-sit-secret-2` (rows "3 resumed with the secret" and "4 replay with the other keyholder's"); `--world orders --task sign-off`.
Root cause: Core cannot tell whether an act on a secret node changed anything (the secret attribute's value is withheld from the views it compares), so it never takes it as done; nothing offers another way to settle it (a read, the client's word alone), and a typed secret is exactly an act on such a node.
Seen in: `runs/wd-sit-secret-2/situation.secret-input-on-resume/run-2/steps/index.md` (four steps "orders.enter failed orders.enter.unknown"), the client's `acts.jsonl` (4 `enter` acts, status succeeded).

### WF-4 addendum (wf, later run)

A second run of `situations/person-question.mjs` ("unanswered" scenario) did not loop after the question timed out (the engine's
`waitUntil` was ten minutes on, not two): the run ended `stopped` with only "You stopped the task, so the Flow was not
checked against its recordings.", no `resumeHandle` and no `waitingFor`. Either way the unanswered question does not park the run
as `waiting_for_person`, which is what a program with no person to ask needs in order to carry on later.

## WF-12 A replay whose client is away falls into exploration with no client

Found by `situations/client-gone-mid-run.mjs` (runs 2 and 3). A Flow's replay whose client is away at a step (gone after the first
act, or from the start) ends that step as "Outcome uncertain: the step may already have taken effect ... the run stops here", then
the run starts model exploration with no client (`environment.no_client` on every look), loops and is not resumable. A client that
comes back three seconds later finds a run that has already given up. Expected: the replay waits for its client and goes on.
Same family as WF-1.

## WF-11 note (wf)

`situations/client-gone-mid-run.mjs` run 5 (an exploring run with the connection closed after its first act) is the case that showed it
first (`set-two`, two acts: the recording's operations went to two sessions and the run ended failed, `ambiguous_context`, though both
acts were made once). Run 5 now uses the water-tank task, which has more acts after the drop.

## WF-13 A stopped run's recording fails its Flow, so the next run of the task cannot finish

Found by `situations/stop.mjs` (`runs/wf-stop-4`, run 2). The first run of `warm-tank` is stopped after its first act. The
second run of the same task, from a hub put back as it started, does the whole task and passes its check, then
the offline engine runs the Flow against the Flow's recordings and answers `passed: 1, failed: 1, verdict: failed`
(`events.jsonl` seq 54). Core then starts new rounds "from the page as it stands", on a world the run has already changed
(`attempt.act_already_done`, a wait on a cooling tank that fails), and the run never ends achieved, nor is the Flow saved.
The same task with no stopped run before it (`runs/wf-engine-restart-during-run-3`, run 1) achieves in one round with 8 calls.
A recording that ends where the person stopped is evidence of a run that did not finish; it should not be held against
the Flow. (The cause is read from the events and the comparison, not from Core's source.)

## WD-7. A read made only to settle an act (Core demands one before a second act on the same control) becomes the recording's result, so an act-only Flow that drops it fails the offline engine and the run starts another round.
What: orders `hold-and-back` (mark an order on hold, dismiss the notice, mark it waiting again, dismiss). Core refuses the second mark with `attempt.act_look_first` until a call that reads is made; the model reads (`orders.list`), marks again, and drops the read from the Flow (draft step 5 shows `dropped`; steps 2, 3, 6, 7 are kept). The offline engine then fails the Flow: "The Flow ended on other rows than the ones the recording's result was read from" (`recording.same_rows`), a new round starts, and the run ends `stopped` after the same decision answer comes three times.
Where: `packages/fluxiq/src/client-gateway/trace-state/recording.ts:108` (`resultEntry = lastRows(entries)`, line 142) and `verdict.ts:37-45` (`sameSet(end.rows, recording.resultRows)`).
Command: `bash aerun.sh <log> --world orders --runs 4 --out scripts/any-environment/runs/wd-orders-4` (row `orders.hold-and-back`).
Root cause: the recording's reference result is the last read of the recording that returned rows, whatever the Flow's own result is. A read the Flow does not keep, and was made only because the first rule needs one, is that last read, so a Flow of acts only (no data asked) ends on no rows while the recording "read its result" from the list. The reference should be the rows of the step the Flow's result is built from (none for an act-only Flow), not the recording's last read.
Seen in: orders / hold-and-back, runs 1 to 4 (wd-orders-4). The same would hold for any act-only task whose second act on one control needs a read first.

## WF-14 A carried-on run's outputs hold only the acts it made itself

Found by `situations/engine-restart-during-run.mjs` (`runs/wf-engine-restart-during-run-4`, episode "engine killed mid-run").
The engine is killed after the first act (the boost on). The run is found again (`waiting_for_person`, with a handle), and
carried on. It does the recorded steps ("Already done: Water tank boost", the wait, the read, the boost off), but its result's
`outputs.acts` lists one act where the same task in one piece lists two, so the task's check (`outputs.acts.length === 2`)
refutes it and Core starts new rounds, which end stopped. The client's own log shows each act made once. Expected: a carried-on
run's account of what was done includes what was done before it was interrupted.

## WF-11. An exploring run whose client's connection closes after an act and comes back leaves a recording spread over two sessions, which the offline engine refuses, so the run ends `failed` though every act was made once.
(Added by the sub-supervisor t1140b: wf's report names WF-11 and only its note above was appended.)
What: hub `set-two` explored with `dropAfterNextAct` on the first act; both acts made once; the run ended `failed`, `ambiguous_context`. Same cause as WD-5 (a client that ended and came back); here only the connection closed.
Where: `packages/fluxiq/src/client-gateway/trace-matcher/trace-admission.ts:44-45` (as WD-5).
Command: `node scripts/any-environment/run.mjs --situation client-gone-mid-run --out scripts/any-environment/runs/<new>` (run 5).
Root cause: as WD-5: the offline run names no session, and a recording served by two sessions of one client has no single one to stand in for.
Seen in: `runs/sup-all-1/situation.client-gone-mid-run/` (row pending on WF-11).
