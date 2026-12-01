# t1117 Core dev sweep and fix forward: sub-supervisor report

## Outcome

Partial. Every failure in the paths t1117 owns now passes when re-run, and the cause of each one is recorded below. The failures that remain sit in paths owned by t1114 (panel assistant, conversations, FluxNode, the ui-components chat, and the generated assistant tool list). They are listed with their causes and were not touched. Nothing is committed.

All edits are in the Core worktree `C:/Users/osrs_/FluxStuff/fxwork/t1117/!FluxIQ` (branch `task/t1117-core-dev-red-tests`). The extension worktree is unchanged apart from these reports. No contract the extension uses changed: the only contracts change is two added IAM actions in a generated catalog.

## The sweep (today's first full run, 2026-12-01)

The sweep ran `pnpm test` (`pnpm -r --no-bail test`) once in the Core worktree on dev 7552e2f93. Its log is at `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/sweep.log`.

| Package | Result |
| --- | --- |
| cloud | 13 files passed |
| contracts | 141 files passed |
| sdk | 20 files passed |
| client-gateway-websocket | 30 files passed |
| fluxiq, parallel group | 18 failed, 2439 passed, 3 skipped (2460 files); 35 tests failed |
| fluxiq, real-sql group | 9 failed, 504 passed (513 files); 17 tests failed |
| ui-components | 6 failed, 124 passed (130 files); 12 tests failed, all in `src/chat/**`, which t1114 owns |
| apps/web | did not start. Its guard refused a stale Core dist, because workers were already editing the source. After a rebuild it ran once: 3 failed, 571 passed, 1 skipped (575 files) |

The real-sql group ran while the first workers' edits were already in the tree, so it reported some of the known failures as passing. To prove those failures were real, each original test file was run from HEAD against the current product: `git show HEAD:<file> > <file>.orig.test.ts`, then vitest, then the temporary copies were deleted. The originals of exploration, unreadable-replies, plan-parameters, row-sink-real-store, runtime-run-interrupted-status and candidate-tool-cards all failed: `Test Files 6 failed (6)`, `Tests 9 failed | 19 passed (28)`.

## Causes, introducing commits, fixes

Unless marked otherwise, paths are under `packages/fluxiq/src`.

1. **No em dashes in labels.** c5af60321 (t1107, "Show screened model messages while preserving execution outcomes") changed person-facing labels from `X — outcome` to `X: outcome`, following the user's no-em-dash rule. Verdict: the tests were stale. Updated tests:
   - `runtime/automation-activity/tests/{wording,decision-words,refused-call,call-context}.test.ts`
   - `runtime/flow-authoring/bootstrap/candidate/tests/authoring-loop-cards.test.ts`
   - `framework/automation-service/service/flow-bootstrap-commands/tests/candidate-tool-cards.test.ts`

   The same commit also made a model's reason the status detail, so `ui/activity-status/tests/candidate-trial-live.test.ts` now expects that reason.
2. **Product regression: recovery-ladder rows shown as the model's narration.** c5af60321 also let Core's own recovery-ladder thought rows reach the status line as if the model had said them. The status could read "Trying again didn't fix the step" for a step that nothing pressed a second time (the t366 case). Fix:
   - new `ui/activity-status/model/narration.ts` (`modelNarration`), which leaves out ladder titles;
   - `run-retry.ts` exports `isRecoveryLadderTitle`;
   - `pacer.ts` uses `modelNarration` in both places;
   - `model/index.ts` barrel.

   This fixed `candidate-trial.test.ts` and `candidate-trial-live.test.ts` without weakening either test.
