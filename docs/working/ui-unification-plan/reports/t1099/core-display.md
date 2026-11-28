# t1099 core-display report

## Outcome
Done.

## What changed and why
Core tree `fxwork/t1099/!FluxIQ`.
- `packages/fluxiq/src/ui/activity-status/activity-display.ts`: `ActivityStatusKind` (wire kinds | "acting" | "starting"), `ActivityDisplayStatus`, optional `ActivityDisplay.status`. Exported from `index.ts` with `activityStatusWords`.
- `status/words.ts` + `status/index.ts` (new, in a subfolder to keep the directory under 25 files): the one wording module (sentences per kind and thinking role, Core's `text` after ": ", unknown kind -> null).
- `pacer.ts`: `withStatus` sets the status on every event (thoughts included): event.status, else person (waiting_permission or waiting outcome, host words), else acting (detail, else headline); settled -> null. `sinceMs` is kept while kind+text continue. The status takes part in `visiblyDiffers` (kind, text, seconds; not sinceMs, so an A-B-A return is still no change) so it follows the 1.6 s pace; person is urgent. Quiet (thought) path also waits for the pace when the status differs.
- ui-components `work-header/`: `status-line.ts` (new, pure line text: "Step N of M · text…", time after 2 s, "of Ns", acting " · 4s"), `work-header-model.ts` (`status` field, fallback to the detail line), `work-header-view.ts` (line keeps class `chat-work-now`, role=status aria-live polite; words in `chat-work-now-words`, ticking time in `chat-work-now-timer` with aria-hidden so screen readers hear changes only when the words change; ticks with the existing 1 s timer). `chat.css`: timer styles; dead `.chat-live*`, `chat-breathe`, `chat-shimmer` removed. Stale "live line" comments fixed in chat-widget.ts, view/index.ts, ports/activity-state.ts, work-header-model.ts. Left alone (not owned): "live line" comments in `chat/stream/**`.
- Docs: `docs/architecture/automation-studio/client-gateway.md` gained a "Live status" bullet.
- Tests: `ui/activity-status/tests/pacer-status.test.ts` (19), `work-header/tests/status-line.test.ts`, one view test in `work-header-view.test.ts`.

## Commands run and observed results
- `vitest run packages/fluxiq/src/ui/activity-status` -> 23 files, 188 tests passed.
- `vitest run packages/ui-components/src/chat` -> 771 passed, 1 failed (styles test: new classes unstyled); fixed with CSS rules, rerun of `chat/view` queued (see below).
- `pnpm --filter @fluxiq/ui-components check` -> completed, no errors (build-cache line, ms 33431).
- After the fixes: `vitest run .../chat/view .../chat/work-header` -> 14 files, 92 tests passed (styles test green).
- `node scripts/structure-audit.mjs` (run directly; the heavy-slot queue stalled) -> my two failures (`as-never` in pacer-status test, activity-status 26 files) were fixed; the re-run printed no FAIL for activity-status or ui-components. Remaining FAILs are other workers' (client-gateway service.ts 41 methods, dispatch.ts and matcher-progress.test.ts statement packing, runtime progress/words.ts "tab", transport-progress test `as never`).
- Final `vitest run pacer-status.test.ts` after the move -> 19 passed. The full activity-status directory run after the move did not get a heavy slot (queue stalled); it passed 188/188 before the move.

## Not verified
- fluxiq package-wide `tsc` check (only vitest transform + ui-components check ran); pacer type errors would show in vitest only at runtime.
- No browser/visual check of the header.

## Open questions
- Core status-only events (no `detail`) still run through the pacer's wording, so `display.detail` may carry a phase sentence beside the status; the header ignores it when a status exists.
