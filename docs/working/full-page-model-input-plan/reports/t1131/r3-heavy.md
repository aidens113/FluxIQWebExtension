# t1131 / r3-heavy

## Outcome

Done. Four root fixes, each with regression tests; Core and domain checks pass, apart from one type error in a test of another lane.

## What changed and why

### Finding 10: a run's commands (Core `service/command-run/controller.ts`)

- No count of a run's commands. Effects are held by key and their capabilities by identity, and the unsettled ones are a set, so one command's cost does not grow with the run. A settled effect keeps only what a later check and the store's admission (`resolveConsumed`) need.
- Guarantees kept: a duplicate is refused, a foreign capability is refused, an unsettled effect blocks, a withdrawn one is never claimed, a consumed ticket still resolves.
- Test: `service/command-run/tests/long-run.test.ts`.

### Finding 7: a repeat checkpoint (Core `engine/automation/repeat/checkpoint.ts`, new `cycle-inputs.ts`)

- One checkpoint is linear in the flow's edges and the cycle's nodes: an index of edges and nodes made once, read per node, and no copy of what else the run holds.
- Same digests as what an attempt collects, proven on 400 random graphs, and a cost test. Test: `engine/automation/repeat/tests/checkpoint-cost.test.ts`.

### Finding 21: what a host keeps for a run

Core:

- `runtime/automation-host/run-scope.ts` (new): `AutomationStudioHostRunScope = { runId, invocationId }`, on the action context, the snapshot capture, the state diff, the repeat observation, and the two target re-acquire requests.
- `boundary.ts`: `runEnded?({ runId })`. Told once per run, by the root frame's `finally`, on every way out; a nested invocation belongs to its root run; a throw changes nothing.
- `engine/automation/frames/host-run.ts` (new) owns it; `run-holder.ts` mints the run's id; `graph-frame.ts` begins and ends it. Callers pass the scope: `host-state/capture.ts`, `repeat/guard.ts`, `target-reacquire/*`, `unbound-reacquire/step.ts`. After the end, what the run left behind it captures nothing and asks nothing.
- `invocationId` came beside `runId`, so that a page is let go deterministically inside a long run (the next attempt of the same invocation), without a clock.
- Build exploration: Core captures host state only in graph runs. Exploration observes through model tools, which hold nothing in this boundary, so there was nothing to end there.
- Implementers (grep): the web host is the only one that is not a test. The service stores the boundary and makes no copying wrapper.
- Tests: `frames/tests/host-run.test.ts` (two concurrent runs; finished, failed, threw, stopped, stopped at a node, parked; nested; left behind; a host that throws), `frames/tests/running-invocation.ts` (helper), and edits in `host-state/tests`, `tests/host-state/tests/diff-inputs.test.ts`, `executor/unbound-reacquire/tests/{fixtures,safety.test}.ts`.

Downstream (`domain/src/runtime`):

- `state-refs/run-lives.ts` (new): one life object per run, held strongly, released at `runEnded`; a captured page is held until its invocation's next attempt begins. `attempt-life.ts` and `weak-index.ts`, with the two holds by clock, are gone; `ref-memory.ts` is a plain map.
- `state-diff/places/memo.ts`, `runtime-repeat/memo.ts`, `target-reacquire/{source-places,return-to-source-place,reacquire-unbound-target}.ts`, `target-reacquire/identity/places.ts` and `host-runtime.ts` read through it.
- `runtime-repeat/memo.ts`: the view token is now made with the host's own secret, as the resource and subject tokens are. The domain run showed that r2's `stateDigest` on a captured ref (`webLlmStateDigest`) was the same string as the private view token, which `host-runtime-repeat.test.ts` forbids. Equality means what it meant.
- Tests: `state-refs/tests/run-lives.test.ts`, two concurrent runs and an 80-step run through Core's executor in `tests/host-runtime-places.test.ts`, two runs in `tests/host-runtime-repeat.test.ts`.

