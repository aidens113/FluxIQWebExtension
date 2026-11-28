# t1107 Human Model Messages

Outcome: Done. Production is frozen for lead verification/integration. No live model/provider/browser runs.

## Interface Decision

Keep the existing required response-envelope `summary` as the canonical human message. The field already covers structured decisions (including native tools and action_batch), diagnoses/judges, runtime patches and no-repair answers. No wire rename or extra `say` field is justified. This is the lead's implementation choice, not a new user requirement.

Retain schema closure and summary compatibility. Keep judge verdict/defects before summary and preserve the existing cut-after-verdict recovery. Human wording cannot change structured action, permission, failure or acceptance outcomes, and no model call is made for narration alone.

## Observed Gaps

- Provider `system-prompt.ts` describes a human summary only for evidence decisions/native decision tools; generic judge/repair output does not share that instruction.
- `automation-activity/wording/decision.ts` recognizes tool_call/amend_draft/complete but not action_batch, dropping its model message.
- `ui/activity-status/pacer.ts` deliberately treats model thoughts as quiet and preserves previous action text, even though wording.ts can already read the model text.
- Shared chat `stream/step/messages.ts` keeps a canned title beside model text. The actual renderer `chat/view/step-message-view.ts` joins these with a hard-coded em dash. Lead approved that exact renderer and owning tests in addition to stream/message and status owners.

## Approved Implementation Shape

Use one neutral leaf to normalize model-message whitespace/punctuation, composed with the existing central activity reason screen. Apply it only to model narration, preserving user/captured/structured data. Keep summary on the response envelope, never action parameters. Prefer the screened model words as one spoken chat message and current status text when available; fall back to existing deterministic/domain wording when there is no model or no usable message. Preserve structured waits, permission controls and terminal outcomes.

The lead requested inspection of the six existing punctuation baseline fingerprints for any remaining generated human em dashes. Extra owners will be named before changes outside the brief.

## Validation Plan

Narrow schema/native-tool/structured-response tests; model-message normalization and observer batch/judge/repair tests; status/message precedence with failed/pending/permission truth; shared chat rendering tests; synthetic provider-free response-byte and estimated-token comparison. Touched package checks/audits follow source freeze. Provider-free tests do not constitute visual/browser acceptance.

## Coordination

t1106 transport is complete and production-frozen in its separate paired tree: worker Core71/71, extension107/107 + final pure bridge10/10, SDK52/52; lead independently confirmed those matrices. Its full package/audit/live integration limits remain with that unit. No t1106 source edits are planned from this assignment.

## Changes And Findings

- The existing summary envelope is unchanged. One common human-summary instruction now covers every task kind, while judge verdict/defect ordering and native tool fields retain their existing contracts. The three affected prompt snapshots were regenerated with their owning snapshot test.
- Batched decisions now publish their existing model summary once. The neutral public `modelMessageText` boundary screens private token-shaped text and normalizes only model narration; the existing activity-specific screen composes it. Model helpers and their direct tests are grouped under `ui/activity-status/model/`.
- The pacer can show returned narration without restarting the action display interval. Actual retry text, loading, person/permission states and terminal outcomes keep priority. An initial targeted regression exposed narration replacing the actual retry line; the implementation was corrected rather than weakening that truthful assertion.
- The shared chat renderer speaks a screened decision/repair message once, using the existing title as fallback. The stream model and structured cards/permission controls are unchanged. Tests distinguish optimistic model words from failed, pending and waiting card outcomes.
- Generated separators now use colons in the approved activity, assistant-loop and shared-card/view owners. Existing saved em-dash inputs remain readable, and user/data text is preserved. The lead owns the final punctuation baseline reduction; this worker does not expand or write the baseline.
- Additional approved owners: `runtime/conversations/assistant/loop/step-words.ts`, `ui-components/src/chat/stream/step/card-words.ts`, `ui-components/src/chat/view/step-message-view.ts` and their direct tests. Package versions are lead-owned: fluxiq0.59.0 and ui-components0.18.0.

The other changed source owners are `runtime/activity/text/reason-text.ts`, `runtime/automation-activity/{decision-answer/{draft-edit,refused-call},observer,thought,wording/{decision,draft-edit-card}}.ts`, `runtime/llm/harness/structured-response.ts`, `runtime/llm/provider-task/system-prompt.ts`, and `ui/activity-status/{index,pacer,wording}.ts` plus the new `model/` directory. The two result-verification publication owners and their adjacent tests were approved after the final trace below. Direct tests and the three generated prompt snapshots accompany those paths. Shared docs, baseline and package-version changes in the tree belong to the lead, not this worker.

## Validation So Far

