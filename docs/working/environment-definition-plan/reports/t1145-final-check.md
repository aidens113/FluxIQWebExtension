# t1145 final check

## Outcome
Done. Fixed the Core structure-audit violation on `record.ts` (809 -> 736 lines), rebuilt `fluxiq`, passed `typecheck-changed`, `act-record` vitest, both Core and WebExt structure audits (0 violations), `wrong-definition-refused` (78/78 passed, 0 failed), and the utf8/utf16le passphrase byte search (0 hits across 4,857 files). Completed `--all --model simulated` (`306 passed, 4 failed, 28 pending`; all 4 failures are in `situation stop / hub / warm-tank`, outside `act-record` and t1145 scope).

## What changed and why
In `C:/Users/osrs_/FluxStuff/fxwork/t1145/!FluxIQ`:
- Added `packages/fluxiq/src/runtime/answer-first/act-record/lookup.ts` (109 lines): extracted the cohesive call-identity, foreseen-reading (including t1145's twin-row node lookup via `targets.rowsOf` / `targets.rowsOfCall`), pressed-row selection, and act-matching logic into collaborator class `AutomationStudioAttemptActLookup` (one exported value plus types `AutomationStudioAttemptActIdentity` and `AutomationStudioAttemptActForeseenRead`).
- Updated `packages/fluxiq/src/runtime/answer-first/act-record/index.ts`: exported `./lookup.ts` from the directory barrel.
- Updated `packages/fluxiq/src/runtime/answer-first/act-record/record.ts` (809 -> 736 lines; 40 -> 35 methods): delegated `identityOf`, `foreseenOf`, `foreseenForm`, `pressedRows`, `actedRows`, `matches`, and `matchesForeseen` to `this.lookup`.
- Added `packages/fluxiq/src/runtime/answer-first/act-record/tests/lookup.test.ts` (4 tests): direct unit tests covering `identityOf` twin-row separation by target node, `foreseenOf`/`pressedRows` preferring target node over ambiguous words, fallback to foreseen words and current place, and `matches`/`matchesForeseen` without cross-matching twin rows.

No changes were made to `.structure-baseline.json`, package versions, `held-security/`, or any WebExt source files.

## Commands run and observed results
1. Typecheck changed (direct):
   - `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1145/!FluxIQ`
   - Result: exit 0 — `typecheck-changed: 61 file(s) in 3 project(s), 0 error(s), 22.6 s`.
2. Structure audit in Core (direct, after split):
   - `node scripts/structure-audit.mjs` in `fxwork/t1145/!FluxIQ`
   - Result: exit 0 — `structure-audit: passed (475 warning(s), 1279 baselined).` (0 violations).
3. Structure audit in WebExt (direct):
   - `node scripts/structure-audit.mjs` in `fxwork/t1145/!FluxIQWebExtension`
   - Result: exit 0 — `structure-audit: passed (243 warning(s), 524 baselined).` (0 violations).
4. `act-record` vitest (gated via `heavy-slot.mjs run t1145-act-record-test --need-gb 4`):
   - `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/answer-first/act-record` in `packages/fluxiq`
   - Result: exit 0 — `parallel`: 29 test files passed, 386 tests passed (including `tests/lookup.test.ts` 4 tests and `tests/twin-rows-by-node.test.ts` 4 tests); `real-sql`: 0 test files matched filter; `[vitest-groups] all groups passed: parallel, real-sql`.
5. Core build (gated via `heavy-slot.mjs run t1145-build --need-gb 4`):
   - `node scripts/build-cache/cli.mjs contracts:build sdk:build client-gateway-websocket:build fluxiq:build`
   - Result: exit 0 — `contracts:build`, `sdk:build`, and `client-gateway-websocket:build` reused from stamp; `fluxiq:build` rebuilt in 411.2 s and stored in shared store (`21627 file(s)`).
6. Harness `wrong-definition-refused` (gated via `heavy-slot.mjs run t1145-wrongdef --need-gb 4`):
   - `node scripts/any-environment/run.mjs --situation wrong-definition-refused --model simulated --out scripts/any-environment/runs/t1145-wrongdef`
   - Result: exit 0 — `78 row(s): 78 passed, 0 failed, 0 pending.`
7. Harness `--all` (gated via `heavy-slot.mjs run t1145-all --need-gb 4`):
   - `node scripts/any-environment/run.mjs --all --model simulated --out scripts/any-environment/runs/t1145-all`
   - Result: exit 1 — `338 row(s): 306 passed, 4 failed, 28 pending.`
   - All 4 failures are in `situation stop / hub / warm-tank`:
     - `1 exploring it ended stopped`: `FAIL` (`The run ended "refused": aborted | The run was told to stop, but its end could not be read in time..`)
     - `1 exploring the cost is reported`: `FAIL` (`The run reports its cost as undefined, and 2 model call(s) were answered.`)
     - `3 replaying it ended stopped`: `FAIL` (`The run ended "refused": aborted | The run was told to stop, but its end could not be read in time..`)
     - `3 replaying the cost is reported`: `FAIL` (`The run reports its cost as undefined, and 0 model call(s) were answered.`)
   - All t1145-specific rows in `--all` passed (or remained on their expected external pending defects): `wrong-definition-refused` (78/78 pass), `recording` (10/10 pass), `secret-input-on-resume` (7/7 pass), `orders / sign-off` (4/4 pass), `records / pause-twins` (runs 1 and 4 passed; runs 2 and 3 `PENDING on defect WE-4`).
8. Passphrase byte search (utf8 & utf16le, dynamically reading the 2 orders-world passphrases in memory without printing them):
   - `scripts/any-environment/runs/t1145-wrongdef`: 28 files scanned, 4 needles (utf8 + utf16le), **0 hits**.
   - `scripts/any-environment/runs/t1145-all`: 4,829 files scanned, 4 needles (utf8 + utf16le), **0 hits**.

## Not verified
- Did not re-run the full `packages/fluxiq` vitest suite outside `src/runtime/answer-first/act-record` (only `act-record` was modified and requested).
- Did not investigate or re-run `situation stop / hub / warm-tank` in isolation (outside owned paths; failure occurred during the 56-minute `--all` run with stop-readout timeout `The run was told to stop, but its end could not be read in time.`).

## Open questions or contradictions found
- `situation stop / hub / warm-tank` failed 4 assertions in `--all` because both stopped runs (`1 exploring` and `3 replaying`) returned `refused: aborted | The run was told to stop, but its end could not be read in time.` (leaving cost `undefined`). Lead should confirm whether this is pre-existing on `dev` / timing under concurrent machine load before merging.
