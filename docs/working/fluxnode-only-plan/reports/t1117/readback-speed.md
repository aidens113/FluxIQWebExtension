# t1117 readback-speed (worker report)

## Outcome

Blocked. I found the cause and built a fix, but the fix belongs in a file I don't own, so I haven't applied it. The test is slow because the readback page reader runs two SQL statements for every stored chunk. Each one goes through the async `sqlite3` driver's thread pool and back, so its cost grows sharply when the CPU is busy. The cost is linear in chunk count, but it is an N+1 query pattern, not a cost of the data. The code is `readDatasetCaptureReadbackPage` in `packages/fluxiq/src/framework/persistence/automation/project/dataset-capture-readback/page.ts`. That directory is a sibling of my owned `dataset-captures/**`, so it is outside what the brief owns.

## Cause

- **Introduced by:** `0d899bc55` "Add authenticated complete capture byte readback". The page reader was written this way from the start, so this is not a regression.
- **Verdict:** product. The test is right, and its timeout and size stay as they are (fix the root cause, never cap the symptom).
- **Where the time goes:** I ran a probe on real SQLite, then deleted it.
  - Building the chunks takes 109 ms.
  - `appendAll` takes 578 ms. It inserts 128 parts per statement in one transaction.
  - `finish` takes 370 ms.
  - Paging takes 15,572 ms for 52 pages and 10,036 fragments.
  - Page times are flat across the run (deciles 56 to 712 ms, median 272 ms), so there is no re-scan from the start.
- **Statements while paging:** 20,556 in total, about 395 per page.
  - 10,104 `select sequence, record_index, ... length(bytes_base64) ...`: one framing read per chunk.
  - 10,036 `select substr(bytes_base64, ?, ?)`: one byte read per fragment.
  - The rest is small. Per page there are 2 head reads, plus the database reopen and migration check (see Open questions).
- **What the data needs:** about 0.6 MB in about 10k small rows. A page should cost a few statements, not one per row. Each round trip took about 0.75 ms on a busy machine, and far more at 100% CPU. That is why the case took 14.5 s alone at one point and 60 s or more in full runs.

## Fix (proposed, not applied)

The proposed file is `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/t1117-readback-speed-page.ts`. It replaces `dataset-capture-readback/page.ts` as a drop-in, with imports already set for that location. It keeps the same signature and the same checks in the same order:

- **Framing:** read in windows of 128 rows per statement (`sequence >= ? order by sequence limit 128`). This is SQL packaging only, like `append.ts`'s `INSERT_PARTS`. It never limits a page or a capture. Each row gets the same checks as before: framing, `follows`, `decodedLength`, and the cursor range check.
- **Bytes:** after the page is planned, one statement reads them all. Each row's `substr` is exactly its planned span: the first row from its offset, the last row up to its planned end, whole rows between. A chunk split over several fragments on one page is cut in JS. The total materialized is at most the encoded budget, so a huge chunk is still never read whole.
- **Guarantees kept:** the head and fingerprint check, cursor validation, the 64 KiB per-read cap, the 4-character alignment, and the base64 round-trip check. One check is added: each fragment's decoded length must match the plan. Everything runs in the same transaction as before.

**Proof.** A probe compared the current and proposed functions on real SQLite, then I deleted it. The probe is saved as `.../scratchpad/t1117-readback-speed-compare.test.ts`. It checks that both functions return identical pages and identical errors:

| Capture | Budget (bytes) | Pages | Current | Proposed |
| --- | --- | --- | --- | --- |
| 10k chunks | 64,036 | 50 | 39,863 ms, 20,154 statements | 903 ms, 196 statements |
| 10k chunks | 260,644 | 13 | 34,924 ms, 20,045 statements | 413 ms, 107 statements |
| 10k chunks | 3,000 | 1,062 | 80,216 ms | 17,263 ms |
| Mixed parts (zero-byte, Unicode 140 KB, 70 KB split) | 700 to 256K | various | equal output | equal output |

The probe also gave the same error codes from both functions:

- `invalid_cursor` for out-of-range, unaligned and past-end cursors;
- `framing_corrupt` for a corrupted part index, at three starting positions;
- `chunk_missing` for a deleted chunk, at three starting positions;
- `readback_budget_exceeded` for a budget too small to fit any fragment.

The machine was heavily loaded during this comparison, which is why the current function took 40 s where it took 15 s earlier.

## Commands run and observed results

All runs used the current, unchanged tree.

- **Before:** `pnpm exec vitest run src/framework/automation-service/service/datasets/capture-readback/tests/readback.test.ts --reporter=verbose` gave 6 passed in 36.89 s. Per case: zero-byte 671 ms, 10002-record 24,601 ms, oversized 1,873 ms, cursors 868 ms, owner 925 ms, failed/missing 664 ms.
- **Again, under heavier load:** the same command gave 1 failed and 5 passed. The 10002-record case failed with "Test timed out in 60000ms" at 62,626 ms. The other cases took 8,834, 2,385, 1,758 and 3,421 ms; the zero-byte case's time was cut off in the captured output.
- **Directory run:** `pnpm exec vitest run src/framework/automation-service/service/datasets src/framework/persistence/automation/project/dataset-captures src/framework/persistence/automation/project/dataset-capture-readback` gave Test Files 1 failed | 17 passed (18), Tests 1 failed | 97 passed (98). The only failure is the same 60 s timeout.
- **No "after" run:** I didn't change any product source, so there is nothing to measure after.
- **Probe files:** I created three under `capture-readback/tests/` and deleted all three. `git status` shows none of my files.

## Not verified

- I haven't run the proposed `page.ts` in place. It was tested side by side against the current function, not through `AutomationStudioDatasetCaptureReadback` or the `dataset-capture-readback/tests/page.test.ts` file.
- I haven't run the structure audit on it. It adds one file-local class, `FramingWindow`, and roughly doubles the file's length.

## Open questions or contradictions found

1. **Ownership:** to apply the fix, the brief needs to own `packages/fluxiq/src/framework/persistence/automation/project/dataset-capture-readback/page.ts`. Then add the `dataset-capture-readback` directory to the acceptance command.
2. **Per-page reopen (minor, linear, and not this test's main cost):** every `page()` reopens the project database, because the fixture pool uses `idleCloseMs` 0. Each reopen runs the pragma script and the migration check. That check issues a write, `update automation_schema_state set status = 'ready'`, on every read-only open: 52 writes for 52 pages. That code is in `schema-migrations.ts` and the pool, outside both owned paths. Someone should check whether a ready schema needs that write at all.
3. **Possible follow-up:** with very small budgets (3 KB), each page still reads a 128-row framing window but uses only about 10 rows. The window could be sized from the remaining budget, since every fragment costs more than 64 bytes (the digest alone is 64 characters). This only matters for small budgets.