### H-3, what was left (Core `service/fluxnode/hosts/unanswered-wait.ts` new, `events/person-sink.ts`)

- On a host with a held-run allowance, a run waiting for a person gives its place back after the allowance however long the program set its wait, through the end a wait past its time already takes (`waiting_for_person`, resume handle, words saying it was set aside). A local host keeps the program's figure.
- Tests: `events/tests/person-sink.test.ts`, `hosts/tests/unanswered-run.test.ts`.

### Documentation

Core: `docs/architecture/{runtime-ownership,automation-studio,managed-hosts}.md`, `automation-studio/observed-runtime-repeat.md`, `docs/fluxnodes/guides/runs-and-people.md`, `docs/fluxnodes/reference/limits.md`. Downstream: `docs/architecture/{element-identity,page-evidence}.md`.

### Register

`register-r3-heavy.json` removes the command controller's size and the two page holds.

## Commands run and observed results

All through the heavy gate.

- Vitest groups parallel and real-sql over `command-run`, `service/fluxnode/{events,hosts,run-control}`, executor neighbours and `runtime-repeat`: parallel 88 passed, 1 failed (`unbound-reacquire/tests/safety.test.ts`, whose run had never begun; fixed); real-sql 39 passed.
- Same groups over `src/engine/automation` (whole): 1204 passed, 1 failed (`frames/tests/host-run.test.ts`, my own test expected a repeat observation outside a cycle; fixed). The real-sql group has no file there.
- Rerun over frames, repeat, unbound-reacquire, run-repeat-guard, route-signatures, carried-press, landed-acts, executor, no-progress-repair: 164 passed, 1 failed (the same test: its graph had no start). Fixed; `src/engine/automation/frames` alone: 34 passed, 6 files.
- fluxiq `tsc --noEmit`, second run: one error, `src/programs/tests/history-kept.test.ts(74,138)` TS2322, not in an owned file. It ran before the last edit of `host-run.test.ts` (a node added to a test graph).
- The domain test runner reads Core's built libraries, and contracts and sdk in this tree were behind its source, so contracts, sdk and fluxiq were rebuilt: all three passed (each package's `build`).
- Domain tests `runtime/state-refs runtime/state-diff runtime/target-reacquire runtime/tests/ runtime/runtime-repeat`: first 273 of 274 (the view token above); after the fix 274 passed, 0 failed.
- Domain `tsc -p tsconfig.json --noEmit`: no error, also after the last edit. `tsc -p tsconfig.test.json --noEmit`: no error (before the one-line view token edit).

## Not verified

- The structure audits of both repositories, the panel, any browser or Lab run.
- Whole package suites (not asked).
- The rebuilt Core library holds other lanes' state as of the build; a later edit of theirs needs another build.

## Open questions or contradictions found

For the lead or other lanes:

1. `register-r3-down.json` and the downstream `bounds-register.json` still list the two holds of `state-refs/attempt-life.ts`, a file that is gone: drop them.
2. `persistence/automation/project/command-ledger/store.ts`: `claimForRun` and `consumeForRun` still read all of the run's records for each command.
3. `programs/tests/history-kept.test.ts(74,138)` does not compile.
4. An unanswered check on a local host is asked again instead of ending `waiting_for_person` (`rounds.ts`), which `docs/fluxnodes/reference/overrides.md` and `http-api.md` say it does. `events/check-bridge.ts` `waitFor` has no `until`.
5. `run-control/parked-words.ts` and `attempt-in-flight/stopped-words.ts` say "held for a long time"; "waited for you for a long time" fits this end too.
6. `graph-navigation/inputs.ts` and `repeat/cycle-inputs.ts` both state the node-output key rule; one export would be better. `repeat/guard.ts` and `runtime/repeat/component.ts` keep their own sizes (not in the brief).
7. `runtime/automation-host/contracts/{target-reacquire,unbound-request}.ts` were edited additively (the scope): attempt ids name a node and a number, not a run, so the host could not find the run otherwise.
