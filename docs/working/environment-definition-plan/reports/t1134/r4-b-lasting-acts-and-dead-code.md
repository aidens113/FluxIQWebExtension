# r4-b-lasting-acts-and-dead-code

## Outcome

Partial. Built and proven on the kiosk: a landed act on an environment's node is known again when its node moved. **Not live until two small wirings outside my paths go in** ("Exact changes"): the attempt's record is constructed in `answer-first/attempt/run-attempt.ts`, which I must not touch. The full view is removed.

## What changed and why

### 1. A landed act is known again (`AR` = `C/runtime/answer-first/act-record`)

Cause: a saved target `{ target: { attributes } }` was read as plain inputs, so place and box were part of the key; a target under another name or depth was too; an id under a name other than `target`/`handle` was an input as well.

- **`AR/targets/`** (new). `AutomationStudioAttemptActTargets` is the port an environment answers; `AutomationStudioAttemptActKnownTargets` is the record's collaborator. `new AutomationStudioAttemptActRecord({ targets })`. Without `targets` (the web) every key is made as before by `target-keys.ts`, unchanged but for one exported name; its tests run unchanged.
- **Digest alone was not enough**, so it is a comparator over digests. An act keeps a *form* (`entry.targets`: per target path, a digest per attribute; strict in `record-data.ts`, unioned in `seed.ts`). A call whose form the weights cannot tell from an act's also answers to that act's key, so all existing matching is untouched. No word of a view is persisted (tested).
- **`E/evidence/act-targets/`** (new; `environmentEvidenceRuntime(...).actTargets(scope)`). Evidence = weighted attributes as compared, without `path` and `bounds`, plus unweighted `idFrom`; a node with nothing else is told by its place. What an action `reads` and states are out. Same unless an exact or unweighted `idFrom` value on both sides differs, or the differing weight reaches `ambiguousWithin`, or what is shared is under `sameNodeAt`. An attribute on one side only says nothing (held).
- **Twins** (two "Add" in two rows, alike but for place) are told by: the row, when a read named the rows (the item sentence, now also asked before the press, or the row's own `rowNode`, read before or after the press); else the run's ids, where the acted id still names another node *and* its item is the one more like the item acted in (twins that swap places may swap ids, seen on the kiosk). Two acts never share an act id (`seed.ts` unions by id). Where nothing tells, the second is refused as done.
- **Rows**: `{ rowNode: { attributes } }` inside a row is read without its place, so a row whose node moved is the same row.
- **Second defect found and fixed**: an environment's lasting act that the model declared nothing for (`kiosk.pay`) was recorded `undeclared`: not begun before it was sent, and never refused in its attempt, so it could be made twice. The gate now adds the environment's own classes (`record.targets.consequencesOf`) before `admit`. Nothing changes without the port.

### 2. Dead code removed

`run-views.ts` `fullView`, the `"full"` showing (`types`, `encode`, `decode`), `showFull`, `renderEnvironmentView`'s `full`, and all that only it used: `extra`, `includeHidden`, `hidden` on entries, shapes and line text, `settled`/`hiddenBefore`/`hiddenAfter`/`full` in the plan, layout and fit. `full-view.test.ts` also proved that hidden nodes have ids, get no line and do not resolve: kept as `view/tests/hidden-nodes.test.ts`, with a new test that they never change the rest of the view or a range. `environments.md` corrected, and what makes an act the same is documented there.

`EnvironmentRunViews.standing` added (the node an id names now, whatever was shown of it).

### 3. Left for unit 2 (the web still declares them)

- `C/runtime/llm/view-channel/{tool,description,tool-id}.ts` and their barrel lines; `declaration.ts` `fullPage` and `budgetChars`; `parts.ts` if nothing else asks; `line.extra` in `line.ts`/`view-of.ts`; `binding.ts` `pageChannel` (`harness-options/binding.ts:227-239`, `:621`, `registry.ts:117,134,185-190,298`, `loop-configuration.ts:114-120`, `context-window.ts`, `decision-context/shown.ts`, `action-batch/run.ts:101`, `evidence-loop.ts:651`, `answer-first/attempt/round.ts:90`). Web side: `domain/src/runtime/llm-evidence/tools.ts:186-192`, `full-page/**`, `runtime-contract/runtime.ts:27`.
- G2 hooks no Core code asks of a binding: `observeResult`, `startState`, `classifyRefusal`, `rowContextKeys`, `stateDigestsOnCalls`, `captureStateDigest`, `clearedControlHandles`, `flowScriptExamples`, `flowScriptGuidance` (validated at bind, put in no request); their declarations in `harness-options/binding.ts`, `domain-instructions/{binding-check,binding-snapshot}.ts`; `E/evidence/evidence-runtime.ts` `captureStateDigest`; the web's `tools.ts:169,172,175,202,205,206,232,260,385`.
- Texts still naming `core.full_page`: `view-channel/{declaration,description,index,tool,tool-id}.ts`, `llm/index.ts:88`, `harness-options/binding.ts:235`, `registry.ts:185,279` (comments, with the web's declaration); **shown to a model:** `answer-first/completion/refused-words.ts:18,51` (and `looked-evidence.test.ts:114`), which tells it to call a tool that is not offered: drop that clause (a forbidden path). Test fixtures naming it as a call id (`tool-schema`, `answered-repeat`, `binding.test.ts:331`) replay old recordings or prove it is not offered: they stay.

## Exact changes needed outside my paths

1. `C/runtime/llm/harness-options/binding.ts`, in `AutomationStudioLlmEvidenceRuntimeBinding`: `/** What the domain says of the nodes a Flow's acts are on, so a lasting act is known again when its node moved (../../answer-first/act-record/targets/). */ actTargets?(scope: { projectId: string; flowId: string }): AutomationStudioAttemptActTargets;` with `import type { AutomationStudioAttemptActTargets } from "../../answer-first/act-record/targets/targets.ts"` (type only). Then drop `EnvironmentActTargetsHook` from `evidence-runtime.ts`.
2. `service/answer-first/attempt/run-attempt.ts:279`: `const targets = input.binding?.actTargets?.({ projectId, flowId });` and `...(targets ? { targets } : {})` in the record's options.
3. `service/runtime-session/graph-options.ts:92`: the same option, if this door is kept. **`carryActs` has no caller outside tests** (grep over `packages/fluxiq/src`), so a real run carries no act through it today; unit owner to decide.
4. `E/evidence/act-targets/` is a new directory no brief named as owned (the hook the brief allowed in `evidence-runtime.ts`, kept in its own files).
5. If the binding is copied field by field anywhere (`binding-snapshot.ts`, `runtimeBundles`), carry `actTargets`.

## Commands run and observed results

All through `heavy-slot.mjs run t1134-r4b`, one at a time.

- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/answer-first/act-record src/runtime/environment-nodes/view src/framework/environments/evidence` -> parallel 68 files, 642 passed; real-sql 1 file, 2 passed. After the last small edit (one line of `record.ts` put back as it was, one test added): `act-targets` and `act-record` -> 368 passed. An earlier run with `environments/views`, `answer-first/run-acts` and `foreseen-in-chain.test.ts` too: 764 and 2 passed (before the row-by-node tie).
- Seen failing without the change: with the record ignoring `targets`, 13 of the 15 tests of `act-targets.test.ts` then there fail. Sixteen more one-line mutations (ids, item, rows, forms, consequences, place as evidence, act ids, exact values, weights, row ties) each fail a test; four survived at first: tests were added for three that then failed them (and one more for the row tie), and the last was a redundant line, removed.
- `tsc --noEmit` -> one error, not mine: `environments/nodes/tests/record-output.test.ts(37,7)` TS2322 (r4-a). Not re-run after the last small edit.
- `node scripts/structure-audit.mjs` -> 3 FAIL, all r4-a's (`data/result/` naming, statement packing in `record-output.test.ts` and `data-end-to-end.test.ts`); none in my paths (`record.ts` 796 of 800 lines: the next addition there must split it).

## Not verified

- Nothing end to end through a real attempt (needs changes 1 and 2). The gate is driven as `call-chain.ts` drives it, over the kiosk's real evidence runtime.
- No browser, no provider. The web's tests outside Core were not run; its keys are covered by `act-record` unchanged.

## Open questions or limits

- A control the act itself renamed (other text, no exact attribute that agrees by enough weight) is another node across attempts. Within a run its id and, on replay, its step name still hold it.
- A saved Flow that presses two twins in two explicit steps, unbound to rows, has the second held on replay (the environment itself calls such a target ambiguous unless place decides). Documented: give the control an attribute, or bind it to its row.
- Twins that swap places, whose row words also changed so both rows match equally: held.
