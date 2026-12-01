# t1120 report: downstream dev sweep and fix forward

## Outcome

Partial, close to done. The sweep (today's only downstream `pnpm test`, worktree at `57cef8641`) found failures in four packages. Everything in reach now passes. The tests still failing are all in files t1114 owns (17 domain, 2 test-runner), plus 6 scenario-lab failures that did not come back on a re-run. Each one is listed below with its cause.

| Package | Sweep (before) | Re-run of the failing files (after) |
| --- | --- | --- |
| domain | 3412 tests, 116 fail, in 45 files | 428 tests, 411 pass, 17 fail. All 17 are in t1114 files. |
| extension | 4302 tests, 41 fail (33 top-level), in 9 files | 250 tests, 250 pass |
| scenario-lab | 1043 tests, 6 fail (3 top-level), in 3 files | 30 tests, 30 pass (did not reproduce) |
| test-runner | 2721 tests, 48 fail, in 48 files | 373 tests, 371 pass, 2 fail (both in t1114's `packages/test-runner/**`) |
| boundary-audit, real-site-policy, test-contracts, product, website-stand-in, browser-host, test-matrix, test-evidence | no failures | not re-run |

**My mistake.** 46 of the 48 test-runner failures were `ERR_MODULE_NOT_FOUND` for `domain/dist/*.js`. I dispatched workers while the sweep was still running its last packages, and their `domain check` and build runs rebuilt `domain/dist` (09:27) in the middle of test-runner's run. Once rebuilt, those files pass. The sweep's test-runner count is not a real baseline. The extension and scenario-lab tests ran from builds already compiled at that point, but load from the workers may still explain the scenario-lab flakes.

## Causes, introducing commits, fixes

1. **Every read now needs a complete private capture (t1106, `ed147b910`, `62042abc4`, `27c500aa6`).** This follows the user's 2026-11-28 rule that preview limits never limit captured data. About 45 domain tests and 23 extension tests had fakes with no capture (`capture.source_incomplete`, `capture.required_receipts_missing`), or still asserted `maxItems`/`maxRecords` row ceilings and inline rejected-row samples. Fix (tests only): fakes now serve a complete capture inside `runWithAutomationStudioEvidenceBuildScope`, through the shared fixtures `node-run/tests/capture-fixture.ts` (extended), `runtime/tests/captured-read.ts` (new, reuses `captureFixture`) and the extension's `content/actions/tests/captured-read.ts` (new). Ceiling tests now assert complete capture. Rejected-sample tests now assert counts only and that no row value leaves the capture. The extension's 7 rejected-samples tests became one parametrised test of that behaviour.
2. **Explicit handle publication and the retired look (t1103, `4eab11a3a`).** Tests drove the look or `describe_element`, expected page schema `web-llm-page.v4`, or expected refusal text that named `core.full_page`. Fix: tests now use the call that delivers the page now (the navigation's or press's answer), schema v5, and the current wording. Calls carrying `held`, `places` or the arrival mark are refused `invalid_input`, and a look is refused `web.look.retired`.
3. **Three t1103 product regressions, fixed in the product by the node-run-pages lane:**
   - `page-view/retained/memory.ts`: each view source was `view.<randomUUID>`, so the same page never read the same twice. That broke repeat detection and stopped recorded runs from replaying identically, the same defect t986 `9685157f6` fixed for command ids. The source is now a sha256 of the scope's publication sequence plus the capture's evidence.
   - `tools.ts` `answered`: the repeated-refusal check ran after the page had its source, so no repeat was ever detected (user rule: an agent repeating itself is caught and steered). It now judges the answer first.
   - `plan-resolution/target-packets.ts` `printed`: a handle a refused call named was never counted as printed, even when the page handed back printed it. Pressing it again from that page was refused forever. Now, when a result carries a page view, only that view's element lines count.
4. **A failed dry-run replay step now takes 3 captures, not 2 (t1096, `1a2030883`).** `retries/page-effect.ts` reads the page to judge an uncertain press. Fix: the state-digest tests expect 3, with the reason.
5. **The definitions changed (t1106 `27c500aa6`).** `web.dom.extract_hierarchy` is element-targeted and has a records port, and the page schema is v5. Fix: the manifest and output-node definition tests now expect that.
6. **Extension, smaller causes:**
   - The store-chooser parser in the test did not know the view's element-kind words (test fix).
   - The activity replay test still expected em dashes. User rule 2026-11-28: no em dashes (test fix).
   - `shared/tests/no-url-can-parse` found a real product defect: `content/identity/destination/verdict.ts` called `URL.canParse`, which Chrome 116 lacks, so the whole path would throw there. It came in with `b224053bb` (t1071). I fixed it in the product with `parsedUrl`.

**Tests removed** (they only exercised a tool the 2026-11-28 "no look action" rule deleted):
- `page-find/tests/run.test.ts` (3 tests) and the last test in `page-find/tests/description.test.ts`, both about `web.describe_element`. `tests/tools.test.ts` already asserts the tool is not offered, and `full-page` test 2 covers the hidden-element handle.
- split-rows-read's `readNote` test. That text reached the model only through the retired detection tool; the cells' own handle stays covered in `structure/tests/cells.test.ts`.

No assertion was weakened, no timeout raised, no test skipped. I spot-checked the largest rewrite (extension rejected-samples) and the three product diffs.

## Out of reach: failing, owned elsewhere

- **`runtime/llm-evidence/tests/recovery-selector-hints.test.ts` (9, t1114).** 8 fail because `web.recovery.navigate_in_scope` with no destination is refused `web.look.retired` (t1103 `4eab11a3a`). One gets `absent/evidence_unrecognized` and one has a `gather` assertion; I believe both follow from the same cause, but I did not trace them.
- **`domain/src/tests/safety.test.ts` (2) and `domain.test.ts` (2) (t1114).** `web.dom.extract_hierarchy` (`27c500aa6`) is missing from the tests' `SAFE_OUTPUTS` list (the product correctly classes the read as `safe`). They also expect 20 outputs where there are now 21, and the target parameters now carry `browserFrameUrlPath` and `browserFrameId`. These are test fixes for t1114.
- **`domain/src/tests/web-panel-host.test.ts` (1, t1114).** A recorded list proposal no longer carries `maxItems` 1000 (`undefined`). That is the t1106 retirement of row ceilings, so the test should change.
- **`runtime/tests/carried-service-repair.test.ts` (2) and `carried-row-service-repair.test.ts` (1) (t1114).** Errors: "the repaired build test must be judged", "failure must be the current carried full-test gate", and `failed` vs `succeeded`. Not traced.
- **`packages/test-runner/.../scripted-model/scripts/tests/current-page.test.ts` (t1114).** "changes after the whole page are applied in order" throws `Cannot read properties of undefined (reading 'value')`. Most likely it still expects the 2026-11-25 diff delivery, which the 2026-11-28 "entire page, no exceptions" rule superseded. Not traced.
- **`packages/test-runner/.../live-llm/tests/live-launch-default-mode.test.ts` (t1114).** The default launch mode is `project` and the test expects `answer-first`. Not traced.
- **scenario-lab (6).** These did not reproduce: the re-run gave 30/30, and the worker passed dining tables 3 times. The sweep's dining error was a Playwright strict-mode violation, two `Dining table, industrial` links with the same href. That may be a real render race in the local-classifieds fixture showing up only under load. No change was made.

## Per-worker summary

Briefs are in `briefs/t1120/`, with shared rules in `common.md`. I merged the 9 briefs into 6 lanes to stay within the about-6-worker budget.

| Lane | Tier | Brief(s) | Outcome | What I verified |
| --- | --- | --- | --- | --- |
| capture-reads | worker (Sonnet) | capture-reads.md | 23/23 fixed, tests only | its files in my domain re-run (all pass) |
| node-run-pages | worker-heavy (Opus) | published-page.md + arrival-repeat.md | 27/27; 3 product fixes | read all 3 product diffs; re-ran its files plus plan-resolution and page-view/retained tests after my move: 292/292 |
| look-refusals | worker-heavy (Opus) | look-retired.md + refusal-detail.md | 27/27; 4 tests removed | re-run (all pass); its repeat-count tests depend on node-run-pages' tools.ts and memory.ts fix (same commit) |
| definitions-adapter | worker (Sonnet) | definitions-adapter.md | 22/22, tests only | re-run (all pass) |
| extension | worker (Sonnet) | ext-extract-list.md + ext-replay.md | 32/32, tests only | extension re-run 250/250; read the rejected-samples rewrite |
| scenario-lab | worker (Sonnet) | scenario-lab.md | no failure reproduced, no change | my re-run 30/30 |

Worker reports are in `reports/t1120/t1120-<lane>.md`.

## Integration changes I made

- `apps/extension/src/content/identity/destination/verdict.ts`: replaced `URL.canParse` with `parsedUrl` (product fix, cause 6).
- The structure audit failed after the lanes finished: `target-packets.ts` had reached 806 lines, over the 800 limit. Moving the new helper out then put `plan-resolution/` at 26 files, over its 25 limit. So I grouped the printed-handle code as one feature in `domain/src/runtime/llm-evidence/plan-resolution/printed/`:
  - `printed-handles.ts`, moved from `plan-resolution/`, with its imports adjusted;
  - `result-carries-page-view.ts`, the node-run-pages helper, one export;
  - `index.ts`, the barrel.
- Updated `target-packets.ts` and the `plan-resolution/index.ts` barrel to import from `./printed`, and fixed `plan-resolution/tests/printed-handles.test.ts`'s import. `target-packets.ts` is now 798 lines.

## Commands run and observed results

- `pnpm test` (once, 08:2x-09:4x) -> `EXIT=1`; failures as in the table.
- `DOMAIN_TEST_BUILD_LABEL=t1120-verify node scripts/test-domain.mjs <all 45 sweep-failing files>` -> `# tests 428`, `# pass 411`, `# fail 17` (all 17 listed above as t1114's).
- `EXTENSION_TEST_BUILD_LABEL=t1120-verify node apps/extension/scripts/test-extension.mjs content/actions/tests/extract-list content/actions/tests/execute content/action-runtime/tests/store-chooser-replay background/activity/tests/activity-replay shared/tests/no-url-can-parse content/identity` -> `# tests 250`, `# pass 250`, `# fail 0`.
- `node --test dist/scenarios/local-classifieds/tests/browser.test.js dist/scenarios/photo-social/tests/breadth-paths.test.js dist/scenarios/photo-social/tests/honest-and-naive-paths.test.js` (scenario-lab, after its build) -> `# tests 30`, `# pass 30`, `# fail 0`.
- test-runner: its build chain, then `node --test <the 48 sweep-failing dist files>` -> `# tests 373`, `# pass 371`, `# fail 2`.
- After my move: `DOMAIN_TEST_BUILD_LABEL=t1120-verify node scripts/test-domain.mjs plan-resolution/tests node-run/tests/press-raw-read node-run/tests/shown-addresses node-run/tests/covered-press node-run/tests/arrival llm-evidence/tests/repeat-across-explorations llm-evidence/tests/tool-rejection-detail page-view/retained/tests` -> `# tests 292`, `# pass 292`, `# fail 0`.
- `pnpm --filter @fluxiq-web-extension/domain check` (after my move) -> `{"build-cache":"build","step":"domain:check","reason":"inputs changed: domain; ..."}`, `DOMAIN_CHECK_EXIT=0`.
- `pnpm --filter @fluxiq-web-extension/extension check` -> `{"build-cache":"build","step":"extension:check",...}`, `EXT_CHECK_EXIT=0`.
- `node scripts/structure-audit.mjs` -> `structure-audit: passed (267 warning(s), 579 baselined).` These are the same counts t1118 recorded. `.structure-baseline.json` is unchanged.

## Not verified

- No second full sweep, by rule. Other tests in packages that import the changed product files (`memory.ts`, `tools.ts`, `target-packets.ts`, `verdict.ts`) were not all run. The node-run-pages lane ran 438 tests beside them (failures only in files listed above) plus part of `node-run/`.
- The extension check did not run after my domain move. That move changes no exports.
- scenario-lab: the cause of the 6 sweep-only failures.
- No browser or live run.

## Open questions for the lead

1. **Rejected-row samples are no longer shown to the exploring model** (two lanes raised this). Since t1106 every read is a captured read, and `webNodeReadWithRejectedRows` returns early for those. The domain still consumes `rejectedSamples`, `rejectedMarks` and `rejectedObservations`, but the extension verb no longer sends them. `dataset-captures.md` says this is intended. Either that code and its guidance wording are dead and should go, or the model and judge lose the "why rows were rejected" view.
2. **The model cannot follow an address that only a read's row holds.** The node-run-pages lane found that, since t1106, neither the domain nor Core shows a read's rows to the model. `press-raw-read` now asserts that refusal. Under "preview limits never limit captured data" rows may be shown within the token allowance, so this may be a t1106 gap.
3. **A restarted host forgets which handles it printed,** so the first press after a restart costs one refusal. Persisting printed handles in build state would fix it.
4. **Dead or stale code:** `page-find/run-description.ts` has no consumer and no test, and the doc comments in `vocabulary.ts` and `schema-version.ts` are stale.
5. **The new page view prints nothing for an element that is not a control and has only an accessible name.** The look-refusals lane fixed fixtures instead. Check this against "the model gets the entire page".
6. **The 19 t1114-owned failures above** need t1114 to take them.
