# t1115 contracts records boundary

## Outcome
Partial: all required checks pass except one test that times out under load (see below).

## What changed and why
- records.ts no longer reaches the digest: `createAutomationStudioDatasetCaptureDigest` moved to `packages/contracts/src/dataset-capture-digest/` (index.ts, digest.ts, tests/digest.test.ts) with entry `src/dataset-capture-digest.ts` and a `./dataset-capture-digest` exports entry. contracts 0.31.0 -> 0.32.0 (fluxiq pins `workspace:*`).
- Second leak found: `dataset-captures/readback/receipts-equal.ts` imported `jsonEqual` through `fluxnode/json/index.ts`, whose `value.ts` imports zod. Fixed by moving the dependency-free `jsonEqual`, `findNonJsonPart` and `isPlainObject` into new `fluxnode/json-portable/` (barrel included); `fluxnode/json` barrel re-exports `findNonJsonPart` and `jsonEqual` so the public API is unchanged; `value.ts` and `receipts-equal.ts` import from the new barrel.
- Importers updated: read-records.ts, checkpoint.ts, readback.test.ts. No other importer, no vitest alias lists contracts subpaths.
- docs/architecture/automation-studio/dataset-captures.md names the new path.

## Commands run and observed results
- contracts `vitest run` -> 141 files, 1254 tests passed (runtime.test.ts boundary test now passes).
- `pnpm --filter @fluxiq/contracts build` -> ok; `FLUXIQ_BUILD_FORCE=1 ... contracts check` -> exit 0.
- `FLUXIQ_BUILD_FORCE=1 pnpm --filter fluxiq check` -> exit 0.
- `node scripts/structure-audit.mjs` -> passed (590 warnings, 1747 baselined); first attempt failed two barrel-import rules, fixed by the directories above.
- fluxiq targeted vitest after the refactor: 23 of 24 files pass; `capture-readback/tests/readback.test.ts` "reaches all10002 source records" hits its own 60000ms timeout (also alone, 113s file duration). The same group passed 24/24 (167 tests) before the json-portable refactor when the machine was idle; CPU is now 100% from other lanes (57 node processes). The test hashes 10002 records through the unchanged digest; I believe it is load, but did not prove it.

## Not verified
Whole fluxiq/contracts suites beyond the named ones; the `fluxiq` browser bundle of the new subpath.

## Open questions
`isPlainObject` is exported from `fluxnode/json-portable` barrel but deliberately not from the public `fluxnode/json` barrel.