3. **Neutral status words.** c00757416 (t1105) changed "new tab" to "new destination", because Core knows no web terms. Verdict: the test was stale. Updated `runtime/tests/client-gateway-transport-progress.test.ts`.
4. **Status-clear events.** 0108caf6b (t1099, one live status line) makes each wait emit an extra event that ends the live status. Verdict: the test was stale. `framework/automation-service/service/answer-first/tests/endings/tests/stalls.test.ts` now asserts 3 notes and 3 status-clear events.
5. **Action batches in the decision schema.** 1387ccd4e (t1104, "Execute ordered action batches...") appended an `action_batch` variant to the decision schema.
   - Tests that read `toolId.const` from every variant were stale; they now select the tool_call variants: `runtime/llm/evidence-loop/tests/authored-draft.test.ts` and `runtime/llm/loop-decision/tests/tool-schema.test.ts`.
   - A refusal message that now lists `action_batch` was also stale: `runtime/llm/deepseek/tests/response-envelope.test.ts`.
   - **Product bug:** the batch copied the explained `add`/`act`/`place` sentences into every batch item, which grew the schema past its "one explanation, not one per tool" bound (1475 vs 1348). `runtime/llm/action-batch/grammar/schema.ts` now keeps those properties bare inside batches.
   - The larger request also changed how far a build's purse goes. The purse prices its next decision from the packed request's input tokens, so the $0.25 purse now pays for one decision fewer: 234 instead of 235, and 117 instead of 118. Rounds are unchanged and the purse still ends the build on its cost. This is honest behaviour with no cap. Updated `framework/automation-service/tests/service-bootstrap/tests/{plan-parameters,unreadable-replies}.test.ts`.
   - In `framework/automation-service/tests/deepseek-bootstrap/tests/exploration.test.ts`, the fixture's 30,000-token window now overflows at call 415 (`llm_budget.request_total_exceeded`) before the 600,000-token run budget that the case measures is spent. The test now uses a 60,000-token window with the same run budget.
   - Worker inference, not measured token by token: that the one-decision shift comes from request size.
6. **Missing parameter descriptions.** e5b289429 (t1110, pure result graph) added result-graph nodes with no description on their parameters, and no editor for `source`. This was a product bug, failing `components/automation/tests/registry.test.ts`. Fix: plain descriptions in `components/automation/data/result-graph/nodes/{source,step,expression}.ts`, plus a text control for `source`.
7. **Product regression, data integrity: receipt consumed after a failed save.** e5b289429 (t1110) moved the `executor.required_result_unhandled` throw in `engine/automation/node-execution/attempt.ts` to after `commandRun.consume`. A performed act whose records failed to save was therefore still marked consumed, and the run could move on. Fix (worker-heavy):
   - `attempt.ts` no longer consumes such a command. It still publishes the failed capture event, then throws, so the receipt stays open and the run stays latched.
   - t1110's own `engine/automation/source-capture/tests/command-failure.test.ts` case 1 asserted the regression (consume called once). It now asserts consume is never called and keeps its other assertions.
   - Updated the `publish.ts` docstring and `docs/architecture/automation-studio/result-data-graphs.md`.
   - This fixed `framework/automation-service/service/command-execution/tests/controller.test.ts`.
8. **Full data capture (bc7be576c, t1106, "Preserve complete captured sources...").** Four test fixes, one per change in that commit:
   - It deliberately added two browser-safe selection re-exports, so `components/automation/tests/record-process.test.ts` now expects 22 names.
   - It removed For Each's 10,000-row ceiling (no count may end a run). `runtime/flow-authoring/bootstrap/authoring/tests/candidate-loops.test.ts` still expected 10001 to be refused (edited by me). It now refuses only "lots", "0" and "2.5" (message "from 1."). A new case asserts that `repeat most: 10001` becomes `stopAfter: 10001`.
   - It added `sourceState`, `sourceCaptureCount` and source lineage to dataset summaries and evidence. Updated `framework/persistence/automation/project/tests/runtime-stream-store.test.ts` and `framework/automation-service/service/answer-first/rows/tests/row-sink-real-store.test.ts`.
   - `framework/persistence/automation/project/schema/tests/runtime-run-interrupted-status.test.ts` set up its database with every migration except 0024, out of order. Migration 0043's trigger on `runtime_runs` then broke that setup. The test now upgrades through 0024 in the set's order. This was a test setup defect, not a product regression.
9. **IAM catalog drift.** c07da86d1 (t1111, capture review API) added `get-dataset-capture-page` and `list-dataset-captures` without regenerating the IAM catalog. I regenerated it with `FLUXIQ_REGENERATE_IAM_CATALOG=1`. The diff adds only `studio:GetDatasetCapturePage` and `studio:ListDatasetCaptures`, as read-only actions, in:
   - `packages/contracts/src/iam/actions.generated.ts`
   - `platform/iam/catalog/generated/read-only-actions.generated.ts`
   - `destructive-actions.generated.ts`, which was rewritten with no content change.

   This fixed `live-registry` and `live-role-parity`.
