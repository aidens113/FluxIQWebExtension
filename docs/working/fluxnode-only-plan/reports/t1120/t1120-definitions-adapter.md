# t1120 definitions-adapter report

## Outcome
Done. All 21 named tests pass; every cause was a test encoding removed behaviour. No product file changed.

## What changed and why (all test files under `domain/src`)
- `actions/tests/schemas.test.ts` (extract_list bounds): `maxItems`/`minItems` no longer declare a `maximum`; maxItems is an explicit answer limit with no infrastructure ceiling (user 2026-11-28; `ed147b910`, `actions/extraction/schema.ts`). Test now asserts type/minimum and no maximum. Dropped the unused `WEB_AUTOMATION_EXTRACT_MAX_ITEMS` import.
- `recording/proposals/tests/record-output.test.ts`: `maxRecords` is retired (`output-nodes/extract-list/complete-record-output.ts`, `ed147b910`, rule "preview limits never limit captured data"). Test renamed and asserts no `maxRecords` key for any `maxItems`.
- `io/tests/manifest-definitions.test.ts` (3 tests) and `output-nodes/tests/definitions.test.ts` (element-targeting, target refresh): `web.dom.extract_hierarchy` (`27c500aa6`) requires `selector`, so it is element-targeted; added to the hand-restated lists (and the target-refresh set).
- `output-nodes/tests/definitions.test.ts` (rest): hierarchy returns a `records` port (`resultPath: "records"`, no `recordsPath`) and has its own catalog tags/description, so the records-port, tags, description and "no other port has a resultPath" assertions cover it explicitly. The extract_list grammar no longer names 1000 (says "maxItems only for an explicit read limit"), so the test asserts that text and the absence of the ceiling. The single read's value port is `records.0.value` (hydrated private scalar row, `ed147b910`); test updated.
- `runtime/tests/adapter.test.ts`, `host-runtime.test.ts`, `host-runtime-repeat.test.ts`: page schema is `web-llm-page.v5` (published page, `4eab11a3a`, `page-view/schema-version.ts`); expectations changed v4 to v5.
- `runtime/tests/adapter-read-value|adapter-redaction|adapter-reference-now.test.ts`: every read now needs a complete private capture inside a trusted build scope (`ed147b910`, `io/gateway-output-dispatcher.ts`), so the fake client's inline `extracted` made the dispatch fail (`capture.trusted_scope_required`, result.payload undefined). Tests now answer as a client does: complete capture receipts plus a reader, run inside a build scope. Sensitive-read rows use an empty capture with a leaking inline value (still must be absent); the ordinary read asserts the value arrives as the capture's row (`records.0.value`).
- New test support `runtime/tests/captured-read.ts` (`completeCapture`, `captureReaderPrograms`, `inBuildScope`), built on the existing `captureFixture`.

## Commands run and observed results
- Before: the fragments gave 11 failures in runtime and 12 in definitions/schemas/record-output (23 not ok subtests in total).
- After: `DOMAIN_TEST_BUILD_LABEL=t1120-definitions-adapter node scripts/test-domain.mjs actions/tests/schemas io/tests/manifest-definitions output-nodes/tests/definitions recording/proposals/tests/record-output runtime/tests/adapter runtime/tests/host-runtime` -> `# pass 188`, `# fail 0`.
- `pnpm --filter @fluxiq-web-extension/domain check` -> fails with one error, not in my files: `src/runtime/llm-evidence/node-run/tests/pager-press.test.ts(104,12): TS2322 JsonObject not assignable to string` (another lane's file). An earlier run flagged three type errors in my files; fixed (`inBuildScope` accepts sync or async), and none remain.

## Not verified
- Domain `check` fully green (blocked by the pager-press error above, owned by another lane). Product files unchanged, so no dependent test folders were run.

## Open questions
- `domain.test`/`safety.test` (t1114): none of my edits touch product code, so nothing here fixes them.
- The sensitive-read tests rely on the client withholding the value from the capture; the domain has no separate guard on captured rows (only `extracted` stripping). Worth confirming the extension refuses sensitive reads at capture.
