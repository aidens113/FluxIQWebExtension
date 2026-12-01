# t1120 extension lane (ext-extract-list + ext-replay)

## Outcome
Done. All named tests pass; no product file changed (every cause was a stale test).

## Causes and fixes (all test-side)
- extract-list-{kept-answer,list-continues,paging-account,refused-page}.test.ts, execute.test.ts ("a target the page had not drawn yet..."): introduced by `ed147b910`/`62042abc4` (t1106), which made `extractListAction` and `extractAction` require `deps.readCapture`, a source watch, `sourceRecords` and a complete original receipt ("source.capture_required"). The tests' hand-built deps had none. Fix: new shared test helper `content/actions/tests/captured-read.ts` (`capturedRead`, built on the existing `actionReadCapture`), spread into the deps; execute.test.ts gets `readCapture: actionReadCapture().port`. Matches the 2026-11-28 "capture the full target collection" rule; no assertion weakened.
- extract-list-rejected-samples.test.ts (7): `ed147b910` deleted the verb's `sampledRows`: the summary no longer carries `rejectedSamples`, `rejectedSamplesAlone`, `rejectedObservations`, `rejectedMarks`, and the verb no longer passes `sampleRejected` to the read (header of `extract/list.ts`: full values never become inline evidence). The 7 tests asserted that removed behaviour. Replaced with one parametrised test (3 cases: no options, `rejectedSamples: true`, `"alone"`) asserting the new behaviour: condition counts (rejected, alone) ride on the summary and the wire copy, no rejected row/observation/mark or page value does, and the read is never asked to sample. Nothing else was left to assert from the old tests.
- store-chooser-replay.test.ts (7): the page view now prints each line's element kind (`t4 strong "Millbrook ..."`), and the test's line parser accepted only `button` or no kind, so it never found Millbrook's card name. Parser now accepts any kind word. No product change; step 7 and 8 resolution (identity, scoring) passes unchanged, so no matching regression.
- activity-replay.test.ts (1): the user's 2026-11-28 "NO EM DASHES" rule; product already emits `: done`, test still expected ` — done`. Expectations updated (8 strings).

## Commands run
- `EXTENSION_TEST_BUILD_LABEL=t1120-extension node apps/extension/scripts/test-extension.mjs content/actions/tests/extract-list content/actions/tests/execute content/action-runtime/tests/store-chooser-replay background/activity/tests` -> `# pass 94 # fail 0`. Before: 40 of 53 failed in the content/actions fragments; 1 + 15 of 19 failed in replay fragments.
- `pnpm --filter @fluxiq-web-extension/extension check` -> exit 0 (domain:build and extension:check built, ~10 min).

## Files changed
Tests: `apps/extension/src/content/actions/tests/{execute,extract-list-kept-answer,extract-list-list-continues,extract-list-paging-account,extract-list-refused-page,extract-list-rejected-samples}.test.ts`, new `captured-read.ts` there; `apps/extension/src/content/action-runtime/tests/store-chooser-replay.test.ts`; `apps/extension/src/background/activity/tests/activity-replay.test.ts`. Product files: none. Tests removed: the 7 rejected-samples tests' removed-behaviour assertions (replaced as above).

## Not verified
No live browser run.

## Open question (not mine to fix)
The domain still reads `summary.rejectedSamples/rejectedMarks/rejectedObservations` (`domain/src/runtime/llm-evidence/node-run/rejected-rows.ts`, `replay-answer.ts`, `domain/src/actions/extraction/rejected-samples.ts`), and `content/extraction/list-reader.ts` still collects them with `sampleRejected`, but the verb no longer sends them. Either the domain consumers are dead code or the model/judge lose the "why rows were rejected" view; worth a lead decision (whether it should come from the private capture instead).