- First Core owner matrix: 122/131 passed. Failures included old presentation expectations and the real retry-precedence defect above. Second expanded matrix: 235/259 passed; remaining failures were generated separator expectations, with pacer46/46 and all new summary/status/truncation contracts passing.
- `pnpm.cmd --filter fluxiq exec vitest run src/runtime/llm/provider-task/tests/default-wording.test.ts --update` -> 6/6 passed; six snapshot assertions regenerated across three prompt files.
- After expected-output updates and helper grouping: `pnpm.cmd --filter fluxiq exec vitest run src/runtime/automation-activity/tests/observer.test.ts src/runtime/automation-activity/wording/tests/reasons.test.ts src/ui/activity-status/tests/wording.test.ts src/ui/activity-status/tests/pacer.test.ts src/ui/activity-status/tests/model-message-status.test.ts src/ui/activity-status/model/tests` -> 7 files, 129/129 passed, exit0, 68.78s. Saved legacy input labels and structured failure/permission assertions were retained.
- First structure preflight exposed a root directory file-budget violation and a private-leaf import, both resolved through the model directory/public UI barrel. The next full audit found one remaining private-leaf import in the new human-summary test; that test import will be merged into the existing harness barrel at the compiler boundary.
- No full suites, paid providers, browser/Lab runs or panel management were used. Provider-free message and fake-DOM tests cannot establish live visual acceptance.

## Final Trace Extension

The first freeze passed its full owning matrix (21 files,265/265,64.27s), fluxiq package check (exit0,107.49s), and Core structure audit (exit0,587 warnings,1747 baselined). A final call-site trace then found that ordinary and Flow-less result judges retained `response.summary` only as internal advice and displayed canned check words. The lead approved narrow ownership of `result-verification/verify.ts`, `result-verification/flow-less/judge.ts` and adjacent tests to close that actual publication gap.

Both judges now emit each validated whole summary through the existing screened thought publisher after reading the structured verdict. Aborted/unreadable replies and adapter-provided summaries for truncated verdict recovery are excluded. Structured check cards, verdict/defect logic, existing repair/decision publication and call counts remain unchanged. New actual scripted-provider tests cover normalized publication once, an optimistic message remaining unsure, private wording withholding, no-model fallback and real adapter cut-after-verdict recovery without invented narration. The existing Flow-less waiting-status regression retains its two status transitions and additionally proves one returned message and one call.

The first six-file extension run passed89/92. Three new assertions incorrectly assumed one ordinary verification call; the unchanged verifier performs two checks for these unsure replies. Fixtures now script/assert both calls and exactly one message per actual whole reply, or no message for either cut reply. Existing verify24, Flow-less judge42/unreadable12/live-status1 all passed unchanged in that run. The new test was moved under existing `tests/judge-reply/tests/` to keep the root within its25-file budget.

Final changed-case rerun: `pnpm.cmd --filter fluxiq exec vitest run src/runtime/result-verification/tests/judge-reply/tests/human-messages.test.ts src/runtime/result-verification/tests/judge-reply/tests/truncated-reply.test.ts` ->2files,13/13 passed, exit0,49.03s. Final `pnpm.cmd --filter fluxiq check` ->exit0,35.88s. Final full Core structure audit (`node scripts/structure-audit.mjs --json`, read-only output filtered to failures/counts) ->exit0, no failures,587warnings,1747baselined. The lead independently confirmed the punctuation rule has no findings, then used the owning `--rule human-wording-em-dash --update`; its diff removed only the six old entries/eight literals. Baseline edits are lead-owned.

## Size Measurement

Read-only comparison of the owning synthetic prompt snapshots against HEAD, measuring UTF-8 bytes and Core's existing `ceil(bytes/3)` estimator on each whole snapshot:

| Snapshot | Before bytes | After bytes | Added bytes | Added estimatedTokens |
| --- | ---: | ---: | ---: | ---: |
| Explorer | 10548 | 10829 | 281 | 94 |
| Judge | 4487 | 4851 | 364 | 121 |
| Verification | 24457 | 24821 | 364 | 121 |

These are prompt-fixture estimates, not tokenizer counts or live measurements. Keeping `summary` adds **0 response-envelope bytes and 0 estimated tokens for identical messages**. Synthetic serialized response examples measured tool_call166bytes/56estimatedTokens, action_batch279/93, judge105/35, runtime_patch201/67 and no_repair95/32; their current summary field already existed. Repair examples use a nonempty temporary_reroute patch and the canonical person_required reason, both verified by the added parser compatibility tests. Actual live message lengths remain unmeasured; no narration-only call was added.

## Final Output And Acceptance Boundary

