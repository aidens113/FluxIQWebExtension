# c1: environment guards on the merged tree (t1114 phase B2)

## Outcome

Done. All three items are in place. Core `tsc` is clean across the whole package. All 19 files (89 tests) in
`src/framework/environments` pass. The structure audit reports nothing in my files.

## What the model is shown on repair (file and function)

A repair, or any later attempt, no longer reads a saved Flow document back into a draft, so no read-back function
exists any more. It takes the saved steps straight from the task memory, as `AutomationStudioFlowDraftStep[]`. The live
path, which FluxNode runs take too:

1. `answer-first/task-memory/`: `AutomationStudioAnswerFirstTaskMemoryStore.get` returns the task's `best:
   AutomationStudioAnswerFirstSavedFlow`, whose `steps` are draft steps. FluxNode `importFlow` writes the same record
   through `pins.learn`: `fluxnode/flow-import/imported-steps.ts` copies the export's `flow.saved.steps` as they are.
2. `answer-first/route/route.ts`: `automationStudioAnswerFirstRoute` returns `use` or `repair`, each carrying
   `saved.steps`. `answer-first/attempt/opening.ts` (`routeOf`, `stepsOf`) turns them into the attempt's `steps`.
3. `answer-first/attempt/round.ts`: the round passes them to the evidence loop as `draft.seed`, with `draft.carried`.
4. `runtime/llm/evidence-loop.ts`: the loop seeds `draftSteps` (`automationStudioLlmEvidenceLoopSeedSteps`), and
   `runtime/llm/decision-context/shown.ts` (`automationStudioLlmDecisionContextShown`) renders them with
   `automationStudioFlowDraftEntry` as the `core.flow_draft` entry every decision is shown. Each step shows its `input`,
   with `does`/`control` words. `ranWith` is never shown.
5. The provider the service resolves applies the domain's `projectForModel` to every request
   (`runtime/llm/domain-instructions/resolver.ts`). The suite's last test already covers this.

Worth knowing: on the ordinary build path the model writes a handle into `input`, and the record Core resolved is in
`ranWith`, which the draft entry never shows. A whole record reaches `input` when a step's input names one, for example
the steps of an imported Flow, which are taken as given. The guard covers that case.

## What changed and why

- `framework/environments/evidence/tests/model-projection.test.ts`, first case. The guard now walks the live path above
  instead of the deleted `automationStudioFlowDraftSeedFromFlow`:
  - it saves a carried `kiosk.pay` step (`f1`, input and ranWith holding a record with undeclared values) as `best` in a
    real `AutomationStudioAnswerFirstTaskMemoryStore` (in memory), then reads it back with `get`;
  - it routes it with `automationStudioAnswerFirstRoute` (assembly refused, so the route is `repair`);
  - it runs the real `runAutomationStudioLlmEvidenceLoop` seeded with `route.saved.steps` (`draft.seed`, `draft.carried`)
    and records what the first decision is shown, then aborts;
  - it asserts that the unprojected `core.flow_draft` entry holds the hidden values, that the projected request holds none
    and keeps only `role` and `text`, and that the saved steps still hold the whole record.

  Other cases are unchanged. The test defines a local `ShownEntry` type because the `runtime/llm` barrel does not export
  `AutomationStudioLlmEvidenceEntry`.
- `framework/environments/register/tests/register-environment.test.ts`, third case. It now runs through the FluxNode
  service (`fluxiq.programs.fluxNodes`) instead of `runRuntimeSession`, and keeps what it proves:
  - the step the model's `core.run_node` call drafted (Send, saved by identity with no handle) is written into a FluxNode
    export (spec `kiosk.tap-send`, runtime `kiosk`, `scope.acts: ["send"]`, `judge: "off"`) and imported with
    `importFlow`;
  - Send moves (new ref and area), and a `start` by name is read to `ended`;
  - it asserts `status: "achieved"`, `path: "replayed"`, `cost.calls: 0`, the imported flowId, that the provider was
    asked no decision, and the same single `kiosk.tap` send to `r-send-moved` as before.

  A scripted provider is bound with `bindLlmExecutionProvider`, the same way `framework/tests/kiosk-fluxnode-lane.ts`
  binds one. Without it, a FluxNode run on an instance with no model ends `waiting_for_person`/`setup` before it routes,
  even when it only needs a replay (observed, see below). The provider answers only the instruction-authority read and
  throws on anything else. Small helpers `OWNER` and `runToEnd` were added to the file. The unused `AutomationStudioFlowDocument`
  import was removed.
- `framework/environments/permission/act-consequences.ts` (hand-over T2). I deleted the private `CONSEQUENCES` copy.
  `environmentActConsequences` now reads `FLUXNODE_ACT_CONSEQUENCES`, imported from the barrel
  `framework/automation-service/service/fluxnode/index.ts`. Its behaviour is unchanged: `Object.hasOwn` guard, the throw
  `EnvironmentInvalidLastingActError` on an unknown class, and order through `automationStudioConsequencesInOrder`. The
  barrel import creates no cycle and breaks no boundary (audit runs below), so I moved no file and did not touch
  `service/fluxnode/act-consequences.ts`.

## Commands run and observed results

- `node scripts/structure-audit.mjs` at the Core root, before my changes: `3 violation(s) across 3 rule(s)`. They were in
  `automation-service/public/index.ts` (as-never), `programs/_shared/runtime.ts` (imports) and
  `fluxnode/runtime-view/tests/environment-scope-binding.test.ts` (statement-packing). None were mine.
- `node scripts/structure-audit.mjs --rule import-cycles` after the barrel import: `structure-audit: passed (0 warning(s),
  173 baselined).` Also `--rule module-reach`: passed. `--rule restricted-references`: passed. `--rule imports`: only the
  `programs/_shared/runtime.ts` finding.
- First `tsc` run (mid-work) showed my own errors only: a missing `disposition`, the unexported evidence-entry type, and
  then a required `effect`. Each was fixed. No error appeared outside my files. The two original errors (the deleted
  `automationStudioFlowDraftSeedFromFlow` and the removed `runRuntimeSession`) are gone.
- An intermediate run of the register test without a bound provider failed with result `status: "waiting_for_person"`,
  `waitingReason: "setup"`, `waitingFor: "No model is available for this. Add or unlock a model key in FluxIQ's settings,
  then ask again."`, offline note "The run did not start an attempt". Before `disposition: "kept"` was added, the import
  was refused `import_flow.no_steps`.
