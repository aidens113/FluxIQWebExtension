# W4b: environment actions through core.run_node (D2, D3, T2)

Worker: worker-heavy (Opus), task t1113, brief `briefs/phase1/w4b-run-node-actions.md`.
CORE = `C:/Users/osrs_/FluxStuff/fxwork/t1113/!FluxIQ`, FLUX = `CORE/packages/fluxiq/src`, E = `FLUX/framework/environments`.

## Outcome

**Done.** D2, D3 and T2 are applied inside E. All four acceptance checks were run:
- the tests pass;
- the typecheck has no error;
- the structure audit has no finding in E and the baseline did not grow; its one failure is another worker's file;
- the web-term grep is empty.

No change outside my paths was needed. `runtime/llm/**` and `draft-step.ts` are untouched, and so is `validation.ts`.

## How an action reaches core.run_node and the client

1. **What the binding declares.** `environmentEvidenceRuntime` (`E/evidence/evidence-runtime.ts`) sets:
   - `tools: [core.show_more]`
   - `runsNodes: { runnable: ["<id>.<action>", ...] }`, with no `initial` and no `arrival`.

   Core's `automationStudioHarnessOptionRegistry` (`runtime/llm/harness-options/binding.ts:633-639`) builds the model's own `core.run_node`. Its `node` enum is the registry's node ids intersected with `runnable`. Those ids are the native nodes W4 already registers, one per action.

   `core.show_more` remains the only tool with `initialObservation`. The loop takes the first such tool (`evidence-loop.ts:531`), so the opening view is unchanged.
2. **The model's call.** The call `{ node, parameters, consequences, write? }` reaches `executeTool` under `core.run_node`. `runEnvironmentNodeCall` (`E/evidence/run-node/node-call.ts`) routes it to one of three paths:
   - **Replay.** A value carrying `replay` goes to `replay-call.ts`.
   - **Refusal.** A node that is not `<id>.<action>` of this environment is refused as `environment.node_not_runnable`. A malformed `write` or `consequences` is refused as well. Nothing reaches the client in either case.
   - **Write or live.** `write: true` goes to `written-step.ts`. Anything else goes to `live-call.ts`.
