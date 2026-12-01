# B3 events (t1114 phase B)

## Outcome
Done. A FluxNode run now tells `activity` and `offline` events besides `step`, from the same hub subscription, in hub order.

## What changed and why
Core `packages/fluxiq/src/framework/automation-service/service/fluxnode/events/`:
- `step-events.ts` (entry `fluxNodeStepEvents(run)` and signature unchanged, so run-fluxnode.ts is untouched). Filters to the run's own project and flow, then:
  - a detail row of kind `offline` with phase and scope becomes an `offline` event only;
  - any other detail row with a title becomes an `activity` event, and step or tool rows with a status also still become `step` events (activity first, then step);
  - a row with no detail becomes a `status` activity (its label), told only when the label changes.
- `activity-event.ts`: kind mapping (step+recovery -> `recovery`, note+project card -> `project`, offline row without phase/scope -> `note`); title, status, ref, detail (row text), flowId.
- `offline-event.ts`: phase, scope, outcome (ended only, verdict cut), note.
- `sanitise.ts`: control-character stripping, bounds (200 / 4000), id shaping.
- Ordering: the hub calls subscribers synchronously, and `run.tell` numbers events as told, so seq rises by one in emission order.
- Tests: `events/tests/step-events.test.ts` (each kind maps and parses against the contract schema; recovery/project/status; step still told; offline started/ended/note between live steps with seq 1..7; plain-note fallback; nothing from another project or flow; unsubscribe).
- SDK: no source change needed. `readEventStream` and `followRun` parse through the contracts' schema, which already has the new types. Added `packages/sdk/src/client/tests/follow-run-activity.test.ts` proving follow yields activity and offline events in order.

## Commands run and observed results
- `npx vitest run src/framework/automation-service/service/fluxnode/events` (packages/fluxiq) -> 2 files, 15 tests passed.
- `cd packages/sdk && npx vitest run` -> 24 files passed, 123 passed, 2 skipped.
- `pnpm check` (packages/fluxiq) filtered to my paths -> no errors in the events directory. One error elsewhere: `answer-first/attempt/run-attempt.ts(165,142) TS2345 "flow_bootstrap.offline_engine_failed" not assignable` (another lane's file).
- `node scripts/structure-audit.mjs` -> my files clean after fixing as-never casts and a packed statement. Remaining FAILs are others': `answer-first/attempt/` 26 files (>25), and imports in `runtime/conversations/fluxnodes/{bound,caller,port}.ts` reaching into `fluxnode/fluxnode-service.ts` instead of the barrel.

## Not verified
- End to end with a real run and the real engine emitting offline rows (B10b does not exist in this tree yet). The offline mapping is tested against hand-published hub rows.
- The hub's `bounded.ts` does not specially bound `detail.offline` (it passes through); my mapper clamps it. Not touched (not my path).

## Open questions or contradictions found
- Status-only rows are told as `status` activities (deduplicated by label); say so if you want them left out.
- `tool`-kind rows without a status become an activity only (no step), as before.
