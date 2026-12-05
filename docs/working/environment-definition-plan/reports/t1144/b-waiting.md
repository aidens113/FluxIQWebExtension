# t1144 b-waiting: WF-1, WF-12, WF-4, WF-9

## Outcome

Partial, by design of what I found: WF-1, WF-4 and the "falls into model exploration" part of WF-12 were already fixed in this tree by t1138 and t1131 (the harness baseline run before my edits proves it). WF-9 was real and is fixed. WF-12's remaining gap is a mismatch between the situation and the brief (below), not a Core defect I could find.

## What the baseline showed (runs/t1144-base-wf1, -wf12, -wfpq, before any edit of mine)

- WF-1 (`no-client-at-start`): run ended `waiting_for_person`, `waitingReason: client`, `waitingFor: "Connect a Home hub client, then carry this on."`, 0 model calls, 0 acts, a handle; carried on with the client there it achieved; replay 0 calls. Both "pending on WF-1" rows passed. 7 rows: 7 passed.
- WF-4 (`person-question`, unanswered): ended `waiting_for_person`, reason `person`, "It needs your OK before it does something that cannot be taken back.", handle, 0 model calls, 0 acts; carried on with yes it achieved with the one refund. The three "pending on WF-4" rows passed.
- WF-12 (`client-gone-mid-run`): run 2 (client away after the first act) and run 3 (away from the start) both end `waiting_for_person` / `client`, 0 model calls, no exploration. The rows fail only because the situation expects `achieved` from that one run with no carry-on.
- WF-9 (`person-question`, no): ended `stopped`, only words "You stopped the task, so the Flow was not checked against its recordings." Row still failing before my fix.

## What t1138 (and t1131) already covered

`answer-first/client-wait/**` (decide before any model call, `waiting_for_client` ending, `client_not_connected`, round watch that ends a round when the client leaves, lost act told as uncertain), `evidence-runtime.ts` (`clients`; a `no_client` refusal is never put to a model), `attempt/ending.ts`/`flow-stage.ts` (waiting endings), and t1131 finding 16 (`events/person-sink.ts` + `run-attempt.ts` `PERMISSION_UNANSWERED` -> `waiting_for_permission` -> `waiting_for_person` with handle; no clock of Core's). Existing tests: `fluxnode/tests/no-client/tests/no-client.test.ts` (5 cases incl. replay with no client, replay its client left) and `fluxnode/hosts/tests/unanswered-run.test.ts`. I checked the code paths by reading; I added no change for WF-1, WF-4 or WF-12 because there is nothing left to fix at their stated roots. `not-ready.ts` still treats `environment.no_client` as a transient not-ready: that only rides out a brief drop inside one call (retries wait on a client returning), and the round watch ends the round before a model could see it.

## WF-9: fix

Root cause: a person's no was known to the gate and the chat but never carried to the attempt's ending; the ending for a stop has only the stop wording (`offline-engine/after-draft.ts:78`, "You stopped the task..."). The result contract has no words channel for `stopped` (`endingCause` only for `failed`; `contracts` not touched), so the words go where a stopped run's words already live: the offline note, and the start's refusal is kept on the attempt.

- `chat-permission/declined-words.ts` (new, exported by the barrel): "You did not allow FluxIQ to delete or remove something, so it did not do that." from the act classes, in the question's own phrases.
- `chat-permission/start.ts`: now also returns `declined` (the classes of the question just answered no, or an earlier no the chat held for a class this task needs).
- `attempt/state.ts`: `declined?` on the attempt; `attempt/run-attempt.ts`: sets it from the start, passes `declined: () => words` to the offline stage.
- `offline-engine/after-draft.ts`: a stop that follows a refusal says "<refusal words> The task stopped there, so the Flow was not checked against its recordings." A stop with no refusal says what it always said.

Proving tests (new): `chat-permission/tests/declined-words.test.ts` (2), `chat-permission/tests/start-declined.test.ts` (3), `offline-engine/tests/after-draft.test.ts` (+2). Mutation: replacing `input.declined?.()` with `undefined` in after-draft.ts failed exactly the new WF-9 test (1 failed, 13 passed); restored afterwards (diff shows only my 6 added lines). The new note matches the situation's plain-words regex ("did not", "allow") and has no em dash. Not run: the harness (not allowed).

## WF-12: open point for the supervisor

Core now waits for the client and does not explore with none. The situation (`client-gone-mid-run.mjs` runs 2 and 3, which I may not edit) expects `achieved` from the same run after a 3 s absence, with no carry-on; the brief and the existing mechanism end the run `waiting_for_person` with a handle. To make those rows pass either the situation carries the run on after the client returns (as `no-client-at-start` does), or Core would have to hold the run open for an unbounded wait in place, which is a different design from the one the brief names. I did not build that. Also unverified: run 3's `path` reads `explored` (nothing ran yet) where the situation wants `replayed`.

## Files changed (all under packages/fluxiq/src/framework/automation-service/service/answer-first/)

Owned: `chat-permission/start.ts`, `chat-permission/index.ts`, `chat-permission/declined-words.ts` (new), `chat-permission/tests/declined-words.test.ts` (new), `chat-permission/tests/start-declined.test.ts` (new).
Unowned by anyone listed (flagged): `attempt/state.ts`, `attempt/run-attempt.ts`, `offline-engine/after-draft.ts`, `offline-engine/tests/after-draft.test.ts`.

## Commands and results

- `vitest-groups --groups=parallel,real-sql` on `chat-permission` and `offline-engine` -> parallel 7 files / 34 tests passed; real-sql 2 files / 3 tests passed.
- Mutation run of after-draft.test.ts -> 1 failed (the new WF-9 test), 13 passed.
- `tsc --noEmit -p tsconfig.json` -> one error, not mine: `fluxnode/run-context/attempt-request.ts(28,70): TS2724 ... no exported member named 'automationStudioFlowBootstrapInstructionAsk'` (another worker's in-flight change in `runtime/flow-authoring/bootstrap`). My files typecheck clean.
