# t1142: a client that leaves and comes back mid-run is one client (t1142b to t1142d)

t1142b's and t1142c's designs and proofs stay in this tree's history (the line of sessions, the tap claiming at
`session_ready`, unseen calls, the dispatcher's `no_client` fix, closing the engine is not a Stop, one recording per
attempt across a restart). This report is t1142d, brief `briefs/t1142d-restart-and-finish.md`, rewritten over round 1's.

## Outcome

Partial.

- **Done, each with a test that fails with its fix taken out:** item 1 (secret inputs in the offline trial), item 2
  (a clean tree: the 14 type errors and the 5 real-sql failures, each traced to its commit and fixed at the cause),
  item 3 (the orderly-stop row), item 4 (the killed row's look move, Core's words kept free of web words), item 6 (a
  follower of a killed engine's run hears its ending).
- **`engine-restart-during-run`: 12 rows, 12 passed, 0 failed.** Two further causes were found and fixed on the way:
  the stand-in never ran for an attempt the task remembered no steps of, and a reading that moves by itself was
  refused for ever after one `environment.node.changed`.
- **Item 5, partly done.** The draft fix landed: the refund whose answer never came is now a step of the Flow. A second
  cause was also fixed: a FluxNode's outputs counted only landed acts, so a run whose one act may have landed had no
  outputs, and its completion was turned down for ever. Run 1 now passes its completion check, and run 2 replays and
  passes. Runs 1 and 5 still end `stopped`, for a third cause that is not in the draft: the offline state engine serves
  a recorded lost answer as the act's failure (Open questions 1). Those two rows are marked pending on that cause, with
  its true reason, in place of "t1134 round 3".
- **Typecheck.** The lead withdrew the package-wide tsc in the middle of the task. The changed-files typecheck reports
  0 errors over 82 files.
- **`secret-input-on-resume`:** 7 rows, 5 passed, 0 failed, 2 pending on WD-6 (another team's defect).
- **`run.mjs --all --model simulated`:** 337 rows, 290 passed, 3 failed, 44 pending. All 3 failures were the
  engine-restart killed row. Its cause is in the harness's look move (item 5 below, "A second cause"), and that is now
  fixed and unit-tested. The situation was **not** rerun after the fix: the lead's wrap-up came while the rebuild and
  the rerun were queued for a heavy slot, so I stopped them.
- **Both structure audits pass**: Core after three fixes the audit asked for (Addendum), and downstream.

## What changed and why

Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`. `S` is
`packages/fluxiq/src/framework/automation-service/service`.

1. **Secret inputs in the offline trial (item 1).** `S/offline-trial/state/run.ts` binds the run's secret inputs into
   the offline trial, as a live run does. The comment in `S/answer-first/offline-engine/check.ts` is updated. Test:
   `S/offline-trial/state/tests/secret-inputs.test.ts`.
2. **The 14 type errors (item 2).** These are tests of this branch that met dev's 5dea02f7a (`ClientGatewayActionCommand.lasting` is
   now required) and a66279986 (`admission.sessionRef` became `sessions`).
   `client-gateway/trace-matcher/tests/session-line.test.ts` now passes `lasting: false`.
   `runtime/recording/gateway-trace/attempt-recording/tests/joined-copy.test.ts` reads `admission.sessions`.
3. **The 5 real-sql failures (item 2), three causes:**
   - *Four `client-reconnect` tests.* Merge 6ddb6769d brought t1138's round watch, whose `executeTool` called
     `checkpoint()` before each call. That ended the round, and made the run wait for a person, whenever the client was away for
     a moment. 131975c8a's dispatcher, by contrast, waits for the client to come back (the `environment.no_client`
     not-ready retry). Fix: `S/answer-first/client-wait/round-watch.ts` no longer refuses a call before making it.
     Only a call that comes back to no client connected ends the round. Tests in `client-wait/tests/client-wait.test.ts`:
     "leaves a call made with none connected to meet that itself, and ends when it comes back to none" and "goes on where
     the client its call was made without came back while the call waited for it". `fluxnode/tests/no-client/tests/no-client.test.ts`
     now expects `liveSteps: 4`: the late call reaches the domain and comes back to no client, and it is still never put to
     the client nor its refusal to the model.
   - *The flaky "during a lasting act whose answer is lost".* `framework/environments/evidence/run-node/live-call.ts`
     rendered the act's answer from `store.latest(oldSession) ?? before`. That is the pre-act view once the old session
     is forgotten. It now renders the view of the session the client came back on, found with
     `environmentClientSession`. `framework/environments/tests/fake-client.ts` gained `comeBack()`. Test: the new describe
     in `run-node/tests/call-effect.test.ts`.
   - *`resumed-recordings` "is kept for what it is…".* 131975c8a made a synthesized `answer_never_came` count as the
     call's answer in recorded-calls, so t1138's `unansweredActs` no longer saw a lost act. Fix:
     `S/flow-recordings/carried-on.ts` also holds an act whose answer reads `timedOut` as unanswered. Test:
     `flow-recordings/tests/carried-on.test.ts`, "an act whose wait ran out before the wait for a person".
4. **The orderly-stop row (item 3), two causes.**
   - *The stand-in.* `S/answer-first/carry-on/left-at.ts` treats a carried-on attempt that has no saved step saying it
     ran as one whose progress is unknown (`progressUnknown`). Round 1's fix covered only origins whose `ran` was
     unset. The harness showed that an attempt Core closed or killed under it has no remembered steps at all:
     `task-memory ... attempts[1].steps: []`. Its stop is now its first saved step. `S/answer-first/flow-run/stand-in.ts`
     then pairs the steps done by hand with the end of the saved Flow (`tailPairs`). Before this, the Flow was
     switch, wait, read, switch, wait. The trailing wait failed offline with `argument_mismatch`, and the attempt was
     repaired in a loop (1,500 steps). Tests: `carry-on/tests/left-at.test.ts` and `flow-run/tests/stand-in.test.ts`.
   - *A moving reading.* `framework/environments/evidence/run-node/changed-refusal.ts`: the `environment.node.changed`
     refusal shows the view as it now stands and invites one identical resend (`diagnostics.resend: "accepted_once"`,
     t650's mechanism). Before, the tank's temperature had moved one degree between the view and the call, and Core's
     repeat guard refused the same call unrun for ever. Test: `run-node/tests/targets.test.ts`.
5. **The killed row's look move (item 4).**
   - Core's words: `runtime/answer-first/act-record/gate/act-gate.ts` (`LOOK_FIRST_SAID`) and `act-record/record.ts`
     (`MODEL_RULE`) now say "Read where its effect would show, with a call that only reads".
   - The harness's simulated model: `scripts/any-environment/lib/decisions.mjs` has the `step(id, decide, look, shows)`
     move, and `worlds/hub/tasks.mjs` gives the warm-tank "on" step `readTheHub` with its check.
   - **A second cause, found in the `--all` run.** There the kill landed while "on" was in flight, so Core answered
     `attempt.act_effect_unknown`. The plan looked, and the look showed the boost on, but the plan read the look's
     view from the call's own answer. Core leaves only a `core.view_reference` there and shows the view itself in
     `core.current_view` (`runtime/llm/decision-context/current-view.ts`). So the check read `"[object Object]"`, and
     the plan ended with "not made again", which made the row `stopped`. The standalone runs had passed only because
     there the kill came after "on" was answered.
     - Fix: `lib/request.mjs` gains `viewAnsweredBy(request, answer)`, which reads a call's view where the request
       carries it.
     - `lib/decisions.mjs` reads the look through `viewAnsweredBy`. It also counts the step done in every later
       request once a later step's call follows the look, since the look's view is no longer in the request then.
     - Test: `scripts/any-environment/lib/tests/look-move.test.mjs` has 3 tests. With the old `decisions.mjs`, 2
       failed and 1 passed. With the fix, 3 of 3 passed.
6. **An unanswered lasting act in the draft (item 5).**
   - New `runtime/llm/evidence-loop/draft/effect.ts`, exported through the barrels and used in `evidence-loop.ts`: a
     mutate call answered `outcome_uncertain` and not said to have applied is a step of the Flow (`proposes: true`,
     with no word on whether it applied). Before, it was `did_not_work`. Test: `evidence-loop/draft/tests/effect.test.ts`.
   - Core's structure audit then failed: the new file made `evidence-loop/` 26 files, and three shared `draft-`. So
     `draft-change.ts`, `draft-shown.ts` and the new one moved, unchanged but for their import paths, into
     `evidence-loop/draft/` (`change.ts`, `shown.ts`, `effect.ts`, with a barrel). Their tests moved to `draft/tests/`
     (`shown.test.ts`, `effect.test.ts`). `trace.ts` imports through `./draft/index.ts`. The path mentions in comments
     were updated in `decision-context/shown.ts`, `decision-context/tests/recorded-windows.test.ts` and
     `decision-handlers/amendment.ts`.
   - `S/fluxnode/outputs/shaped-outputs.ts`: the outputs list every act that stood, landed or may have, each with its
     `state`, as `done_on_site` in the contracts already counts them. Test: `fluxnode/outputs/tests/stood-acts.test.ts`.
   - `scripts/any-environment/situations/lost-answer-not-twice.mjs`: the "t1134 round 3" marks are gone. Run 2 is
     unmarked. Runs 1 and 5 are pending on `offline lost answer`, whose reason is written beside them.
7. **A follower hears the ending (item 6).**
   - `S/fluxnode/fluxnode-run.ts` gained `keptEventsAfter`, `recorded` and `listenKept`. The count of events on the
     record is `onRecord`; it was first named `keptCount`, which the audit's bounds rule read as a bound.
   - `S/fluxnode/run-registry.ts`: `persist` calls `recorded` as part of the save's own promise. My first version had
     a second `.then(..., () => undefined)`, which the audit's swallowed-failure rule refused. A failed write is now
     reported once, by the existing `finalizationFailed`, and readers wait for a later write.
   - `S/fluxnode/events/event-stream.ts` tells an event only once the run's record holding it is written, so an engine
     back after a kill numbers the ending after everything a follower read.
   - Test: `fluxnode/tests/run-registry/tests/run-registry-told-when-kept.test.ts`. The SDK's `follow-run.ts` is unchanged.
8. **Docs.** In `docs/architecture/environments.md`, the section "A client that leaves and comes back is one client"
   now covers:
   - the answer view where the client came back;
   - the round ending only on a call that comes back to no client;
   - a lost lasting answer as a step of unknown effect, listed in the outputs as one that may have landed;
   - the moving-reading resend;
   - a timed-out lost answer held as unanswered;
   - the stand-in from the end back;
   - events told once written.

## Commands run and observed results

Every heavy step went through `heavy-slot.mjs run <label> --need-gb <n> -- ...`, one at a time. The logs are in
`C:/Users/osrs_/AppData/Local/Temp/claude/s/563693504118/scratchpad/t1142d/`.

**Typecheck**
- Package tsc, before the lead withdrew it: `node --max-old-space-size=8192 ../../node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`.
  - Round 1: 14 errors.
  - `tsc2`: exit 0.
  - `tsc3`, after the resend change: exit 0, 0 errors.
  - No package tsc ran after the lead's message.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`, run directly:
  "typecheck-changed: 82 file(s) in 1 project(s), 0 error(s), 44.2 s".

**Changed-directory vitest groups** (`node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql <dirs>`)
- Batch A: carry-on, client-wait, flow-run, offline-engine, flow-recordings, fluxnode, fluxnode/events,
  fluxnode/outputs, offline-trial/state.
  - Parallel: 36 files, 214 tests passed.
  - Real-sql: 1 failed, 54 passed (345 tests), `no-client` `liveSteps` 4 against 3; cause above.
- Batch B: `no-client.test.ts`, environments run-node, environments, environments offline, act-record and act-record
  gate, runtime/llm, runtime/llm/evidence-loop, trace-matcher, attempt-recording.
  - Parallel: 117 files, 1753 tests passed.
  - Real-sql: 6 files, 32 tests passed. These include `no-client` after its update and `client-reconnect` 5 of 5.
- Batch A's other real-sql files passed in that same run, including `resumed-recordings`.

**Without-fix proofs** (each fix swapped out, the test run, the fix restored and checked by grep)
- Draft-effect ×2, client-wait ×2, carried-on ×1, call-effect came-back ×1: 6 failed, 46 passed.
- `left-at` without the empty-origins rule: 1 failed, 5 passed.
- `stood-acts` without counting may-have-landed: 2 failed, 1 passed.
- Told-when-kept and secret-inputs: failed without their fixes (earlier in this task).
- `targets.test.ts`: passed with the fix, 8 of 8. Its new assertion is on the `diagnostics` field itself, so it cannot
  pass without the fix. That case was not run separately.

**Builds**
- `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build`.
- Exit 0 each time (build2, build3, build4), done because the harness runs against `dist`. The last was before
  the lost-answer rerun. Only test files and harness scripts changed after it.

**Situations**
- `engine-restart-during-run`: "12 row(s): 12 passed, 0 failed, 0 pending". The killed row met
  `environment.node.changed` once and went on with the resend. Each resumed run's offline check ran a 4-step Flow.
- `lost-answer-not-twice`, before the outputs fix: "14 row(s): 12 passed, 0 failed, 2 pending".
- `lost-answer-not-twice`, after it, with the marks removed: "14 row(s): 12 passed, 2 failed, 0 pending".
  - Run 1: verdict "confirmed by check"; then offline `failed 1` (`orders.refund failed client_gateway.answer_lost`), a
    repair, `attempt.act_effect_unknown`, and five refused repeats, so `stopped`.
  - Run 2 passed as a replay.
  - The two failing rows are now marked pending, as above.

## Not verified

- Any live model or browser run (none allowed).
- The changed-directory groups were not rerun after the situation file and the `no-client` test changed; the batch-B
  run covered `no-client` after its change.
- That the moving-reading resend always converges: one resend is admitted per refused key. A reading that moves again
  between the view and the resend is refused again under a new key; seen once, in one harness run.

## Open questions or contradictions found

1. **The offline engine reads a recorded lost answer as the act's failure.** This is what keeps `lost-answer-not-twice`
   runs 1 and 5 from passing.
   - The client that comes back says the refund was interrupted, which the gateway reads as `unknown`
     (`client-gateway/service/action-result-reading.ts`: "A lost answer is `interrupted`, `unknown` or `timed_out`").
   - The environment trace-state reading marks only `timed_out` (`framework/environments/offline/trace-state/answer-reading.ts`,
     `timedOut: answer.status === "timed_out"`). The walker therefore serves the recorded entry as
     `act_recorded_failure` (`client-gateway/trace-state/walker.ts`, `unlandedAct`). The Flow fails on its own
     recording, is repaired, and the run stops.
   - Recommended fix: let the domain reading say that an answer is lost (`interrupted`, `unknown` or `timed_out`). The
     walker would then answer a recorded act whose answer was lost with a gap that stops coverage there, as
     `client_view_not_recorded` does. That means adding it to `gap-codes.ts`, its twin in
     `flows/authoring/model/offline-trial/vocabulary.ts` (the drift test), `offline-trial/state/covered-gaps.ts`, and
     words in `answer-first/offline-engine/recording-result.ts`.
   - `flow-recordings/carried-on.ts` should use the same notion as well: it too checks `timedOut` only.
   - This changes the state engine's domain contract (`ClientGatewayTraceStateAnswerReading`), so I left it for the
     lead's call rather than start it at the end of this brief.
2. **D4, a reading that moves by itself** (h1 report). The resend fixes the loop this situation met; it is not D4's
   whole fix. A node is refused whenever any attribute it showed the model has changed, its unweighted `value`
   included, and a live model is slower than a reading that moves each second. Whether a state attribute should be
   held to the view at all is a design question. It cannot simply be exempted, because a toggle's state does matter
   for a relative press. `warm-tank` stays `notLive`.
3. **The round watch's change of design.** Since t1142, no call is refused before it is made because the client is
   away. This reconciles t1138's checkpoint with 131975c8a's not-ready retry. A call made with no client counts as a
   live step (`no-client.test.ts`).
4. **Stale lines in t1145's area (not touched):**
   - `docs/fluxnodes/guides/runs-and-people.md:99`, as the brief says;
   - `docs/fluxnodes/guides/defining-an-environment.md:292`, "the result holds the lasting acts that landed". It now
     holds those that may have landed too.
5. **Web words left in Core's act-record words** ("On the site", "Pressed a control that changed the page"), in
   `act-record/words.ts`, carried-acts and their kin. They are for the phase 0 audit. I removed only those in the
   item 4 strings.

## Addendum: the last checks

All logs are in `C:/Users/osrs_/AppData/Local/Temp/claude/s/563693504118/scratchpad/t1142d/`.

- **Build5** (`contracts:build sdk:build fluxiq:build client-gateway-websocket:build`, through the gate): exit 0. It was
  needed because the harness refused the secret situation: "fluxiq was built from other source than is here now".
- **`secret-input-on-resume`** (`sit-secret2.log`): "7 row(s): 5 passed, 0 failed, 2 pending". Runs 3 and 4 are
  pending on defect WD-6.
- **`run.mjs --all --model simulated --out scripts/any-environment/runs/t1142d-all`** (`all.log`, exit 1):
  "337 row(s): 290 passed, 3 failed, 44 pending".
  - **The 3 failed rows** are engine-restart-during-run "3 engine killed mid-run": the resumed run achieves; the
    lasting acts were made once; the answer says it achieved. Cause and fix are in item 5, "A second cause". This was a
    harness defect, not Core's: Core answered `attempt.act_effect_unknown`, the look showed the boost on, and the
    harness could not read the view behind Core's `core.view_reference`. The client's `acts.jsonl` showed the boost
    switched on once.
  - **Pending, by reason** (44 in all): WD-1 3, WD-2 4, WD-3 3, WD-6 6, WE-1 1, WE-2 1, WE-3 3, WE-4 3, WF-3 1,
    WF-6 10, WF-7 3, WF-8 2, WF-9 1, WF-12 1, and "offline lost answer" 2, which are `lost-answer-not-twice` runs 1
    and 5 (Open questions 1). The log shows each row twice, once as it ran and once in the closing table, and these
    are the halved counts. 34 rows marked pending passed. The `recording` situation's rows were pass or pending on
    WE-1 or WE-2; none failed.
- **Harness unit test** `node --test scripts/any-environment/lib/tests/look-move.test.mjs`: 3 of 3 passed. With the
  old `decisions.mjs` swapped in, 2 failed and 1 passed.
- **Core structure audit** (`node --max-old-space-size=8192 scripts/structure-audit.mjs`, run directly as the lead
  said):
  - First run (`audit-core.log`): 4 violations, all from this task's own new code: `bounds-register` (`keptCount`),
    `directory-files` (`evidence-loop/` at 26 files), `naming` (three `draft-` files), and `swallowed-failure`
    (`run-registry.ts:209`).
  - Second run (`audit-core2.log`): 1 violation, `imports`: `trace.ts` reached into `./draft/*.ts`.
  - Third run (`audit-core3.log`): "structure-audit: passed (479 warning(s), 1277 baselined)", exit 0.
- **Downstream structure audit** (`audit-down.log`, in `fxwork/t1142/!FluxIQWebExtension`): "structure-audit: passed
  (243 warning(s), 524 baselined)", exit 0.
- **Changed-files typecheck** (`tc-changed3.log`, after the moves): "90 file(s) in 1 project(s), 0 error(s), 39.6 s".
  It ran before the last edit, which changed `trace.ts`'s two `import type` lines into one barrel import; that edit
  was not typechecked.
- **Changed-folder vitest groups C** (`groupsC.log`, through the gate; evidence-loop/draft, evidence-loop,
  decision-context, decision-handlers, runtime/llm/tests, fluxnode/tests), after the moves and the `run-registry` change:
  - parallel: 96 files, 1016 tests passed;
  - real-sql: 36 files, 229 tests passed.

**Not done at wrap-up** (the lead's message: usage nearly out)
- Build6, and the `engine-restart-during-run` rerun with the harness fix. Both were queued for a heavy slot and
  stopped, and no process was left. The rerun is the proof that the killed row passes when the kill lands mid-act. Run:
  `node scripts/build-cache/cli.mjs contracts:build sdk:build fluxiq:build client-gateway-websocket:build`, then
  `node scripts/any-environment/run.mjs --situation engine-restart-during-run --model simulated`.
- `lost-answer-not-twice` was not rerun after runs 1 and 5 were marked pending. `--all` ran it with those marks: 12
  passed, 2 pending, 0 failed.
- The new harness test folder `scripts/any-environment/lib/tests/` is not in Core's `pnpm check` `node --test` list
  (`package.json` is not mine to change). Run it by hand, as above.
