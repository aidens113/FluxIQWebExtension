# r2-b-node-params: nested node ids and `$row` node parameters (G5)

Paths: `K/`, `C/`, `E/` as in `_common.md`.

## Outcome

Done in the owned paths. Two follow-ups outside them matter before the web uses this (see "Changes needed outside my paths", 1 and 2). Until they land the behaviour is safe, not wrong, except the recording one (2), which no environment can reach yet because none declares a nested node id.

## What changed and why

**Nested ids (contracts).** `environmentActionNodeParams` now answers paths: `target`, `next.control`, `columns.*.node`, `rows.*`. `environmentNodeParamSites(action, params)` (new, `K/.../definition/params/`) gives the concrete places in one call (`columns.0.node`) with their values, and marks `above` a value standing where a list or object of ids belongs (one binding for a whole list). `environmentParamAt` and `environmentParamsWith` read and replace by path. The model's input schema takes ids at any depth, in lists too; a name with `.`, `*` or nothing on the way to an id is refused at definition.

**Nested ids (Core).** Live call, written step, plan, replay, dispatcher, saved parameters, approval after a permission wait and `call.nodes` are all by path. `resolveTargets` is `E/evidence/run-node/resolve-targets.ts` (its changed-node refusal, which `live-call.ts` also uses, is `changed-refusal.ts` beside it). In `live-call.ts` I also replaced the five lines that put refs at top-level names by `environmentCommandParameters` and one `params[name]` by `environmentParamAt`: without them a nested id would have been sent to the client. Nothing else there changed.

**`$row` targets.**
- A row's node is `{ rowNode: { attributes } }` (`environmentRowNode`, `E/targets/row/node.ts`, the only writer), never the bare `{ attributes }`. Secret attributes are dropped; an unreadable `secret` drops all. The dispatcher writes it from a client's data (`environmentDataWithRowNodes`), after screening everything else; an item that is itself a node becomes a row of its shown attributes with the node under `node`. r2-c and r2-d already use the writer and reader (I told r2-d the shape).
- Why a separate shape: the dispatcher takes a bare record as "what the step was saved on", whose consequences were asked at saving. A row's bare record would have covered itself, so a For Each over rows would have pressed a "Send" nobody was asked about (the test `stops before a row whose node would do something lasting` covers it).
- A node parameter accepts exactly a row field with no fallback (`environmentRowBinding`), written `{"$row": f}` or stored `{"$state": {"path": "item.f"}}`, and is saved in the stored form. `$input`, `$step`, fallbacks, whole lists bound, `item.x.rowNode` and records are refused: each could hold a node the model wrote out.
- Found again only among nodes whose `idFrom` values all equal the record's and which the environment does not tell apart from it, then by score. Otherwise it is gone (`environment.target_not_found`); the ordinary matcher would take the next most alike row (test shows it does).
- Permission. Step time (written and planned): the action's own class, the model's declared classes, and `lastingAct` where it can answer without the target (`environmentStepConsequences`). Plan time now also asks for declared classes, which it used to ignore. Draft test: each pass asks the gate by the node found, before the act. Saved run: a row target counts only the action's own class, so any more is refused before anything is sent.

**Decision on `amendment/edits` for a press.** A control the step holds as what the host found (shown as an id or `{handle}`, ran as an object: `amendment/held-control.ts`) may be bound to `{"$row": f}` and to nothing else: not `$input` or `$step`, not inside the record, not in a list above it. Reason: the row's node is the one target a repeat can vary, and every other form lets the model write a target out. Before this, `bind` accepted `$input` with a written-out record as the test value, and Core's draft test would have acted on it (red run below). A control absent from what the step ran with (the web today) is refused exactly as before. The edit schema says "never bound, except to {"$row": <field>} where that field of the row is a node"; the pinned sentence is kept.

**Two existing defects found and fixed in owned files.**
- `written-step.ts` refused every bound value Core sends (`{"$state": ...}`, the only form that reaches it, since Core translates first). It now accepts bindings at any depth.
- The dispatcher's non-retryable refusals carried `certainNoEffect`, which `parseAutomationStudioFailureRecord` allows only on retryable records, so the whole record was dropped and the engine lost the cause (`permission_not_recorded`, changed target, and so on). It is now on retryable refusals only.

## Commands run and observed results

Red first: new tests before the code, 40 failed (`targets`, `dispatch`, `run-node`); `held-control.test.ts`: 4 failed, 2 passed; contracts `action.test.ts`: 5 failed.