- Final `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p .` in `packages/fluxiq`: no output,
  `tsc exit 0`.
- `npx vitest run src/framework/environments` in `packages/fluxiq` (before the last one-line `effect` type fix):
  `Test Files 19 passed (19)`, `Tests 89 passed (89)`.
- After the `effect` fix, `npx vitest run src/framework/environments/register`: `Test Files 1 passed (1)`, `Tests 4 passed
  (4)`.
- Final `node scripts/structure-audit.mjs` at the Core root: `3 violation(s) across 2 rule(s)`. They were in
  `programs/_shared/runtime.ts` (imports), `fluxnode/carry-on/tests/resume-carry-on.test.ts:121` (statement-packing) and
  `fluxnode/runtime-view/tests/environment-scope-binding.test.ts:51` (statement-packing). All are outside my files and
  belong to other workers. A grep of the audit output finds no line naming `environments/permission`,
  `model-projection` or `register-environment`.

## Not verified

- After the last edit, which only added `effect: ran.draft!.effect ?? "mutate"` to one object literal, I re-ran only
  `src/framework/environments/register`, not the whole `src/framework/environments` directory. Every file of that
  directory passed on the run just before.
- The guard runs the real evidence loop, but not a whole Answer First round (`answer-first/attempt/round.ts`, which I must
  not touch). The round's own `draft.seed: run.steps` wiring is read from the source, not executed by this test.
- I ran no live browser or Lab run (none is called for).

## Open questions or contradictions found

- A FluxNode run with no model configured ends `waiting_for_person`/`setup` before routing, even when the task has a
  saved Flow that would replay with no model call. A pure replay therefore needs a configured model key. Whether that is
  intended is for the lead (owners: `service/fluxnode/**` and `answer-first/**`). I did not change it. The test binds a
  provider that is never asked to decide.
- On the ordinary path, the draft shows the model's own handle-bearing `input`. Hidden attribute values reach the draft
  only through a step whose `input` names a record (an imported Flow's steps are taken as given). That is the case the
  guard now pins.

Outcome: Done
Changed: packages/fluxiq/src/framework/environments/evidence/tests/model-projection.test.ts, packages/fluxiq/src/framework/environments/register/tests/register-environment.test.ts, packages/fluxiq/src/framework/environments/permission/act-consequences.ts
Validation: `tsc --noEmit -p .` -> exit 0, no errors; `npx vitest run src/framework/environments` -> 19 files / 89 tests passed; `node scripts/structure-audit.mjs` -> 3 violations, none in my files
Not verified: whole environments dir not re-run after the final one-line type fix (register dir re-run, 4/4); a full Answer First round not executed by the guard
Report: C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/c1-environment-guards.md
Notes: FluxNode runs with no model wait for setup even for a pure replay; test binds a never-asked provider.
