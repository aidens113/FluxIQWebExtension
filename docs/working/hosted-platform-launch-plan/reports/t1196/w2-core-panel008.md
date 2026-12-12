# t1196 / w2-core-panel008 — Core PANEL-008 Fixes

## Outcome

Done.

## What changed and why

### A. Active `client.dataset_capture` liveness refresh
- [`packages/fluxiq/src/client-gateway/service/command-ledger/dispatch.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/client-gateway/service/command-ledger/dispatch.ts): stored `waitMs` (`timeoutMs + COMMAND_ANSWER_MARGIN_MS` or default `commandTimeoutMs`) and `reconciling` on durable dispatch `Entry`, added `refreshAnswerWait(commandId, sessionId)` to cancel and re-arm `entry.timer` with `entry.waitMs` while the entry is in `"waiting"` phase (not reconciling, not aborted, not closed), and guarded `answerNeverCame` with `entry.reconciling` so a late refresh never arms a second reconcile timer. Abort, disconnect, gateway close, and settle cleanup still cancel the latest `entry.timer`.
- [`packages/fluxiq/src/client-gateway/service/commands.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/client-gateway/service/commands.ts): added `handleDatasetCapture(sessionId, clientId, payload)` and `refreshAnswerWait(commandId, sessionId)` so any accepted (`ack.ok === true`) `client.dataset_capture` request refreshes the owning command's idle answer wait for both durable and non-durable commands (using a private `LivePendingCommand` extension without modifying `service/types.ts`). Refused/unauthorized/foreign-session capture requests (`ack.ok === false`) do not refresh the timer.
- [`packages/fluxiq/src/client-gateway/service/inbound.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/client-gateway/service/inbound.ts): routed `client.dataset_capture` through `this.commands.handleDatasetCapture(sessionId, session.clientId, message.payload)`.
- [`packages/fluxiq/src/client-gateway/service/command-ledger/tests/dispatch-capture-liveness.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/client-gateway/service/command-ledger/tests/dispatch-capture-liveness.test.ts): added 7 unit tests proving active capture streaming (`begin`, `append`, `finish`) cancels and re-arms the idle answer timer on durable and non-durable commands, stalled uploads still time out and clean up grants, refused/foreign-session requests never extend liveness, and `abort`/`disconnect`/`close` cancel the refreshed timer cleanly.

### B. `"Reading the lists"` / `"Read list · lists"` wording bug
- [`packages/fluxiq/src/runtime/automation-activity/wording/action.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/runtime/automation-activity/wording/action.ts): treated `"list"`/`"lists"` (case-insensitive) as generic in `fieldsRead` (returning `undefined`) and in the `read` phrase's `also.named` (returning `"Reading the list"` instead of falling through to `Reading the list of “list”`).
- [`packages/fluxiq/src/ui/activity-action/action-of.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/ui/activity-action/action-of.ts): updated `FIELDS_READ` to `/^Reading the (?!lists?$)([a-z][a-z ]{0,60})$/u` so `"Reading the list"` and `"Reading the lists"` never extract `"lists"` as a card target, while specific targets like `"links"` and `"listings"` still work.
- Updated unit tests in [`packages/fluxiq/src/runtime/automation-activity/wording/tests/action.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/runtime/automation-activity/wording/tests/action.test.ts) and [`packages/fluxiq/src/ui/activity-action/tests/action-of.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/fluxiq/src/ui/activity-action/tests/action-of.test.ts).

### C. Duplicate chat cards (`tool` + orphan `step` auto-closing as green `Done`)
- Root cause: when a single-action tool such as `core.run_node` executed a node via the graph runner, the tool opened an entry in `unit.open` (`tool:core.run_node`), and then the executor emitted an inner `detail.kind === "step"` announcement (`event.step !== undefined`, `status: "started"`). `stepMessages` created a second `step` message/card and set `unit.step`. When the owning `tool` ended with a failure/timeout (e.g. `phase: "exploring"`, `detail.ref: "core.run_node"`), `stepFailedBy` returned `false`, auto-closing the orphan `step` card as green `Done` right before updating the tool card to red `Didn't work`.
- [`packages/ui-components/src/chat/stream/step/messages.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/ui-components/src/chat/stream/step/messages.ts):
  - Added `hasOpenActionTool(unit)` (matching open `tool:*` entries outside multi-step test tools `core.dry_run`, `core.dry_run.page`, `core.test_candidate`, `core.test_subflow`) so non-marker `detail.kind === "step"` events emitted while a single-action tool is open record `unit.labels` if present and do not spawn a duplicate `step` card, set `unit.step`, or clear `unit.decision`.
  - Updated `stepFailedBy` so if an enclosing multi-step test tool ends with a failed card while an inner `unit.step` is still open, that step closes as `"failed"` (with the failure reason if present) rather than green `"done"`.
  - Standalone playback step cards (with no owning open tool) are unaffected.
- [`packages/ui-components/src/chat/stream/step/tests/tool-step-duplication.test.ts`](file:///C:/Users/osrs_/FluxStuff/fxwork/t1196/!FluxIQ/packages/ui-components/src/chat/stream/step/tests/tool-step-duplication.test.ts): added 5 regression tests covering failed/timed-out `core.run_node`, succeeded `core.run_node`, failed direct explore/build tools, failing multi-step `core.test_candidate` with open inner step, and standalone playback step cards.

## Commands run and observed results

All commands ran inside `C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQ`:

1. `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w2 -- pnpm --filter fluxiq exec vitest run src/client-gateway/service/command-ledger/tests src/client-gateway/service/tests/scope-timers.test.ts src/client-gateway/service/tests/id-and-timer-sources.test.ts src/runtime/automation-activity/wording/tests src/ui/activity-action/tests`
   - Observed: exit 0 — `Test Files 41 passed (41)`, `Tests 506 passed (506)`.
2. `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w2 -- pnpm --filter @fluxiq/ui-components exec vitest run src/chat/stream/step/tests`
   - Observed: exit 0 — `Test Files 16 passed (16)`, `Tests 117 passed (117)`.
3. `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w2 -- node scripts/typecheck-changed.mjs`
   - Observed: exit 0 — `typecheck-changed: 15 file(s) in 3 project(s), 0 error(s), 18.7 s`.
4. `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w2 -- node scripts/structure-audit.mjs`
   - Observed: exit 1 with 0 violations in any owned file. The sole violation reported was `FAIL [failure-as-empty] packages/fluxiq/src/framework/automation-service/service/fluxnode/recordings/control.ts` (line 140), which is outside owned paths (in `Must NOT touch`).

## Not verified

- Real-SQLite dataset-capture integration tests (`packages/fluxiq/src/client-gateway/service/dataset-capture/tests/`) and full monorepo build/check (`pnpm check`) were not run.
- Live browser / panel end-to-end verification of PANEL-008 was not run (belongs to integration/live validation after extension half lands).

## Open questions or contradictions found

- None in owned paths. Note for supervisor: `packages/fluxiq/src/framework/automation-service/service/fluxnode/recordings/control.ts:140` (another worker's file in this shared worktree) currently fails `structure-audit`'s `failure-as-empty` rule.
- Note that `apps/web/.../conversation/activity/steps/messages.ts` (in `Must NOT touch`) has a parallel copy noted in the header comment of `packages/ui-components/src/chat/stream/step/messages.ts`; if the panel renders via that copy instead of `@fluxiq/ui-components`, the lead may want to mirror or confirm panel consumption.
