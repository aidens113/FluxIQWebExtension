# Brief r3-a (worker-heavy): finish data reads; declared classes and nested sites in the remaining readers
Read `_common.md`, `_common3.md`. r2-d (`briefs/t1134/r2-d-data-reads.md`) was cut off without a report; its code in `E/data/**` and `K/environment-nodes/data/**` is nearly done. Read it, finish it, do not rewrite it.

**Do**
1. Three failing tests (`vitest ... src/framework/environments/data`): `data/result/tests/result.test.ts:55` (a capture-chunks assertion on an unexpected string), `:140` (`keptValues`), `data/read/tests/read.test.ts` (`/9137/` matching a row number). Decide which side is wrong, test or code, at its root; a hidden or secret column (`staff`, `gate`) must never reach the model or be in what the model reads (the capture keeps unnamed columns, the model view does not). Clear the two audit violations (`as-never`, `imports`) in the result test. State the exact call `live-call.ts` and `replay-call.ts` make.
2. `E/nodes/definition.ts`: a data action's output port `{ id: "rows", valueType: "array", role: "data", resultPath: "data" }` so a drafted repeat walks an environment's read; dispatcher: `environmentDataWithRowNodes` gives way to `E/data` (never both; `reports/t1134/r2-b-node-params.md` items 4 and 5).
3. Declared classes on a saved run (r2-b item 1, exact lines there): `importer-sdk.ts`, `native-node-runtime.ts`, `E/nodes/runtime.ts`, `E/adapter/runtime-adapter.ts`, `E/domain/domain-io.ts`. Permission fails closed: a step the person permitted runs, an undeclared class refuses. Tests both ways.
4. `E/recording/recorded-act.ts` by node sites (r2-b item 2) and `E/evidence/run-node/call-input.ts` nested `{handle}` (item 3). A value typed into a nested secret target is never kept.
5. Texts: r2-b item 6 (`refusal-reasons.ts`, `way-out.ts`, `evidence-loop-decision.ts`, `flow-authoring.md:308`, `environments.md:364`).

**Owned.** `E/data/**`, `K/environment-nodes/data/**`, `E/{nodes,adapter,domain,recording}/**`, `E/dispatch/**`, `E/evidence/run-node/call-input.ts`, `importer-sdk.ts`, `native-node-runtime.ts`, the item 5 texts; their tests.
**Must not touch.** `E/evidence/run-node/{live-call,replay-call,statement,resolve-targets,written-step}.ts`, `E/{offline,host-runtime,register}/**`.
**Acceptance.** Your tests green; tsc; audit. Report label `r3-a-data-and-declared`.