10. **The 10,002-record readback was slow.** `framework/persistence/automation/project/dataset-capture-readback/page.ts` (since 0d899bc55, "Add authenticated complete capture byte readback") ran two SQL statements per stored chunk. That is about 20,000 async driver round trips for this case, and their cost grows with CPU load. The cost was linear, not super-linear, and it was not a regression; the brief asked why the case was slow, and this is why.

    The fix, designed by the worker-heavy worker and applied by me after review:
    - framing is read 128 rows per statement (SQL packaging only; it never bounds a page);
    - each page's bytes come from one statement, still capped by the encoded budget;
    - every existing check is kept, plus one new check that each fragment's decoded length matches the plan.

    The worker's side-by-side probe gave identical pages and error codes. The timeout and the case size are unchanged.

    | Measurement | Before | After |
    | --- | --- | --- |
    | Case alone, machine at about 90-97% CPU | 14.5 s (worker measured 24.6 s) | 7.3 s |
    | Worker's isolated page reader, 10k chunks, 64 KiB pages | 39.9 s, 20,154 statements | 0.9 s, 196 statements |

    A smaller cost remains outside the owned paths: every `page()` reopens the project database and writes `automation_schema_state` `status='ready'` (52 writes for 52 pages). See open question 4.
11. **apps/web.**
    - `src/lib/workspaces/routes/tests/deferred-resources.test.ts` was stale. b54d45907 (t1095) deliberately admits `paired-client` on `/api/client-gateway/automation-studio-context`. The resolver still runs only after identity is established. The "unsupported channel" case now uses the panel-only `approve-pairing` route.
    - `scripts/gateway-server-identity/tests/build.test.mjs` was a `node:test` file inside a vitest-run package. Since it came in with 9674dadf5 it failed as "No test suite found" and never ran. The worker excluded `scripts/**/tests/*.test.mjs` from vitest. That would also have dropped four real vitest suites (core-bridge, core-trace, next-build, one-core-graph). I reverted the exclude and converted the file to vitest (`import { test } from "vitest"`; its `node:assert` checks are unchanged), so it now runs.

## Owned by other teams: reported, not fixed

All of these are t1114's paths.

- `programs/automation-studio/api/panel-assistant/tests/register.test.ts` (4 failing tests) and `project-chat.test.ts` (2). At least one assertion is the em-dash change from c5af60321 (`**Purging a project's caches**: to …` versus an em dash). The other deep-equal diffs were not investigated.
- `runtime/conversations/assistant/tests/panel-assistant.test.ts` (1): a deep-equal diff on a chain of three tools. Cause not investigated, because it is in a must-not-touch path.
- `framework/automation-service/service/fluxnode/tests/managed-hosts.test.ts` (2): "Cannot serialize a value that is not JSON" when refusing a pipeline leaf whose runtime is undefined. Cause not investigated.
- `programs/_shared/assistant/tests/generated-module.test.ts`: `assistant-tools.generated.json` drifted for the same reason as the IAM catalog, the two endpoints t1111 added. The fix is `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1 pnpm exec vitest run src/programs/_shared/assistant`. Per the brief, I left it for the lead.
- `packages/ui-components/src/chat/**`: six files and 12 tests (already-done, thread-view, chat-widget, build-request, skipped-step, in-place-updates). The ones inspected show the em-dash change, for example `Already done: not repeated` versus an em dash.

## Load-dependent failures (not product assertions)

- `runtime/flow-authoring/bootstrap/authoring-result/tests/browser-export.test.ts` timed out at 15 s in the sweep but takes 1.5 s alone.
- In apps/web, `environment-routes.test.ts` timed out at 5 s with EBUSY on SQLite cleanup under full load; it passes alone. The web worker saw `web-workspaces.test.ts` behave the same way in a 28-file run. These are timing behaviour under parallel load, not assertions. I did not investigate them beyond that and did not change any timeout.

## Per-worker summary

