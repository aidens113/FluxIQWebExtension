# t1099 core-plumbing report

## Outcome

Done. The structure audit passes, my new tests pass, and so do the tests beside every file I changed. The fluxiq typecheck still fails, but only in other workers' files; none of the errors is in mine.

A paired client's `client.action_progress` now reaches the unit of work (build or run) that sent the
command. It arrives as a status-only activity event in Core's words: no `detail`, the unit's last
phase, the agent the work was running for, and the client's `seconds`. Anything Core cannot place
(malformed, unknown command, a command already answered, another session) is dropped and nothing
goes back to the client. The STABLE contract files are unchanged and I found nothing wrong in them.

## What changed and why

Gateway (Core `packages/fluxiq/src/client-gateway/`):
- New `service/action-progress/` (`reading.ts`, `relay.ts`, barrel, `tests/reading.test.ts`).
  `readClientGatewayActionProgress` rebuilds the closed shape:
  - It drops the message when `commandId` is not a non-empty string or when `kind` is not in the
    contract's set.
  - An unknown `reason`, or `seconds` that is not finite or falls outside 0..600 once rounded,
    drops **only that field**. This is my reading of "else dropped", chosen so a newer client's
    wait is still told in its kind's words. Say so if the whole message should be dropped instead.
  - Other fields are never copied.
- `service/commands.ts`: `relayProgress(senderSessionId, payload)` publishes only when the command
  is still awaited from that same session. For an ordinary command that means it is still in the
  pending map; for a durable one, `durable.awaitsAnswerFrom` (new in `command-ledger/dispatch.ts`)
  checks the session and the `waiting` phase. It returns `progress_relayed` or `progress_dropped`,
  decided only by the gateway's own state, so a replay records the same disposition.
- `service/inbound.ts`: routes `client.action_progress` after the ready check, the same way as
  `client.action_result`.
- `service.ts`: new public port `actionProgress: ClientGatewayActionProgressPort` (`subscribe`).
  - It follows the facade's existing port pattern (`changes`, `projectFocus`).
  - It is a field and not an `onActionProgress` method because a 41st method failed the
    `class-methods` audit rule.
  - It is not a gateway event because `ClientGatewayEvent` is a contract type.
- `service/trace-tap/tap.ts`: added `client.action_progress` to `ROUTED_BY_COMMAND`, so it is
  recorded in the trace its command was sent from.

Runtime:
- `runtime/activity/status/bind-status.ts` (new): `bindAutomationStudioActivityStatus()` captures
  the whole async context with `AsyncResource.bind`, which keeps the activity frame and the agent
  frame. It returns `{ startedLabel, emit }`, or `undefined` outside a unit.
- `runtime/activity/contracts.ts` and `emit.ts`: the frame gains `lastStartedLabel`. It is set from
  every event whose `detail.status === "started"` (the step row or act row); status-only events
  never change it. This label is "the step's own label" that `acting` repeats.
- `runtime/activity/bounded.ts` and `limits.ts`: `boundedStatus` is applied in
  `boundedAutomationStudioActivity`:
  - an unknown kind leaves the field off;
  - `role` is kept only on `thinking` and only when it is in the set;
  - `text` is trimmed, left out when empty, and cut at a word to 120 characters (`statusText`);
  - `seconds` is rounded and kept only within 0..600 (`statusSeconds`);
  - unknown fields are never copied.
