# t1118 report: five domain tests red on dev

## Outcome
Done. All five tests pass; domain check and structure audit pass.

## What changed and why
1. `client/tests/structure-detection-wire` (expected 20, actual 21). Cause: `web.dom.extract_hierarchy` was added to `WEB_AUTOMATION_ACTION_TYPES` in ed147b910 (t1106, the user's 2026-11-28 "extraction takes an element's whole hierarchy" rule). Test was wrong (hard-coded count); the adjacent deepEqual already proves the executable set equals the list. Fix: count 20 -> 21.
2. `gateway-output-dispatcher-definition` (three tests). Cause: ed147b910 made every `web.dom.extract`, `extract_list`, `extract_hierarchy` dispatch require a complete browser capture read back under a trusted build scope (`capture.trusted_scope_required`), and the command now carries `metadata: { datasetCaptureRequired: true }`. This is the user's "preview limits never limit captured data" rule. Tests were wrong (their fake host had no scope, no capture reader, and no metadata expectation). Fix, test only: the host serves a `captureFixture` (as `io/tests/capture-dispatch.test.ts` does), dispatch runs inside `runWithAutomationStudioEvidenceBuildScope`, and the two sent-command deepEquals expect the capture metadata. No assertion weakened; the old-client gating and column-dropping assertions are unchanged.
3. `gateway-output-dispatcher-cleared-layers` "a playback close resolves ..." (refused `web.handle.unknown`). Cause: 4eab11a3a (t1103) made the target packets "explicit publication": only handles a tool result printed resolve (`printed`), `rememberLook` no longer marks handles printed. The way-out handles (`way-out-handles/cleared-control-handles.ts`) are handed to the model by name in trial feedback but never printed, so a saved step naming one was refused `not_shown`. Product regression. Fix: `rememberLook(scope, binding, published?: "told")` marks the look printed when told; `tools.ts` passes `"told"` for the cleared-control handles only; `self-change/watch.ts` forwards the argument. Nothing else calls it with `"told"`, so the t1103 rule (a model cannot name an undisplayed handle) is unchanged for every other path.

Files: `domain/src/client/tests/structure-detection-wire.test.ts`, `domain/src/io/tests/gateway-output-dispatcher-definition.test.ts`, `domain/src/runtime/llm-evidence/plan-resolution/target-packets.ts`, `domain/src/runtime/llm-evidence/tools.ts`, `domain/src/runtime/llm-evidence/node-run/press-effect/self-change/watch.ts`. (`gateway-output-dispatcher-cleared-layers.test.ts` was touched for debugging and restored; no net diff.)

## Commands run and observed results
- Before: `cd domain && DOMAIN_TEST_BUILD_LABEL=t1118 node scripts/test-domain.mjs client/tests/structure-detection-wire io/tests/gateway-output-dispatcher` -> `# tests 60, # pass 55, # fail 5`.
- After, same command -> `# tests 60`, `# pass 60`, `# fail 0`.
- Wider run (`... way-out-handles plan-resolution node-run/press-effect client io`) -> the runner ran 1278 tests, 1238 pass, 40 fail. The 40 are other tests (extract_list schema/catalog, detection, capture, refusal wording, element-read redaction); none is one of the five, and none exercises `"told"`. I could not diff against a clean dev baseline: running the main checkout failed at import (`fluxiq/components/automation` lacks `selectAutomationStudioRecordRows`, a stale Core build there). They match the "Core dev red tests go to t1117 and t1114" note in the last dev commit; treat them as unverified-as-pre-existing.
- `pnpm --filter @fluxiq-web-extension/domain check` -> `exit=0` (`{"build-cache":"reuse","step":"domain:check",...,"source":"stamp"}`).
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined).` No baseline file edited.

## Not verified
- Nothing about `pnpm check` is outstanding. Note the check reused a stamp from another lane's identical run (`build-cache reuse ... inputs and outputs match the stamp`), after it waited on that pid.
- That the 40 other wide-run failures are pre-existing on dev (no clean baseline obtainable).
- No browser or live validation; none applicable.

## Open questions or contradictions found
- The 40 other failing domain tests need an owner (likely t1117/t1114 per the dev commit note).