| Label | Tier | Outcome | What I verified myself |
| --- | --- | --- | --- |
| activity-wording | Sonnet (worker) | Done | Re-ran all 8 files and read the product diff (narration.ts, pacer, run-retry). The file was written with a heredoc but is ASCII only, and the structure audit passes. |
| decision-schema | Sonnet | Done | Re-ran the 3 files and read the schema.ts diff. |
| node-registry | Sonnet | Done | Re-ran both files and read the node diffs. |
| iam-catalog | Sonnet | Done | Re-ran both files. The regenerated diff adds only the two actions. |
| persistence-records | Sonnet | Done | Re-ran the 3 files, read the diffs, and proved the HEAD originals fail. |
| service-bootstrap | Sonnet | Done | Re-ran the 5 files, read the diffs, and proved the HEAD originals fail. |
| controller-receipt | Opus (worker-heavy) | Done | Re-ran controller.test.ts, `engine/automation/source-capture` and `engine/automation/node-execution`. |
| web-tests | Sonnet | Partial | Corrected its vitest exclude (it dropped 4 suites) by converting build.test.mjs to vitest instead. Reviewed the deferred-resources reasoning against b54d45907. |
| readback-speed | Opus (worker-heavy) | Blocked on ownership | Reviewed its page.ts against the original, applied it, and ran the directory tests and the file alone. |

There were no escalations: no worker failed at its tier and needed a stronger model.

## Integration changes I made

- `candidate-loops.test.ts`: the For Each ceiling cases.
- Applied the readback `page.ts`.
- Reverted the worker's `apps/web/vitest.config.ts` exclude.
- Converted `build.test.mjs` to vitest.
- Rebuilt the Core libraries (contracts, fluxiq, ui-components) twice, so the web tests could run against the current source.

## Commands run and observed results

- `pnpm test` in Core: the results are in the sweep table above (`EXIT 1`).
- Re-run of the 16 parallel-group files, all from packages/fluxiq: `Test Files 16 passed (16)`, `Tests 202 passed (202)`.
- Re-run of the 9 real-sql files plus `src/engine/automation/source-capture` and `src/engine/automation/node-execution`: `Test Files 23 passed (23)`, `Tests 186 passed (186)`.
- `pnpm exec vitest run src/framework/automation-service/service/datasets src/framework/persistence/automation/project/dataset-captures src/framework/persistence/automation/project/dataset-capture-readback`: `Test Files 18 passed (18)`, `Tests 98 passed (98)`.
- readback.test.ts alone: 6 passed; the 10002-record case took 7293 ms.
- The HEAD originals of 6 real-sql files: `Test Files 6 failed (6)`. This proves the failures were real before the fixes.
- `pnpm --filter @fluxiq/contracts check`: exit 0.
- `pnpm --filter fluxiq check`: exit 0, both before and after the page.ts change.
- `pnpm --filter @fluxiq/web check`: exit 0.
- Core libraries rebuilt (`pnpm --filter @fluxiq/contracts --filter fluxiq --filter @fluxiq/ui-components build`): `BUILD_EXIT 0`. Then, from apps/web, `pnpm exec vitest run scripts src/lib/workspaces/routes/tests/deferred-resources.test.ts src/app/api/platform/v1/environments/server/tests/environment-routes.test.ts`: `Test Files 7 passed (7)`, `Tests 37 passed (37)`. All 5 script suites ran, including the converted build.test.mjs (2 tests).
- `node scripts/structure-audit.mjs` (Core): `structure-audit: passed (590 warning(s), 1747 baselined)`.
- `node scripts/structure-audit.mjs` (extension): `structure-audit: passed (267 warning(s), 579 baselined)`.

## Not verified

- No second whole run, as the brief requires: today's second allowed sweep is not spent here. ui-components was not re-run, since its failures are t1114's.
- The panel-assistant, conversations and managed-hosts causes beyond the em-dash cases.
- Extension tests were not run, because no contract the extension consumes changed beyond two additive generated IAM actions.

## Open questions for the lead

1. **Regenerate the assistant tool list?** `generated-module.test.ts` needs `FLUXIQ_REGENERATE_ASSISTANT_TOOLS=1`; its cause is t1111's two endpoints, not t1114's work. Say whether t1117 should run it or hand it to t1114.
2. **Should t1110's owner confirm the receipt fix?** t1110's `command-failure.test.ts` asserted the receipt-consumed behaviour that `controller.test.ts` forbids. We restored the safe contract: no consume after a failed save.
3. **Please tell t1114 about the em-dash failures in its paths.** The ui-components chat and panel-assistant tests still expect em dashes that c5af60321 removed.
4. **Fix the remaining readback cost?** Every readback page reopens the project database and writes `automation_schema_state` (in `schema-migrations.ts` and the pool). That is outside t1117's owned paths and worth a small follow-up.
