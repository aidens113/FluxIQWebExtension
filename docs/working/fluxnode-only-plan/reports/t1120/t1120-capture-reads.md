# t1120 capture-reads report

## Outcome
Done. All 93 tests in my fragments pass (`# fail 0`). No product (non-test) file was changed; every cause was a test or test-support file out of step with t1103/t1106 behaviour.

## What changed and why
Root causes, found by running each test and reading the product:
1. **`capture.source_incomplete` (t1106, `ed147b910`)**: every read must be a complete capture read back under a build scope. The fake hosts served bare `extracted` rows. Fix: use the existing `createCapturedRuntimeFixture` (replay tests already do). Extended `node-run/tests/capture-fixture.ts` (support file, one place): `createCapturedRuntimeFixture(gateway, ...rest)` now passes the runtime's other args through, and a new exported `capturedGateway(gateway)` is its gateway half. `frozen-execution/tests/harness.ts` gained opt-in `frozenHarness({ captured: true })`. `definition-capability/tests/binding.test.ts` serves a `captureFixture` through the real FluxIQ (mocked `runDatasets.datasetCaptureReader`) and reads inside `runWithAutomationStudioEvidenceBuildScope`.
2. **Rows are private, the model sees counts only (t1106; `docs/architecture/dataset-captures.md` "Model presentation": `sampledCount: 0`, rejected-row and kept-value hints removed)**. Tests that read `evidence.read.extracted`, `rejectedRows` or the row text now assert what the model is shown (`read.preview.totalCount`, `read.columns`, `read.readCounts.conditions`) plus that no row text is there. In `pager-press` the "reads on /page/2" check uses a `readAt` list the stub records instead of row text.
3. **Detection and look tools retired (t1103, `4eab11a3a`)**: `web.detect_structure` and a plain look answer `web.look.retired` outside Core's opening. `pager-press` and `rejected-rows` now read without a prior detect (the read detects its own list; `pager-press` names a shown card line and takes the list handle from the read's `draft.ranWith`). `held-literals` "host restarted" test uses Core's `continuing` opening in place of a plain look (also for its forgetful control, so its refusal is about the missing store, not a missing view).
4. **Next page `list` is now a list handle** from the read, passed as `{ list: { handle } }`.
5. **Dedupe on an intermediate list is host read selection and allowed** (only answer `process` is refused; `run.test.ts` and `output-nodes/extract-list/tests/one-page-read.test.ts` already encode this). `flow-refused.test.ts` and `reach-page.test.ts` refusal tests now use `recordOutput.process` as the refused case; flow-refused also asserts that dedupe is not refused.

Per failing test (all before: `capture.source_incomplete` unless noted; after: pass):
- own-detection x7: cause 1; two also cause 2 ("keeps every column", "view-token allowances"): row assertions replaced by `preview.totalCount` / `columns`. Fix: test.
- record-schema x1: causes 1 and 2 (live rows asserted, replay `outputs.records` still asserted equal to the rows). Fix: test.
- flow-refused x1 (before: `undefined` instead of codes): cause 5. Fix: test.
- reach-page x2 (one was refusal-by-dedupe, cause 5; one cause 1). Fix: test.
- pager-press x5: causes 1, 3, 4, 2. Fix: test.
- rejected-rows x2: causes 1, 3, 2. Fix: test (see open question).
- held-literals memory x2: causes 1 (one), 3 (the restart test). Fix: test.
- frozen-execution binding x1: cause 1 plus 2; `outputs` is no longer `undefined`, it holds the capture refs and receipts (keys asserted, no row). Fix: test + harness.
- held-handle press-and-read x1, definition-capability binding x1: cause 1. Fix: test.

## Product files changed
None.
Test support changed: `domain/src/runtime/llm-evidence/node-run/tests/capture-fixture.ts`, `domain/src/runtime/llm-evidence/node-run/frozen-execution/tests/harness.ts`.
Test files: own-detection, record-schema, flow-refused, reach-page, pager-press, rejected-rows, held-literals memory, frozen-execution binding, held-handle press-and-read, definition-capability binding.

## Tests removed
None. Two tests changed meaning (rejected-rows 1 and 2): they now assert the model is shown counts and not the rejected rows (see below).

## Commands run and observed results
- Fragments (`DOMAIN_TEST_BUILD_LABEL=t1120-capture-reads node scripts/test-domain.mjs node-run/list-read/tests node-run/reach-page/tests node-run/tests/pager-press node-run/tests/rejected-rows node-run/held-literals/tests node-run/frozen-execution/tests node-run/tests/held-handle definition-capability/tests`): before `# tests 93 # pass 70 # fail 23`; after `# tests 93 # pass 93 # fail 0`.
- Importers of the changed support files (`node-run/tests/replay node-run/tests/captured-read node-run/tests/press-raw-read io/tests/capture-dispatch io/tests/gateway-output-dispatcher-definition`): `# tests 104 # pass 104 # fail 0`.
- `pnpm --filter @fluxiq-web-extension/domain check`: first run failed on `target-packets.ts(390,20) Cannot find name 'webLlmResultCarriesPageView'`, a file another lane was editing (not mine); re-run printed no `error TS` and no failure line, but ended "not stamped, because inputs changed while it ran" (other lanes editing), so it is not a clean stamped pass.

## Not verified
- A clean, stamped `domain check` (concurrent edits by other lanes changed inputs mid-run).
- The other `frozen-execution/tests` files (capture, core-loop, fresh-receipts) were not re-run; they use the harness with default options, which is unchanged.

## Open questions or contradictions found
- **The rejected-row samples feature is dead for exploring reads.** `webNodeReadWithRejectedRows` returns before building `rejectedRows` for any captured read, and every read is now captured, so the exploring model never sees which rows a condition rejected (its command still asks for them). The module's own comment and the guidance text (`WEB_NODE_REJECTED_ROWS_NOTE`) still describe showing them. `dataset-captures.md` says this removal is intended, so I changed the two runtime tests to match, but the lead should decide whether the dead code and wording should go or whether rejected samples need a private-capture route.
- The model-facing detect tool (`WEB_LLM_DETECT_STRUCTURE_TOOL_ID`) still exists but answered `web.look.retired` in these runs; definition-capability's first test still calls it successfully as a first call. Not investigated further.