- The lead independently ran the final combined Core command below against frozen source ->27files,357/357 passed,53.80s. This includes all21 initial owner files and the six judge extension files; it is attributed lead verification, not a claim that the worker ran that combined command.
- Shared UI owner command below ->4files,66/66 passed,exit0,10.77s. It exercises actual built `fluxiq/ui` exports with fake DOM and preserves structured cards/permission behavior. `pnpm.cmd --filter @fluxiq/ui-components check` ->exit0,32.106s.
- Lead independently accepted Core357/357 and UI66/66, and validated both package checks against current stamps. Its later root audit found only a stale working-document index after lead-authored documentation changes; regeneration/rerun is lead-owned. This does not replace the worker's successful frozen-source audit recorded above.
- Core incremental output preparation, all exit0: `node --max-old-space-size=4096 node_modules/typescript/bin/tsc -b tsconfig.build.json`; `node --max-old-space-size=4096 node_modules/typescript/bin/tsc -b tsconfig.runtime-imports.json --force`; `node ../../scripts/rewrite-declaration-imports.mjs dist`; `node ../../scripts/runtime-build-identity.mjs` (from packages/fluxiq). Built public `dist/ui/index.js` import proof confirmed both new modelMessageText and compatible isModelThought exports and the normalized synthetic message.
- UI incremental output preparation, both exit0: `node --max-old-space-size=4096 node_modules/typescript/bin/tsc -b tsconfig.build.json`; `node ../../scripts/rewrite-declaration-imports.mjs dist` (from packages/ui-components). No clean/full-build cache stamp was written or claimed by these direct output refreshes.
- Final Core package check and full structure audit passed as recorded above. `git diff --check` ->exit0. Source stayed frozen through final UI tests, output refreshes and the lead's independent Core matrix.
- No full suites, paid calls, live browser/Lab, screenshots or panel management. Fake-DOM tests are not live visual acceptance. No git mutations; lead owns integration and its dirty shared docs/baseline/version files.

Exact combined Core acceptance command (repository root):

```powershell
pnpm.cmd --filter fluxiq exec vitest run src/runtime/llm/provider-task/tests/human-summary.test.ts src/runtime/llm/provider-task/tests/default-wording.test.ts src/runtime/llm/provider-task/tests/answer-first-system-prompt.test.ts src/runtime/llm/provider-task/decision-tools/tests src/runtime/llm/harness/tests/provider-result.test.ts src/runtime/llm/deepseek/tests/verdict-before-cut.test.ts src/runtime/llm/deepseek/tests/output-schema.test.ts src/runtime/automation-activity/tests/human-messages.test.ts src/runtime/automation-activity/tests/decision-reason.test.ts src/runtime/automation-activity/tests/narration.test.ts src/runtime/automation-activity/tests/observer.test.ts src/runtime/automation-activity/wording/tests/reason-screen.test.ts src/runtime/automation-activity/wording/tests/reasons.test.ts src/runtime/automation-activity/wording/tests/wording.test.ts src/ui/activity-status/model/tests src/ui/activity-status/tests/model-message-status.test.ts src/ui/activity-status/tests/pacer.test.ts src/ui/activity-status/tests/pacer-status.test.ts src/ui/activity-status/tests/wording.test.ts src/runtime/conversations/assistant/loop/tests/step-words.test.ts src/runtime/result-verification/tests/judge-reply/tests/human-messages.test.ts src/runtime/result-verification/tests/verify.test.ts src/runtime/result-verification/tests/judge-reply/tests/truncated-reply.test.ts src/runtime/result-verification/flow-less/tests/live-status.test.ts src/runtime/result-verification/flow-less/tests/judge.test.ts src/runtime/result-verification/flow-less/tests/judge-unreadable.test.ts
```

Exact UI command and checks (repository root):

```powershell
pnpm.cmd --filter @fluxiq/ui-components exec vitest run src/chat/view/tests/step-message-view.test.ts src/chat/view/tests/action-card-view.test.ts src/chat/stream/step/tests/card-words.test.ts src/chat/stream/step/tests/messages.test.ts
pnpm.cmd --filter fluxiq check
pnpm.cmd --filter @fluxiq/ui-components check
node scripts/structure-audit.mjs --json
git diff --check
```

## Return Contract

Outcome: Done
Changed: Approved Core summary guidance/publication, shared neutral narration screen, activity/status precedence, shared chat rendering and generated separators; owning tests and prompt snapshots. Exact owners above.
Validation: Core owner265/265 plus corrected judge cases13/13 and prior79/79; lead final combinedCore357/357; sharedUI66/66; both package checks and final structure audit exit0; incremental output/import proof and diff check exit0.
Not verified: Live visual/browser/Lab behavior, paid provider message lengths or full suites. Model prose is never execution/permission/verdict evidence.
Report: docs/working/full-page-model-input-plan/reports/t1107-human-messages.md
Notes: Existing summary wire is preserved; no new model calls. Production frozen. Lead owns versions, baseline, shared docs and git integration.