- contracts `npx vitest run src/environment-nodes/definition` -> 4 files, 21 passed. `tsc --noEmit` in contracts, at that time -> no output. `src/environment-nodes` (whole): run once before the two barrel edits landed, 4 failed in my file, 61 passed elsewhere; not re-run whole.
- fluxiq `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/framework/environments src/runtime/flow-authoring/draft src/runtime/llm/evidence-loop/tests/authored-draft.test.ts src/runtime/llm/tests/draft-amendment-feedback.test.ts src/runtime/llm/decision-handlers/tests/refusal-way-out.test.ts src/framework/tests/environment-fluxnode-parity.test.ts` -> parallel 826 passed, 5 failed, none in my paths (`data/read`, `data/result`: /9137/ matches a row number among 10,000, and `keptValues`; `views/tests/zz-r2c-before`, `offline/tests/zz-old`: other workers' scratch); real-sql 16 passed (the FluxNode parity and offline engine files whole), 1 failed: `register-environment.test.ts` "replays the step ... by identity" timed out at 60 s. See the re-run below.
- Re-run after moving the row files into `E/targets/row/` (the audit's naming rule): `targets`, `dispatch`, `evidence/run-node`, `host-runtime`, `data` -> 136 passed, 3 failed (the same `data` ones); `register-environment.test.ts` timed out again at 60 s in that run. Alone, with `--testTimeout=900000`: `replays the step ...` -> 1 passed, 54.8 s. The machine had 230 MB free memory and several tsc and vitest runs at once, so I read the timeout as load, not a hang; I did not measure it on an idle machine or without r2-c's host runtime, which the same test now goes through.
- `node scripts/structure-audit.mjs` -> 6 violations, none in my paths (`data/result`, `offline/tests`, `client-gateway/trace-state/tests`).
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit` in fluxiq, after the last edit -> 2 errors, none mine: `contracts/.../definition/trace/type.ts(3,38)` cannot find `../view.ts` (r2-e), `register/tests/host-runtime.test.ts(44,187)` (r2-c).

## Changes needed outside my paths

1. **Declared classes on a saved run.** A saved step bound to row nodes that the environment classes per call ("Send") is refused even when the person permitted it, because the dispatcher is never told the step's declared classes. Exact change: `importer-sdk.ts` `host` gains `declaredConsequences?: string[]`; `native-node-runtime.ts` `execute` sets it from `node.metadata[AUTOMATION_STUDIO_DECLARED_CONSEQUENCES_METADATA_KEY]`; `E/nodes/runtime.ts` `dispatching` adds `metadata: { declaredConsequences }` to the effect payload (io-policy already carries it to the command); `E/adapter/runtime-adapter.ts` and `E/domain/domain-io.ts` pass `consequences` to `dispatch` when that metadata is a list of Core's classes. It also closes an older gap: a value bound to `$row` or `$input` that `lastingAct` reads is judged against itself at run time.
2. **`E/recording/recorded-act.ts`**: read nodes by `environmentNodeParamSites(action, mapped.params)` (refuse a site that is `above` or not a node) and withhold values beside nested secret targets: `withheldIntoSecret` must be given `environmentParamsWith(parameters, <each site path -> undefined>)` to decide which top-level values are typed ones. Today a nested node in a recorded act is left out of the saved step, and a value typed into a nested secret target would be kept. **Do this before any environment declares a nested id.**
3. `E/evidence/run-node/call-input.ts`: accept `{ "handle": "<id>" }` at nested sites too (bare ids work now).
4. `E/nodes/definition.ts`: a data action needs an output `{ id: "rows", valueType: "array", role: "data", resultPath: "data" }` (the path r2-d's result has), and replay answers must carry `outputs: { rows }`, or no drafted repeat can walk an environment's read. In my For Each test the read's port is supplied by the test.
5. `environmentDataWithRowNodes` in the dispatcher gives way to `E/data` when that is hooked up: never run both (a `{ rowNode }` passed through it again is wrapped twice and refused).
6. Wording that still says a control is "never bound" without the exception: `C/runtime/llm/draft-amendment-feedback/{refusal-reasons,way-out}.ts`, `evidence-loop-decision.ts` instruction, `docs/architecture/automation-studio/flow-authoring.md:308`; and `docs/architecture/environments.md:364` ("at the top level or below it").
7. `client-gateway-websocket/.../command/refs.ts`: optional. Nested refs reach `perform` inside `params`, as the schema has them; only top-level ones are in `refs`.

## Not verified

- A For Each drafted by a model and saved end to end through a FluxNode (needs 4). The For Each is proven with Core's real engine, For Each and binding resolver over the environment's dispatcher.
- A row-bound lasting act permitted on a saved run (needs 1).
- The kiosk's client package with nested refs; offline engine with row nodes.
- `lastingAct` reading `call.params` of a row-bound step sees the record in place of the id, as it already does for saved steps.

## Open questions or contradictions found

- The brief says "every reader" handles paths, but three readers are outside the owned list (2, 3, 7). I stated them instead of editing.
- A row whose `idFrom` text changes between read and act (a counter in its label) reads as gone; r2-c's re-read is what brings a fresh record.
