# t1144 sub-supervisor: replay, waiting and words

## Outcome

Partial. Every defect in the brief is fixed in source with a test, or a baseline run showed it already gone. The lead's first priority, the completion dead end, is also fixed with tests (worker G).

Not done, because the lead stopped new work (usage nearly out):
- the lead's item 1: a check that fails the build on a web word in model-facing text, and the leftover words;
- the build;
- the harness rows after the fixes, and `--all`;
- both structure audits.

Everything is left uncommitted in the tree for the lead.

## Defects

| Defect | State | Where and proof |
| --- | --- | --- |
| Completion dead end and extra declaration calls (lead item 2) | fixed | The complete decision carries `processing` (required while undeclared, optional once held). Core applies it with the tool's own call before the completion check. `core.set_result_processing` stays for use mid-run. Tests: `fluxnode/tests/declare-in-complete.test.ts` covers (a) action-only accepted on one completion, (b) a run in the wrap-up while undeclared finishes, (d) an invalid declaration is refused with the tool's reason. `runtime/llm/tests/completion-processing.test.ts` covers (c) the schema. A mutation that never applies the declaration fails (a), (b) and (d). Report `t1144/g-declare-in-complete.md`. |
| WD-1 | fixed | Root cause: binding by equality rewrote a saved target's identity record. The equality pass is removed (`flow-run/input-bound-steps.ts` deleted, worker D). Worker A's earlier identity-record guard went with that file. Baseline `runs/t1144-base-wd1` showed it (3 pending). Harness not re-run. |
| WD-3 | fixed | No binding comes from equality any more. Bindings come only from the forms the model writes (`$input`, `$step`, `$row`), resolved before a run-now call and kept on the step (`runtime/flow-authoring/draft/run-now-bindings.ts`, `runtime/llm/evidence-loop/bound-record.ts`). The model is shown input names in a `core.inputs` entry (`answer-first/attempt/inputs-entry.ts`). Tests: `attempt/tests/caller-replay.test.ts`; mutations M1 to M5 in `t1144/d-provenance.md`. Baseline showed it. Harness not re-run. |
| WD-4 | fixed | `$step` in a run-now call now resolves to an earlier step's answer, a list row included (`"0.code"`). Test: `runtime/llm/tests/run-now-bindings-loop.test.ts`. The baseline `commands/find-take-asked` passed because its plan had been mended. The new harness task `commands.find-take-copied` reproduces the original chain; it has not been run. |
| WE-4 | fixed | `engine/automation/node-execution/recorded-effect.ts`: a step whose binding resolved to a value other than the recorded one is not judged `effect_not_seen` (`bound-values-differ.ts`). Test: `recorded-effect.test.ts`, with mutation (worker A). Baseline showed it. Harness not re-run. |
| WE-5 | fixed | Core's English reader (`answerability/instruction-ask.ts`, `check.ts` and the rest) is deleted (worker C). Its dead `answerability` plumbing is removed (worker C2). I removed the last caller in `fluxnode/run-context/attempt-request.ts` and updated its tests. Tests: `result-feed/tests/action-only-with-row-words.test.ts`, `completion/tests/rows-asked-by-declaration.test.ts`. A new harness task, `records.pause-owing-records` (plural row words), has not been run. |
| WD-2 | fixed | `bootstrap/plan/required-terms.ts` and the pre-model refusal are deleted. Test: `flow-bootstrap-commands/tests/generation-context.test.ts`. Baseline showed it (1 pending). Harness not re-run. |
| WE-7 | fixed in the named places, sweep partial | Worker C fixed `round-note.ts` and `stop-observed.ts`. Worker E then swept `runtime/llm`, `runtime/answer-first` (guidance is now `answer-first.6` after G) and `service/answer-first`. Leftovers E listed: `scope.sites` messages, the list-coverage words in `result/*` and `result-feed/*`, "address" in `provider-task/request-messages.ts`, and `ui/activity-action/refusal-words.ts`. The lead also saw "Nothing was done on the page" in a parameters refusal. The lead's check test is not written. |
| WF-3 | fixed | Root cause: `runtime/action-permission-requests/gate.ts` `checkFor` read the instruction before consulting a held answer. Test: `held-answer-no-read.test.ts`, with mutation (worker C). Harness not re-run. |
| WF-9 | fixed | A stop after a person's no now says so (`chat-permission/declined-words.ts`, `start.ts`, `attempt/state.ts`, `run-attempt.ts`, `offline-engine/after-draft.ts`). Tests with mutation (worker B). Harness not re-run. |
| WF-1 | gone | Baseline `runs/t1144-base-wf1`: `waiting_for_person`, reason client, handle, 0 calls; 7 of 7 rows passed. t1138 fixed it. Pending markers removed. |
| WF-4 | gone | Baseline `runs/t1144-base-wfpq`: unanswered ends `waiting_for_person` with a handle and 0 calls, and carrying on achieves. t1131 finding 16 fixed it. Pending markers removed. |
| WF-12 | Core part gone; situation rewritten, not run | Baseline: the replay ends `waiting_for_person`/client with 0 calls and no exploration (worker B). I rewrote runs 2 and 3 of `situations/client-gone-mid-run.mjs`: a parked replay is carried on with its handle; the rows expect achieved, replayed, 0 calls, each act once. Run 2 (away after an act) is marked pending on WF-14, which is not ours. |

