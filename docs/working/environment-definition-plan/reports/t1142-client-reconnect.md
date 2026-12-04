# t1142: a client that leaves and comes back mid-run is one client (t1142b)

## Outcome

Partial. Rules 1 to 4 and 6 hold and are proven end to end. Rule 5 (the engine restarted mid-run) is half covered:
the run waits, resumes with the returning client, reaches its result and makes no act twice. The offline engine does
not read the attempt's two recordings as one. Its verdict on them is `failed 2`, and the cause is named below.

A client that leaves and comes back during an exploration now ends `achieved` with offline `passed 1, failed 0,
notCovered 0`. Before this work it ended `offline_engine_failed` (`ambiguous_context`). Later runs replay with 0 model
calls, including one where the client leaves and comes back during the replay. Getting there exposed a product defect
(item 5 below): a saved Flow's step could not wait for a client that was away. It is fixed.

## What changed and why

Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQ`. Paths are under `packages/fluxiq/src/` unless they say
otherwise. Nothing was edited in `offline-engine/{engine,world,check}.ts` or `answer-first/attempt/*`.

1. **The line of sessions** (`client-gateway/trace-matcher/session-line.ts`, which is rewritten, plus
   `trace-admission.ts` and `recorded-deliveries.ts`). Sessions count as one client's line only when the recording
   proves it:
   - each claim record names the same paired client and the same domain;
   - each session ended before the next opened.

   The recording is refused in plain words when:
   - operations went back to an earlier session;
   - two paired clients were asked;
   - the environments differ or are undeclared;
   - sessions overlap;
   - some operations name no session.

   "What became of a command" questions (`server.reconcile_command`) count as asks. A later session that was asked
   nothing joins the line when it is proven the same way, and is left out otherwise. Deliveries come from every session
   of the line in recorded order. They leave out the session-establishing messages, which now include
   `client.credential_received`.
2. **The tap** (`client-gateway/service/trace-tap/tap.ts`). A trace now claims a returning client's new session at
   `server.session_ready`, so the recording names who holds it before anything is asked of it.
3. **The state engine** (`client-gateway/trace-state/`).
   - `recorded-calls.ts`: a lost answer reads as what the run was told (the gateway's `answer_never_came` record's
     `result`), unless the client's own answer came first. What a client showed belongs to one session only: the last
     call before it left led to what it showed where it came back. A call sent there before it showed anything is
     marked `unseen`.
   - `recording.ts`: an `unseen` call has no position.
   - `walker.ts`: new rule 8. From an unseen point, a gap reads `client_view_not_recorded`, except `would_repeat_act`.
   - `engine.ts`: the unplaced reason becomes that code there.
   - `types.ts` and `gap-codes.ts`: the new field and code.

   Note: `recording.ts`, `walker.ts`, `types.ts` and `gap-codes.ts` are outside the literally listed
   `{recorded-calls,engine}.ts`.
4. **"Not covered at that point."**
   - `framework/automation-service/service/offline-trial/state/covered-gaps.ts` (new; exported in `state/index.ts`).
   - `evidence-result.ts`: gaps after the uncovered point are not told apart.
   - `answer-first/offline-engine/recording-result.ts`: covered gaps fail. Otherwise the recording and its step are
     `not_covered`, with the words "the client left and came back there, and the recording does not hold what it
     showed then".
   - Outside owned paths: `flows/authoring/model/offline-trial/vocabulary.ts` (+ the code; "last ten") and
     `offline-trial/tests/gap-vocabulary.test.ts`.
5. **Defect fixed: a saved Flow's step could not wait for a client that was away** (outside owned paths, one line:
   `framework/environments/dispatch/dispatcher.ts:96`, plus its header comment).
   - The dispatcher refused `environment.no_client` with `{category: "blocked_by_capability_or_policy", retryable:
     true}`. `parseRuntimeFailureRecord` rejects that combination, so the record was dropped and Core's retries never
     waited.
   - A replay whose client dropped therefore failed its next step at once. It went to repair: 50 model calls, `path:
     "explored"`, seen in the first run of the proof.
   - It now refuses as the live path's not-ready refusal does: `{unexpected_state, retryable, transient, unacted,
     certainNoEffect}`. Core's ordinary retry policy then waits. No count or wait was changed.
   - Test added in `framework/environments/dispatch/tests/dispatcher.test.ts`.
   - Not edited: `client-gateway/service/command-reconcile/**` and the call-outcome files.
6. **Proof and tests** (new unless marked).
   - `client-gateway/trace-matcher/tests/{reconnecting-episode.ts, session-line.test.ts}` (16 tests).
   - `framework/environments/offline/tests/{recorded-reconnect.ts, recorded-reconnect.test.ts}` (4 tests).
   - `answer-first/offline-engine/tests/recording-result.test.ts` (3 tests).
   - `framework/environments/offline/tests/client-reconnect.test.ts` (5 tests).
   - `framework/environments/offline/tests/engine-restart.test.ts` (1 test).
   - Edited: `trace-state/tests/{recorded-calls,shown}.test.ts`, `offline-trial/state/tests/run.test.ts`,
     `offline/tests/recorded-kiosk.ts` (option `waitMs`).
   - `offline/tests/reconnecting-kiosk-lane.ts` now has `leaveAfterNextAnswer`, `restart` (closes the instance and its
     listeners and opens a new one on the same files and ports) and `pairings`, and answers a read rule's `data`.
7. **Docs.**
   - `docs/architecture/environments.md`: a new block, "A client that leaves and comes back is one client" (live, in
     the recording, offline, and the engine restart as not covered).
   - `docs/fluxnodes/guides/replay-and-offline-building.md`: one paragraph in section 3. It uses no web terms.

**The end-to-end proof** (`client-reconnect.test.ts`) runs through the real WebSocket gateway listener, the real
`createEnvironmentClient`, the FluxNode API and `@fluxiq/sdk` `fluxiq.run`, with a scripted model. It covers five
cases:
- a drop before the first act;
- a drop between two acts;
- a drop during a read whose answer is lost (a 30 s wait, then reconciled);
- a drop during the lasting `pay` whose answer is lost;
- two drops in one run.

Each exploration reaches `achieved` with offline `passed 1, failed 0, notCovered 0`. Each act is performed exactly
once. In the lost-pay case, the act is reconciled on `session-2` and its act record says `landed`. Each case is then
followed by three replays with `path: "replayed"`, cost `{calls: 0, tokens: 0, usd: 0}`, no model request at all and
the four acts once each. In the second replay the client leaves after its first act and comes back (one more ready
session).

## Commands run and observed results

All heavy steps ran through `heavy-slot.mjs`.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` (packages/fluxiq), label
  `t1142b-final`: `TSC 0`, no output. An earlier run reported one error, TS2322 in `recorded-calls.test.ts:46`. It is
  fixed (`JsonObject`).
- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/client-gateway src/framework/environments
  src/framework/automation-service/service/answer-first src/framework/automation-service/service/fluxnode
  src/framework/tests src/framework/automation-service/service/offline-trial src/flows/authoring/model/offline-trial`,
  label `t1142b-acceptance`:
  - parallel: `Test Files 360 passed (360)`, `Tests 2837 passed (2837)`;
  - real-sql: `Test Files 135 passed (135)`, `Tests 791 passed (791)`;
  - `all groups passed`, exit 0.
- `node --max-old-space-size=8192 scripts/structure-audit.mjs` (Core root):
  - First run: `FAIL [imports] .../offline/tests/reconnecting-kiosk-lane.ts: 3 import(s) reach into another
    directory's files`. Fixed by importing from the `server/fluxnode-api` and `server/client-gateway-websocket` barrels.
  - Rerun: `structure-audit: passed (465 warning(s), 1322 baselined)`, exit 0.
- After that import fix, `client-reconnect.test.ts` and `engine-restart.test.ts` were rerun (real-sql): `Tests 6 passed
  (6)`, `VITEST 0`.
- **Mutation check.** Each new rule was taken out in turn, the six unit test files were run, and the file was restored:
  `C:/Users/osrs_/AppData/Local/Temp/claude/s/563693504118/scratchpad/mutate.py`, logs `mut.log` and `mut2.log`
  beside it.
  - 28 mutations were run. These 27 now each fail at least one test: tap claim at ready; reconcile counts as asked; went back; unnamed
    paired client; unnamed environment; different paired client; different environment; overlap; some sessions unnamed;
    a later unasked session joins; a host's stream is no session; deliveries from every session;
    `credential_received` not delivered; lost answer as answer; the client's answer first; `after` read where it came
    back; unseen marked; end read on the last session; unseen has no position; rule 8 gap; rule 8 keeps
    `would_repeat_act`; an unseen call answers nothing; unplaced reason; covered gaps; failed only on covered gaps; the
    step not covered; the recording's words.
  - Three mutations first survived: reconcile, host stream and `credential_received`. A test was added for each, and
    each now fails with its rule out.
  - A fourth survivor, "a computed read skips unseen reads", was removed from the source as untested and unneeded.
  - The dispatcher fix, reverted: the end-to-end "between two acts" test exits 1. Before the fix, that test's replay
    went `explored` with 50 calls.

## Not verified

- **Rule 5, the offline half.** The probe (`engine-restart.test.ts`, before it became a test) showed that after the
  restart the run waits `waiting_for_person` with a resume handle (`FLUXNODE_INTERRUPTED`). The resume reaches
  `achieved` on the same attempt id, `pay` is done once, and the client is paired once. The attempt is then in two
  recordings, one per engine instance, each holding only its part, and offline reads `failed 2`. The test asserts only
  what holds and does not assert the offline verdict. What stops the rest, exactly:
  1. **Two traces.** A trace's session and paired-client references are per trace (opaque, `client-1` in each). So
     nothing in the two recordings can prove they are one client's, and joining them would need a reference that
     outlives a trace.
  2. **Two recordings.** The attempt's recording lives in a memory store until the attempt ends
     (`runtime/recording/gateway-trace/attempt-recording/recordings.ts`). An orderly close saves the first half
     (`flow-recordings/attempt.ts` `keptAfterThrow`). The resume opens a new recording, and `flow-recordings` saves it
     separately.
  3. **A hard kill.** The first half would be lost, which follows from point 2. This was not run.
  4. **The same defect without a restart.** By the same mechanism, any carried-on attempt (a `budget_out` resume, or a
     person's Stop then Carry on) also leaves split recordings that each start mid-task. This was not run.

  The fix spans `flow-recordings/**`, `runtime/recording/gateway-trace/attempt-recording/**` and the tap's reference
  map, which are outside my paths.
- **Orderly shutdown through the production order.** `server/cli/run-dev.ts` closes `fluxNodes` before the instance.
  The first probe used that order and saw the run end `stopped` with no resume handle ("You stopped the task"). It
  cannot be carried on. The lane now closes the instance first (as the existing `secret-lane.ts` restart does), which
  leaves it waiting.
- A client away for longer than Core's retry waits (250 ms, 1 s, 2 s by default) is not shown. A replay then fails the
  step and goes to repair. The client in these tests is back in about 1 s (its reconnect base delay).
- No browser, no live model, and no downstream tests. The full `pnpm check` and the full Core suite were not run.

## Open questions or contradictions found

1. **Is a restart that ends a run `stopped` with no handle a new way for a task to end?** `fluxNodes.close()` before
   the instance closes (the order `run-dev.ts` uses) ends the run `stopped` with no resume handle. That reads against
   "a task ends only with its final result or with its budget gone" and t1125's "a restart is not a new way for a task
   to end". It is outside this brief.
2. **Who joins an attempt's split recordings?** Joining them, as Not verified describes, would make rule 5 whole for
   carry-ons too. Until then the offline engine fails them. With the purse left, the build then spends calls repairing
   against recordings it cannot pass: 65 calls in the probe's resume. This needs a decision from the lead, and probably
   its own task.
3. **A model asking with no client.** While no client is connected, a model's look and `core.run_node` calls return
   `environment.no_client`, and an exploring model keeps asking. The first proof run burned its purse that way after
   the replay failed. With the dispatcher fixed, a replay no longer reaches that state on a short drop. A long absence
   still would, which is existing behaviour.
4. **`dispatcher.ts` is outside my paths.** The one-line change is listed above for whoever owns it (t1134's tree may
   touch the same file).

```text
Outcome: Partial
Changed: (Core, packages/fluxiq/src/) client-gateway/service/trace-tap/tap.ts; client-gateway/trace-matcher/{session-line,trace-admission,recorded-deliveries}.ts; client-gateway/trace-matcher/tests/{reconnecting-episode.ts,session-line.test.ts}; client-gateway/trace-state/{recorded-calls,engine,recording,walker,types,gap-codes}.ts; client-gateway/trace-state/tests/{recorded-calls,shown}.test.ts; flows/authoring/model/offline-trial/vocabulary.ts; framework/automation-service/service/offline-trial/state/{covered-gaps.ts,index.ts,evidence-result.ts,tests/run.test.ts}; framework/automation-service/service/offline-trial/tests/gap-vocabulary.test.ts; framework/automation-service/service/answer-first/offline-engine/{recording-result.ts,tests/recording-result.test.ts}; framework/environments/dispatch/{dispatcher.ts,tests/dispatcher.test.ts}; framework/environments/offline/tests/{client-reconnect.test.ts,engine-restart.test.ts,reconnecting-kiosk-lane.ts,recorded-kiosk.ts,recorded-reconnect.ts,recorded-reconnect.test.ts}; docs/architecture/environments.md; docs/fluxnodes/guides/replay-and-offline-building.md
Validation: `tsc --noEmit -p .` -> exit 0; `vitest-groups --groups=parallel,real-sql <acceptance dirs + offline-trial>` -> 360 files/2837 tests and 135 files/791 tests passed; `structure-audit.mjs` -> passed (465 warnings, 1322 baselined); 27 rule mutations each fail a test (the 28th rule was removed as unneeded)
Not verified: offline reading of an attempt split by an engine restart (two recordings, failed 2; cause named); a hard kill; a client away longer than the retry waits; production shutdown order ends a run stopped without a handle; no browser, live model or downstream tests
Report: C:/Users/osrs_/FluxStuff/fxwork/t1142/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1142-client-reconnect.md
Notes: Fixed a real defect outside owned paths: dispatcher refused no_client with an invalid failure record, so replays never waited for a returning client (1 line, dispatcher.ts:96).
Restart: run waits, resumes, reaches result, pays once; the attempt's two per-engine recordings are not joined (needs flow-recordings + attempt-recording work).
Held-security note unchanged; nothing exploitable found in this round.
```
