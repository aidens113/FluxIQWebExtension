# W4 Report — Pipelined `dataset_capture` Chunk Upload (PANEL-008 #2a)

## Outcome
Done

## What Changed and Why

The 18–31s `dataset_capture` bottleneck had **two** lockstep serialization points in the extension upload pipeline:
1. `CaptureStream.record` awaited each `writer.append(chunk)` one at a time before encoding/sending the next 64 KB chunk.
2. `createContentDatasetCaptureWriter` (`apps/extension/src/content/dataset-capture/writer.ts`, added to owned paths by supervisor approval) serialized every `send()` call behind a single `turn` promise chain, which would have re-serialized any concurrent `append` calls from `CaptureStream`.

Changes made (all strictly inside `C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQWebExtension`, preserving 100% lossless capture, exact `sequence`/`partIndex` order, SHA-256 integrity, and wire compatibility):

1. `apps/extension/src/content/extraction/capture-stream/stream.ts`
   - Replaced lockstep `await this.writer.append(chunk)` with a bounded in-flight pipeline (`PIPELINE_CONCURRENCY = 8`, optional constructor override) tracked in `inFlight: Set<Promise<void>>`.
   - Dispatches chunks in strict ascending `sequence` / `partIndex` order while `inFlight.size < concurrency`, awaiting `Promise.race(this.inFlight)` only when the window is full.
   - Records the earliest-sequence failure (`noteFailure`), stops emitting further chunks immediately on failure or source-check violation, settles all remaining in-flight appends (`settleInFlight()`) before throwing, and drains completely on `flush()` (called by default at the end of `record(tokens, flush = true)` so untouched callers like `hierarchy/capture.ts` automatically pipeline multi-chunk records and drain before `totals()`/`finish()`).
   - Validates `nextSequence` as a safe integer in `[sequence + 1, dispatchedSequence]` so both sequential Core acks (`sequence + 1`) and pipelined in-memory test writers pass while bogus/out-of-range acks still fail with `source.invalid_acknowledgement`.

2. `apps/extension/src/content/extraction/records-capture/capture.ts`
   - Calls `await stream.record(captureJsonTokens(row), false)` per row so multi-row captures also pipeline across single-chunk rows, then calls `await stream.flush()` before `options.check("phase")` and `options.writer.finish(...)`.
   - In the `catch` path, awaits `stream.settleInFlight()` before invoking `options.writer.fail(...)`.

3. `apps/extension/src/content/dataset-capture/writer.ts`
   - Replaced the global `turn` lock on `append` with per-`captureId` bounded pipelining (`PIPELINE_CONCURRENCY = 8`, optional `concurrency` option) and synchronous FIFO waiter handoff (`QueuedAppend`) so concurrent `append`s never reorder even across `begin` -> `append` transitions.
   - `begin` remains a barrier that completes before any `append` sends.
   - `finish` marks the capture closing, drains all active/queued `append`s for that `captureId` before sending `finish`, and rejects without sending `finish` if any `append` failed.
   - `fail` aborts queued unsent `append`s immediately, drains already-in-flight `append`s, then sends `fail`.
   - First `append` refusal (`!ack.ok`), malformed ack, or transport error fails fast and suppresses all queued unsent appends.

4. `apps/extension/src/background/connection/dataset-capture/commands.ts`
   - Confirmed `pending` (`Map<requestId, Pending>`) supports multiple concurrent in-flight requests per `commandId`.
   - Added a per-command `sendTurn` chain around `this.ports.send(request)` only (not waiting for server acks) so async gateway sends preserve exact arrival/wire order while keeping all requests concurrently pending for acks.
   - Snapshotted map iterators (`[...this.commands]`, `[...this.pending]`) in `navigated`, `end`, and `disconnect` so rejecting multiple concurrent pending requests has no iteration/re-entrancy races and prevents unsent queued frames from reaching `ports.send`.

5. Unit Tests Added / Updated
   - `apps/extension/src/content/extraction/capture-stream/tests/stream.test.ts` (new): proves >16-chunk single-record pipelining hits peak 8 in-flight without exceeding 8, preserves exact `sequence`/`partIndex`/SHA-256 digest and lossless JSON; proves mid-stream refusal and invalid `nextSequence` stop further sends, drain in-flight chunks, surface earliest failure, and never call `finish`.
   - `apps/extension/src/content/extraction/records-capture/tests/capture.test.ts` (new): proves `captureWebRecords` awaits `begin` before any `append`, pipelines 8 concurrent appends across multi-row/multi-chunk captures, drains to 0 in-flight before `finish`, and on mid-stream error stops further sends, drains before `fail`, and never emits `finish`.
   - `apps/extension/src/content/dataset-capture/tests/writer.test.ts` (updated): proves `begin` barrier, bounded 8-in-flight FIFO pipelining across 12 appends, drain before `finish`, and fail-fast refusal suppressing queued appends and blocking `finish`.
   - `apps/extension/src/background/connection/dataset-capture/tests/commands.test.ts` (updated): proves 8 concurrent in-flight appends forward in strict order through async `ports.send`, track/acknowledge independently by `requestId`, and cleanly reject all pending requests without leaking queued sends on `end()`, `disconnect()`, and `navigated()`.

## Commands Run and Observed Results

1. Targeted extension unit tests (capture-stream, records-capture, read-capture, dataset-capture, hierarchy/tests):
   - Command: `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQWebExtension\apps\extension'; $env:EXTENSION_TEST_BUILD_LABEL = 't1196-w4'; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w4 -- node scripts/test-extension.mjs capture-stream records-capture read-capture dataset-capture hierarchy/tests`
   - Observed: Exit 0 — `tests 68, pass 68, fail 0, cancelled 0, skipped 0` (5.4s).

2. Dedicated runtime message test (consumer of `DatasetCaptureCommands`):
   - Command: `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQWebExtension\apps\extension'; $env:EXTENSION_TEST_BUILD_LABEL = 't1196-w4'; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w4-drm -- node scripts/test-extension.mjs dedicated-runtime-message`
   - Observed: Exit 0 — `tests 2, pass 2, fail 0`.

3. Extension TypeScript typecheck (`typecheck-changed.mjs` is not present in this repo, so ran full extension `tsc --noEmit`):
   - Command: `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQWebExtension'; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w4-typecheck -- pnpm --filter @fluxiq-web-extension/extension exec tsc -p tsconfig.json --noEmit`
   - Observed: Exit 0, zero diagnostics.

4. Structure audit:
   - Command: `Set-Location 'C:\Users\osrs_\FluxStuff\fxwork\t1196\!FluxIQWebExtension'; node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1196-w4-audit -- node scripts/structure-audit.mjs`
   - Observed: Exit 0 — `structure-audit: passed (194 warning(s), 482 baselined).` Zero warnings on any touched file.

## Not Verified
- Full browser E2E (`test:content` / Playwright) and live Core WebSocket round-trip timing (18–31s -> pipelined latency) were not run in this worker; verified via unit tests and `tsc --noEmit` + `structure-audit.mjs`.
- `typecheck-changed.mjs` does not exist in this repository; full `apps/extension` `tsc -p tsconfig.json --noEmit` was run instead.

## Open Questions or Contradictions Found
- None remaining. The brief initially pointed at `content/extraction/read-capture/` for the writer; the real production content writer (`apps/extension/src/content/dataset-capture/writer.ts`) was added to owned paths by supervisor approval and updated alongside `CaptureStream`, `records-capture`, and `DatasetCaptureCommands`.