Other fixes:
- A regression from removing the answerability fact, which broke the repeat-guard test, is fixed (worker F). A refused completion lost the implicit `transition` marker, so it was never caught as a repeat. I made that marker explicit: `unusable(step, issueCodes, refused: "completion" | "decision")` in `runtime/llm/evidence-loop.ts` and `decision-handlers/{types,completion}.ts`.
- Architecture docs are updated for the removed word reader and the run-now bindings: `docs/architecture/automation-studio/{llm-flow-bootstrap,flow-authoring}.md`.

## Workers

All workers ran on Sonnet except D (Opus, an escalation). Reports are in `reports/t1144/<label>.md`.

- **a-binding.** WD-1 and WE-4 fixed. WD-3 and WD-4 were not fixed: there was no provenance to bind from. I verified by reading both diffs; the tests ran in my broad vitest run.
- **b-waiting.** WF-9 fixed. Showed that WF-1, WF-4 and the Core part of WF-12 were already gone. I verified this against the baseline runs.
- **c-words.** WD-2, WE-5, WE-7 (named places) and WF-3 fixed. It left one broken caller (`attempt-request.ts`); I fixed it.
- **c2-answerability.** Removed the dead answerability fact. This caused the repeat-guard regression, found by F.
- **d-provenance** (Opus, escalated from a-binding with its report attached). WD-3 and WD-4 fixed by binding from what the model wrote, never by equality. It updated every world's simulated plan to `$input`.
- **e-neutral-words.** Swept web words; updated pins, snapshots and about 25 tests.
- **f-repeat-guard.** Found the regression by bisect and fixed it.
- **g-declare-in-complete.** Fixed the completion dead end.

## Commands and observed results

- Baseline before any edit, `scratchpad/baseline.sh t1144-base` (each run through the heavy gate):
  - wd1: 1 passed, 3 pending.
  - wd3: 1 passed, 3 pending.
  - wd2: 1 pending.
  - wd4: 4 passed.
  - we4: 1 passed, 1 pending.
  - we7: 7 passed.
  - wf1: 7 passed.
  - wf12: 4 passed, 3 pending.
  - wfpq: 12 passed, 2 pending.
- Full fluxiq `tsc --noEmit` after workers A to D, through the gate: 0 errors. This was before the lead's stop on package typechecks.
- `vitest-groups --groups=parallel` over the changed directories (components/automation, node-execution, service/answer-first, flow-bootstrap-commands, service/fluxnode, action-permission-requests, runtime/answer-first, flow-authoring, runtime/llm): 787 files passed, 7 tests failed. The failures, and what closed each:
  - repeat-guard: fixed by F, then the explicit marker.
  - Three system-prompt pins and two default-wording snapshots: re-pinned by E and G after reading the diffs.
  - `attempt-store/tests/store.test.ts`: a 15 s timeout under load; it passed in E's later run.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1144/!FluxIQ` -> "218 file(s) in 1 project(s), 0 error(s), 26.5 s". This was after G and after my explicit-marker edit.
- Targeted vitest, through the gate (declare-in-complete, completion-processing, repeat-guard, unusable-decision, decision-handlers, system-prompt, default-wording, guidance, result-processing, result-feed):
  - parallel: 57 files, 417 tests passed.
  - real-sql: 4 files, 13 tests passed.

## Not verified

- No package build. Every harness row after the fixes is unverified. That includes WD-1, WD-3, WD-4 (`find-take-copied`), WE-4, WE-5 (`pause-owing-records`), WF-3, WF-9, WF-12 (the rewritten situation) and the WE-7 words in a real request. `--all` was not run.
- Both structure audits were not run. D added an import from the answer-first service into `framework/environments/targets`.
- The web-word build check (lead item 1) and the leftover words listed above.
- Live behaviour of the new `core.inputs` entry and of `processing` on a completion.

## Open questions for the lead

1. **The model is now shown the input names and must write `{"$input": name}`** (D's design). A literal stays a literal. A live run should confirm Claude writes the forms. Without them a replay keeps the first run's values.
2. **`$step` in a run-now call resolves only against steps of the same round.** An earlier round's step is refused `unresolved`.
3. **A secret can now travel by `$input` in a run-now call.** The WD-6 owner should confirm that the host and trace screen it as they do for replayed secrets.
4. **`answerability/instruction-columns.ts` still parses "columns" from the person's sentence.** It is an English word reader, used by authoring, the judge and the result columns. I recommend removing it as its own unit.
5. **WF-12 parks with a handle rather than waiting in place.** This follows the t1138 model. A carried-on run that made acts before it parked meets WF-14.
6. **The system-prompt pins moved for `flow_bootstrap_recordings`, `runtime_patch_proposal_explored` and both `loop_verification` cases.** E's neutral wording caused this; it is expected but unreviewed by me line by line.
7. **t1146 and t1147 on dev touch `runtime/llm/node-tools/run/flow-part.ts`, `runtime/llm/tests/evidence-loop.test.ts` and `evidence-loop-tool-failure.test.ts`.** E and D edited the two tests too. Merge carefully.