3. **Live run (`live-call.ts`, W4's action-call moved and adapted).** Steps run in this order:
   1. `params.safeParse`.
   2. Exactly one client session.
   3. Each node-id parameter goes through `EnvironmentRunViews.resolve`. That refuses `unknown`, `gone` (stale or retired), `not_shown` and `action_not_offered` before dispatch.
   4. Permission is asked when the call has consequences. The consequences are the action's `lasting`, its per-call `lastingAct`, and what the model declared (`E/permission/call-consequences.ts`).
   5. `server.execute_action` is sent with the client's refs.

   A node parameter may be written as the bare id or as `{ "handle": "<id>" }`, the form Core's run_node description teaches (`call-input.ts`).
4. **The draft (`run-node/statement.ts`).** The statement is in Core's own shape:
   - `actionId`: `<id>.<action>`
   - `input`: `{ node, parameters with the shown ids, consequences }`
   - `ranWith`: `{ node, parameters with each target as its identity record, consequences }`

   The loop records the call's `toolId` as `core.run_node`, so `automationStudioFlowBootstrapDraftStepIsWritable` holds. `draft-step.ts` then writes `{ node: "<id>.<action>", entries: [target = identity record, consequences] }`. This is the property C1 lacked, and it is tested by calling `automationStudioFlowBootstrapDraftNodeStep` on the statement.

   `consequences` is written into both `input` and `ranWith`:
   - `draft-step.ts:250` reads `step.input.consequences`.
   - `replay/span.ts:433` reads `ranWith.consequences ?? input.consequences`.
5. **Written step (`written-step.ts`).**
   - Every parameter is held to the action's zod shape. A model binding (`$input`, `$row`, `$step`) counts as given.
   - Ids are resolved exactly as for a live call and frozen as identity records.
   - The answer is `core.run_node.written` with `draft.written: true`.
   - Nothing is sent and nobody is asked, matching the web's rule.
   - A node parameter that holds a binding is refused as `environment.target_unsaved`.
6. **Core's test replaying a drafted step (`replay-call.ts`).** The value is `{ ...ranWith, replay }`:
   - **`step`:** the saved targets are found in the newest view by identity, permission is asked if the step is lasting, and the call goes through W4's no-model dispatcher. The answer is `core.replay.replayed` or `core.replay.failed`.
   - **`verify`:** nothing is run. The answer is `verified` when every target is found, unambiguous and offering the action, and `failed` otherwise.
   - **`reset`:** the answer is `core.replay.reset_failed`. An environment has no way to put its client back, and the draft never states a `replay.from`.

   For this the call context now carries `dispatch`; the `EnvironmentDispatch` type was added in `dispatch/dispatcher.ts`.

## What was removed

- The per-action model tools `<id>.<action>`: `E/evidence/action-tools.ts` was deleted. `executeTool` answers any tool other than `core.show_more` and `core.run_node` with `environment.unknown_tool`.
- `E/evidence/action-call.ts`, replaced by `run-node/live-call.ts`. `show-more-call.ts` moved to `evidence/show-more/call.ts`, beside the new `show-more/tool.ts`.
- `environment.register.several_runtimes` and the loop over `runtimes`.
- The old `evidence/tests/action-call.test.ts`, replaced by `evidence/tests/evidence-runtime.test.ts`.

## D3

- `register-environment.ts` now calls `fluxiq.runtimeBundles.register({ runtime: environment.runtime, ... })` exactly once.
- `environment.runtime` is validated against `fluxNodeRuntimeSchema` (`invalid_runtime`).
- The fixture `tests/made-up-environment.ts` uses `runtime: KIOSK_RUNTIME`.
- `validation.ts` is untouched.

## T2

`E/permission/act-consequences.ts` now carries a **TEMPORARY COPY (t1113 decision T2)** comment. It names its replacement: the act-class to consequence table that t1114 exports from `framework/automation-service/service/fluxnode/index.ts`, which today is the table behind `fluxNodePermittedConsequences` in `caller-options.ts`.

**The lead deletes this file at integration**, and `environmentActConsequences` then reads that export.

## Other changes in E

- `evidence/system-instructions.ts` begins the environment's guidance with one generic line. It says the environment is acted on through library nodes named `<id>.<action>`, run with `core.run_node`, and that a node parameter takes its id as the view shows it. The version digest changes with it.
- Comment updates in `names/names.ts`.
- `kiosk-context.ts` now puts `dispatch` in the context.

`public/index.ts` needed no change, since the W4 export lines still hold.

## Tests (made-up kiosk data, no web term)

`evidence/tests/evidence-runtime.test.ts` has 13 tests:
- The binding offers `[core.show_more]` and `runsNodes.runnable`. Core's registry offers `core.run_node` with the enum `kiosk.pay/read/tap/type` and no per-action option.
- A shown id dispatches the client's ref. The draft's `ranWith` holds the identity record, never the id or the ref, and `automationStudioFlowBootstrapDraftNodeStep` writes it as a Flow step.
- `{ handle }` is accepted.
- These are refused before dispatch: unknown, stale (gone before it was shown again), retired (the node came back and the old id is still gone), not-offered, `invalid_params`, a node that is not runnable, and an old per-action tool id.
- The current ref is sent after the view moves.
- A lasting `pay` asks permission and does nothing when refused. A per-call `send` asks, a model-declared `create_new` asks, and an unreadable declaration is refused.
- The reply's view is rendered with the same ids.
- The written step returns the written code, holds identity records and a kept `$input` binding, sends nothing and asks nobody.
- Replay: `verify` returns `verified` with nothing sent. `step` after the target moved sends `r-send-moved` and returns `replayed`. `reset` returns `reset_failed`. A gone target returns `failed` with nothing sent.
- The plan parameters are made into identity records.

`register/tests/register-environment.test.ts` (real-sql) has 3 tests:
- The bundle shows `tools: ["core.show_more"]` and `runnable`, and `forRuntime(environment.runtime)` returns that bundle.
- The replay test now starts from the model's `core.run_node` call through the registered bundle over Core's real gateway. It takes the draft's `ranWith` target and the written step's node, moves the target, and runs `runRuntimeSession` with `adaptiveMode: "no_llm_intervention"` and `modelProvidersEnabled: false`.
- Exactly one send goes to `r-send-moved`, with no model.

"Recorded event maps to the right node" is covered by the existing `recording/tests/recording-mapper.test.ts`, which still passes.

## Web-only pieces of Core met (file:line)

- `FLUX/runtime/llm/node-tools/run/node.ts`: the `core.run_node` description is web-worded. This is model guidance an environment client also receives:
  - `:73-74`: "the handle the evidence printed". I accept `{ handle: id }` for this.
  - `:80`: "A page that needs a person ... never press, type into or reload a check".
  - `:83`: "make the page do what the instruction needs".
  - `:90`, `:170`: "press".
- `FLUX/runtime/llm/node-tools/parameters/refusal.ts:55`: "Nothing was done on the page." This is in Core's pre-send parameter refusal for every node.
- `FLUX/runtime/llm/node-tools/draft-step.ts:250`: the written `consequences` entry comes from `step.input`, not `ranWith`, so a domain must put its authoritative declaration into the draft's `input`. I did.
- `CORE/packages/contracts/src/environment-nodes/definition/action/type.ts:4`: the comment still says an action "becomes the model tool `<environment id>.<action name>`". That is stale under D2, and contracts is not my path.

## Commands run and observed results

All were run from the paths shown. pnpm was run as `pnpm.cmd`.

1. `cd CORE/packages/fluxiq && pnpm.cmd exec vitest run src/framework/environments`
   - **Baseline, before any edit:** "Test Files 6 failed (6)", with `EnvironmentDefinitionError: environment.invalid_runtime` from the fixture's `runtimes:`. That is the supervisor's contracts change.
   - **First run after the edits:** 1 failure, from my test using `registry.list(resolution)`, which filters out mutating options. I switched to `registry.get`.
   - **Final:** "Test Files 6 passed (6)", "Tests 30 passed (30)". The real-sql replay test took 5894 ms.
2. `cd CORE && pnpm.cmd --filter fluxiq check`
   - **First run:** exit 2 with one error, `register-environment.test.ts(109,210) TS2322 string | undefined`. Fixed.
   - **Second run:** exit 0, but the cache reported `"build-cache":"reuse" ... "inputs and outputs match the stamp"`, so I also ran tsc directly.
   - **Direct tsc:** `node --max-old-space-size=4096 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` gave exit 0 with 0 `error TS`.
3. `cd CORE && node scripts/structure-audit.mjs`
   - Exit 1, "structure-audit: 1 violation(s) across 1 rule(s)". The violation is outside my paths, reported verbatim:
     `FAIL [as-never] packages/fluxiq/src/platform/panel/host-modules/tests/zz-w7-attach-probe.test.ts: 1 'as never' cast, at line 23.` This is W7's file.
   - No finding names `framework/environments/`.
   - `git diff --stat -- .structure-baseline.json` printed nothing, so there is no baseline growth.
4. `grep -rniwE "pages?|sites?|urls?|dom|selectors?|click(s|ed|ing)?|browsers?|tabs?|scroll(s|ed|ing)?|elements?|xpath" E` printed nothing (exit 1).

## Not verified

- **A model-driven build end to end.** No scripted-model build was run through Core's evidence loop, so these were never exercised in the real loop: the draft assembly into a stored Flow, the judged whole run, and later attempts with no model calls. W5 owns that proof.
- **A from-start test.** I did not check whether Core's whole-Flow test (`core.run_flow` forward run, or a dry run) needs a `reset` for a draft that declares no `replay.from`. Environments answer `reset_failed`, so a test that insists on a reset would fail. Starting from where the client stands is the expected path, but I have not proven it.
- **How Core's runtime gates a saved node whose step carries a `consequences` entry.** In the real-sql replay, the Flow node held only `target`, as before.
- **A list read over rows.** A node parameter bound to `$row` is refused for now.

## Open questions or contradictions found

- The `core.run_node` description and the parameter refusal are web-worded (listed above). An environment's model is told about pages, presses and handles. Generic wording belongs in `runtime/llm/**`, which is the lead's call.
- The contracts comment `action/type.ts:4` should be updated to "becomes the native node `<id>.<action>` run through core.run_node".
- T2: the lead deletes `E/permission/act-consequences.ts` at integration, once t1114's export lands.

## Return contract

```text
Outcome: Done
Changed: E/evidence/{evidence-runtime.ts,index.ts,call-context.ts,system-instructions.ts}; E/evidence/run-node/{call-input,call-scope,index,live-call,node-call,replay-call,statement,written-step}.ts (new); E/evidence/show-more/{call,tool,index}.ts (call moved from show-more-call.ts); deleted E/evidence/{action-tools.ts,action-call.ts,tests/action-call.test.ts}; E/evidence/tests/evidence-runtime.test.ts (new); E/permission/{act-consequences.ts (T2 comment),call-consequences.ts (new),index.ts}; E/dispatch/dispatcher.ts (EnvironmentDispatch type); E/register/register-environment.ts (D3); E/register/tests/register-environment.test.ts; E/names/names.ts (comments); E/tests/{made-up-environment.ts,kiosk-context.ts}
Validation: `pnpm.cmd exec vitest run src/framework/environments` -> 6 files, 30 tests passed; `pnpm.cmd --filter fluxiq check` -> exit 0 (cache reuse) and direct tsc exit 0, 0 errors; `node scripts/structure-audit.mjs` -> 1 violation, outside my paths (W7 zz-w7-attach-probe.test.ts as-never), none in E, baseline diff empty; web-term grep -> no output
Not verified: model-driven build end to end (W5); whether a from-start test needs a reset (environments answer reset_failed); runtime gating of a step's consequences entry; $row-bound node parameters
Report: DS/docs/working/environment-definition-plan/reports/phase1/w4b-run-node-actions.md
Notes: Actions are runsNodes.runnable, run via Core's core.run_node; drafts are written as Flow steps by draft-step.ts unchanged. Written and replay (step/verify) go the same path.
T2: the lead deletes E/permission/act-consequences.ts at integration (replaced by t1114's fluxnode/index.ts export).
Web-worded core.run_node description (run/node.ts:73-90) and parameters/refusal.ts:55 reach environment models; the fix belongs in runtime/llm and is the lead's call.
```