- New `runtime/automation-activity/progress/` (`words.ts`, `command-progress.ts`, barrel, tests).
  - `automationStudioActivityProgressWords` gives the label and `status` per kind and reason, for
    example new_tab gives "Waiting for the new tab to load" with text "a new tab opened". The texts
    are written to read well after core-display's leads in `ui/activity-status/status-words.ts`
    ("Trying again: the page changed before the press", "Slowing down: spacing page loads on this
    site"). Humanness has no text.
  - Reasons are worded by an exhaustive `switch` over string literals, not a table keyed by reason,
    because a `new_tab:` property key failed the `web-vocabulary` rule. Adding a reason to the
    contract still fails to compile until it is worded.
  - `AutomationStudioActivityCommandProgress` tracks commands as they are sent and forgets them
    when they settle.
  - `acting` emits a status-less event only after a wait was said for that command. Its label is
    the started row, or "Working on the page" when there is none.
  - An exact repeat of the last thing said for a command adds no event, which keeps the hub's
    60-event `recent` window from filling with identical lines.
- `runtime/client-gateway-transport.ts`: subscribes to `gateway.actionProgress`. Both the ordinary
  and the durable dispatch paths await the result through `awaitTracked`, which tracks the command
  id synchronously after `executeAction` and forgets it in `finally` (on result, timeout, cancel or
  refusal). `runtime/service.ts` needed no change.

Other changes:
- `runtime/tests/client-gateway-transport.test.ts`: the one hand-made fake gateway gained
  `actionProgress: { subscribe }`, because the transport constructor now subscribes.
- Doc: `docs/architecture/automation-studio/client-gateway.md` has a new bullet on
  `client.action_progress` in the message list (after `server.execute_action`). core-display edits
  the separate "Live status" bullet in the same file.
- `packages/client-gateway-websocket`: no change. Its generic `send(type, payload)` already sends
  any client message type.

Tests added (all in `tests/` beside their subject):
- `action-progress/tests/reading.test.ts`
- `progress/tests/words.test.ts`
- `progress/tests/command-progress.test.ts`, which covers: the right unit while two run at once,
  unknown and settled commands dropped, acting clearing after a wait, the generic acting words,
  repeats, nothing outside a unit, and the agent carried on the event
- `runtime/activity/tests/bounded-status.test.ts`
- `runtime/tests/client-gateway-transport-progress.test.ts`, which goes end to end through the real
  gateway and transport and covers: an event on the build, the result ending it, malformed,
  unknown and other-session progress dropped with no outbound message, and a command sent outside
  any unit
- `trace-matcher/tests/matcher-progress.test.ts`, which covers:
  - recorded with the command's trace, disposition `progress_relayed`;
  - the matcher replays to the same results with no gaps, and progress is fed in order with the
    trial's command ids;
  - the reevaluation port still reads the segment's single `client.action_result`.
- `trace-replay/tests/replay-progress.test.ts`, which covers: ordinary, late and durable progress
  replaying through a fresh gateway with verdict `matched` and no divergences.

## Commands run and observed results

All runs went through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1099-core-plumbing* -- ...`
from `!FluxIQ/packages/fluxiq` (the audit from the tree root).

1. `pnpm exec vitest run` on the 7 new test files: 7 files, 30 tests passed.
2. Tests beside every changed file: `vitest run` on `src/client-gateway/service/tests`,
   `service/command-ledger/tests`, `service/trace-tap/tests`, `src/client-gateway/tests`,
   `trace-matcher/tests`, `trace-replay/tests`, `trace-state/tests`, `src/runtime/tests`,
   `runtime/activity/tests`, `runtime/automation-activity/tests`, the new directories,
   `command-execution/tests/required-transport.test.ts` and `recording/gateway-trace/wiring/tests`.
   - Result: 98 files passed and 1 failed (740 tests, 1 failed).
   - The failure was `client-gateway-transport.test.ts` "never selects a ready session whose socket
     has gone", with `this.gateway.onActionProgress is not a function`, caused by its hand-made
     fake gateway. I fixed it (see above).
   - I did not rerun this whole set; command 4 reruns the subset that covers every file I touched
     afterwards.
3. `pnpm structure:check` (first run): 7 violations.
   - Mine, all fixed:
     - `as-never` in my transport test: malformed payloads are now sent as raw text through
       `receiveRaw`;
     - `class-methods` on `ClientGatewayService` (41): `onActionProgress` became the
       `actionProgress` port;
     - `statement-packing` in `dispatch.ts` line 93 and in `matcher-progress.test.ts` line 78:
       split onto separate lines;
     - `web-vocabulary` "tab" in `words.ts`: replaced by the switch.
   - Not mine: `as-never` in `ui/activity-status/tests/pacer-status.test.ts` and
     `directory-files` in `ui/activity-status/` (26 files). Both belong to core-display.
4. After the fixes: `vitest run` on the action-progress and progress directories,
   `src/runtime/activity/tests`, `src/runtime/tests`, `matcher-progress.test.ts`,
   `replay-progress.test.ts`, `src/client-gateway/service/tests`, `service/command-ledger/tests`
   and `runtime/automation-activity/tests/bounded.test.ts`: 39 files, 298 tests passed.
5. `pnpm check` (fluxiq typecheck, first run): the only errors were 6 × TS18047 in
   `src/runtime/adaptation/recovery/annotation/annotate.ts` (lines 408-623, `input.context`
   possibly null). That file belongs to core-emitters. There were no errors in my files.
6. Round 2 of `pnpm structure:check`: "structure-audit: passed (586 warning(s), 895 baselined)".
7. Round 2 of `pnpm check`: exit 2, with errors in other workers' files only:
   - the same 6 × TS18047 in `annotate.ts` (core-emitters);
   - TS2379 at `src/ui/activity-status/tests/pacer-status.test.ts(59,24)`, under
     `exactOptionalPropertyTypes` (core-display).

   No error in any file I own or touched.

## Not verified

- No live browser run. The extension side of `client.action_progress` belongs to ext-progress.
- How the pacer displays these statuses belongs to core-display.
- `pnpm test` and other full suites were not run (the daily limit).
- The state engine (`trace-state/engine.ts`) has no test with a progress in it, although
  `trace-state/tests` passed in command 2. Its `answeredCommand` filters by `client.action_result`
  and `client.reconcile_result` only, so it should ignore progress, but that is inferred from
  reading the code.

## Open questions or contradictions found

- The field-drop versus message-drop reading for an unknown `reason` or out-of-range `seconds`
  (see above).
- Nothing emits on settle. When a command's result arrives while a wait is shown, the wait is
  ended by the unit's next event, which is the plan's rule. If no event follows promptly, the
  client keeps showing the wait. Emitting `status: null` on settle would fix that but would add an
  event to every command that waited.
- The audit says 9 baseline entries can be lowered. I did not run `pnpm structure:baseline`,
  because `.structure-baseline.json` is shared.
