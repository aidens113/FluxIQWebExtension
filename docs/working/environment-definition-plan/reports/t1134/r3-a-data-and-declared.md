# r3-a-data-and-declared

## Outcome
Done (worker cut off before writing this; completed by the supervisor). r4-a finished the data path end to end.

## What changed and why

**1. `E/data`.** The three failing tests:
- `result.test.ts` (capture chunks) and `read.test.ts`: the test was wrong. `9137` was the fixture's PIN and also a row number of the 10,000. The fixture's PIN is now `PIN-7F3Q`, so the check tests something (`preview.test.ts` too).
- `keptValues`: the code was wrong. Core's draft carries a condition's value only when a *string* of the call's evidence shows it (`control-words.ts`), and a numeric cell is a JSON number, so every value read off a number column was lost. The preview now says each condition's account as text (`conditions: [{ condition, held, turnedDown, readOnKept }]`, three values of at most 120 characters, what the draft carries), inside the allowance. A value the model may not read whole is in neither the preview nor the draft statement.
- The audit violations (`as-never`, `imports`) were already gone from the file as I found it; see the audit below.

Found while reading it, fixed, each with a test:
- A text that repeats a secret went into the captured rows (the dispatcher's old path withheld it). It is withheld whole now: the answer's secret attributes everywhere, a secret column's value in its own row. Values of hidden attributes stay in captured text (captured data is not cut) and are withheld where the model reads.
- A `modelFormat: "node"` attribute's value is a ref: it was shown as a cell, kept beside row nodes, and allowed as a column's attribute. It is none of these now.
- In a bare list, a column whose every value is a node became an ordinary column holding `{ actions, rowNode }`, which no step can bind to. It is a `node` column now.

**2. `rows` port and dispatcher.** A data action's node has `{ id: "rows", valueType: "array", role: "data", resultPath: "data" }`. The dispatcher reads a data action's answer by `readEnvironmentData`: `payload.data` is every row as Core holds it, beside `extraction`, `listKey` and `place` (`environmentDataAccount`, the names the record capture reads), and `outcome.read` is the same `EnvironmentReadData` for replay. `environmentDataWithRowNodes` is called nowhere now. Data that is no rows goes through `environmentOtherData`. Data shaped as rows and not readable fails the step (`environment.data_malformed`), and so does a streamed capture (`environment.data_capture_unread`): the dispatcher has no reader, and handing the reference on would bring raw client rows, secrets included, into the run.

**3. Declared classes on a saved run.** `host.declaredConsequences` (set from the node's metadata only; a declaration that cannot be read is `[]`) -> effect metadata -> `consequences` of the dispatch, over both dispatchers.
**r2-b's exact change was not enough:** `compactJsonObject` in `runtime/output-dispatch/compact.ts`, which io-policy uses, drops an empty list, so `declaredConsequences: []` ("none") arrived as "said nothing" and the step was judged by its own saved target: it failed open (seen: a saved tap on "Send" with `[]` ran). The classes therefore travel as `metadata.environmentStep.consequences` (`environmentStepMetadata`, `environmentDeclaredConsequences`). Absent still means "judged by the target it was saved on" (a recorded act). A `lasting` action whose node declares a list without its own class is refused; the plan projection and the draft statement both write that class.

**4. Nested sites.** `recorded-act.ts` reads nodes by `environmentNodeParamSites` (above or no node: no act). Beside a secret target, every value of the act is withheld in its place, at any depth, a container holding a node looked into and any other value replaced whole; flags are kept, and a parameter named with a dot is not missed. `call-input.ts` takes `{ handle }` at any site.

**5. Texts.** `refusal-reasons.ts`, `way-out.ts`, `evidence-loop-decision.ts`, `flow-authoring.md` say the one exception; `environments.md` says nested ids, what an action's data is, declared consequences of a saved step, and nested secret targets.

## The exact call live and replay make
- Live (after `environment.result(...)`, `scope = { projectId, flowId }`): `readEnvironmentData(environment, rules, result.data[, records of the capture])`; on `rows`, `environmentDataAnswer({ environment, data, held, runData, scope })`: spread `evidence` at the top of the evidence, `recordSchema` on the answer, `draft` on the statement; then `attachEnvironmentDataCapture(answer, capture, data)` with `capture = await keepEnvironmentDataCapture(captures, { projectId, sessionId }, data, { datasetId, sourceKey: callId, schemaKey: node })` (new; opens, writes, always closes). `captures` is `{ open }`, in Core `fluxiq.programs.automationStudio.runDatasets.datasetCaptureWriters`. `other`: `environmentOtherData(rules, data, held, code)`. `malformed` and `capture_needed` refuse; a capture that cannot be written throws.
- Replay: the same from `outcome.read`; `payload.data` never goes to evidence. `outputs.rows` is `outcome.read.rows`.
- r3-b's tree already calls these (`data-evidence.ts`, `replay-call.ts`).

## Commands run and observed results
Seen by the supervisor in the worker's logs: its tests 73 passed, the real-sql file 7 passed. Re-run in the final group: see `../t1134-supervisor.md`.

## Not verified
- No whole-FluxNode run of a model-drafted For Each over an environment's read; proven with Core's engine, For Each, native node runtime and both effect dispatchers on the ticket kiosk.
- A saved Flow's read writing its rows to the run's dataset: an environment node's dispatch carries no `recordOutput`, and nothing in my paths adds one.
- Malformed and streamed answers on a real client.

## Open questions, changes needed outside my paths
1. `E/targets/row/data.ts` (`environmentDataWithRowNodes`) and its three tests in `targets/tests/row-node.test.ts` are unused: delete, with the line in `targets/row/index.ts`.
2. `runtime/output-dispatch/compact.ts`: dropping an empty list loses meaning; anything else that sends `[]` in dispatch metadata is lost the same way.
3. `flow-authoring/draft/control-words.ts` `shownIn`: accept a number or flag equal to the words. The preview's `conditions` makes it unnecessary here; it would help any other host.
4. `E/offline/trace-state/answer-reading.ts` takes a data result that is an object as one row; a typed result's rows are `data.rows`.
5. A streamed capture on a saved run needs the project's authorized reader at the dispatcher.
