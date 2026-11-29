# Phase 5 canonical result-data graph API proposal
Outcome: Done, read-only proposal; the names below are proposed interfaces, not shipped APIs.
Inspected t1106 executable/engine/private-source owners and t1108's frozen processing/contract owners; no source, test, build, dependency or git mutation.

## Shared contract to checkpoint first
Create `packages/fluxiq/src/flows/executable/result-data-graph/{contract,parse,index}.ts`, exported by `flows/executable/index.ts`:
```ts
type ResultDataGraphSourceBinding = { stepKey: string; outputId: string };
type ResultDataGraphV1 = { version: 1; graph: ExecutableGraph; sources: Record<string, ResultDataGraphSourceBinding>; output: { nodeId: string; portId: string } };
type ResultDataGraphStateV1 = { version: 1; revision: number; digest: string; value: ResultDataGraphV1 };
type ResultDataGraphIssue = { code: string; path: Array<string | number> };
declare function parseResultDataGraphV1(value: unknown): { ok: true; value: ResultDataGraphV1 } | { ok: false; issues: ResultDataGraphIssue[] };
```
`sources` keys are source IDs referenced by source nodes, not node IDs or capture IDs. Bindings must resolve uniquely against actual saved step keys/declared output ports for this invocation. Graph flowId is a logical ID; reject embedded ownerId/projectId and never use it for authorization.
Persist a sibling `resultDataGraph?: ResultDataGraphStateV1 | null`: absent preserves legacy behavior; a held value activates graph processing while retaining the dormant legacy declaration; null clears graph processing and returns to existing legacy semantics. Do not apply both. Only the host issues revision/digest; expectedRevision is a comparison precondition, never authority. Include the normalized value in the saved plan digest and preserve graph-only edits.

## Public runner and private source/output capabilities
Export these from new `engine/automation/data-graph/index.ts`, `engine/automation/index.ts` and the existing public `fluxiq/automation` barrel:
```ts
type ResultDataGraphSourceSummary = { binding: ResultDataGraphSourceBinding; originalRecordCount: number; selectedRecordCount: number; source: AutomationStudioRecordSourceLineage };
declare const resultDataGraphSourceBrand: unique symbol;
type ResultDataGraphSourceCapability = Readonly<{ [resultDataGraphSourceBrand]: never }>;
declare function createResultDataGraphSource(input: { binding: ResultDataGraphSourceBinding; read: object; schema?: AutomationStudioRecordSchema }): ResultDataGraphSourceCapability;
type ResultDataGraphSourceResolver = (binding: Readonly<ResultDataGraphSourceBinding>, context: { sourceId: string; signal?: AbortSignal }) => Promise<ResultDataGraphSourceCapability>;
type ResultDataGraphRunInput = { value: ResultDataGraphV1; revision: number; runId: string; resolveSource: ResultDataGraphSourceResolver; inputs?: JsonObject; referenceNow?: number; signal?: AbortSignal; maxSteps?: number };
type ResultDataGraphOutput = { nodeId: string; portId: string; kind: "records" | "value"; recordCount?: number };
type ResultDataGraphRunResult =
  | { status: "succeeded"; graphDigest: string; revision: number; sourceSnapshotId: string; sources: Record<string, ResultDataGraphSourceSummary>; source: AutomationStudioRecordSourceLineage; trace: AutomationStudioGraphExecutionTrace; output: ResultDataGraphOutput; issues: [] }
  | { status: "failed" | "cancelled"; revision: number; graphDigest?: string; sourceSnapshotId?: string; sources: Record<string, ResultDataGraphSourceSummary>; source?: AutomationStudioRecordSourceLineage; trace?: AutomationStudioGraphExecutionTrace; issues: ResultDataGraphIssue[] };
declare function runAutomationStudioResultDataGraph(input: ResultDataGraphRunInput): Promise<ResultDataGraphRunResult>;
type ResultDataGraphDataValue = { output: { kind: "records"; records: readonly ProcessingRecord[] } | { kind: "value"; value: JsonValue }; sources: readonly ResultDataGraphSourceCapability[]; source: AutomationStudioRecordSourceLineage };
declare const automationStudioResultDataGraphData: { of(value: unknown): ResultDataGraphDataValue | undefined; inherit<T extends object>(from: unknown, to: T): T };
```
`ResultDataGraphSourceCapability` is an empty opaque token backed by an immutable WeakMap value. Its factory requires an existing sealed t1106 read; a stored source must first be read through the authorized reader and reattached by the host. Its resolver closes over real project/task/invocation authority; the graph supplies none. Match the current step/output before issuing the token; a valid other-command capture is insufficient. Missing/unverified/mismatched bindings fail before graph execution.
The source adapter retains `automationStudioDatasetCaptureData.of(answer).records` as complete originals. It materializes that read's selected logical records once FROM originals with `selectAutomationStudioRecordRows`, using sealed selection and actual host schema; never select an already-selected alias. Missing required schema fails explicitly. Answer-only process.limit is not input selection. Originals, original positions and all receipts remain private and unchanged.
Expose `automationStudioResultDataGraphData.of(result)` and `.inherit(from,to)` for trusted consumers; issuance stays runner-owned. Freeze output/metadata for inspection stability; do not overload t1106 `.of().records`, which continues to mean originals. The host issues sourceSnapshotId from actual bound receipts/selection/caller inputs/reference time; graph digest/revision bind inspection independently, so source identity never comes from model JSON.
JSON, structuredClone and ordinary inspection of either token expose no rows or authority. A successful result receives sealed processed stage through the existing stage capability; JSON sourceStage cannot authorize disclosure. Failure preserves source references/state without emitting a fake output. Unreached output fails `data_graph.output_unreached`; a reached empty list is a real zero-row output.

## Canonical node and edge example
Register new `builtin.data.result-source`, `builtin.data.result-step`, `builtin.data.result-expression` under `components/automation/data/result-graph/`; pin version 1.0.0 and implementation identity. Source emits success/control plus records/data; step takes in/control, records/data and optional right/data, and emits success plus records. Expression takes records, evaluates DataExpression over `{records: logicalRows}` plus declared caller inputs, and emits success/value; wire its value to Branch.condition, requiring a boolean at runtime.
```ts
const n = (id: string, definitionId: string, parameterValues: JsonObject = {}) => ({ id, definitionId, definitionVersion: "1.0.0", parameterValues });
const e = (id: string, s: string, sp: string, t: string, tp: string) => ({ id, sourceNodeId: s, sourcePortId: sp, targetNodeId: t, targetPortId: tp });
const value: ResultDataGraphV1 = { version: 1,
  graph: { flowId: "answer", nodes: [n("start", "builtin.control.start", {emitTimestamp:false}), n("a", "builtin.data.result-source", {source:"left"}), n("b", "builtin.data.result-source", {source:"right"}),
    n("j", "builtin.data.result-step", {step:{id:"j",kind:"join",with:{step:"b"},on:[{left:"id",right:"id"}],how:"left"}}), n("end", "builtin.control.end")],
    edges: [e("c1","start","next","a","in"), e("c2","a","success","b","in"), e("c3","b","success","j","in"), e("c4","j","success","end","in"),
      e("left","a","records","j","records"), e("right","b","records","j","right")] },
  sources: {left:{stepKey:"s1",outputId:"records"},right:{stepKey:"s2",outputId:"records"}}, output:{nodeId:"j",portId:"records"} };
await runAutomationStudioResultDataGraph({value, revision: held.revision, runId, resolveSource});
```
The runner invokes existing `runAutomationStudioGraph(value.graph, restrictedOptions, onExecutedTrace)` and captures only the requested executed output into the private result capability. It returns the saved marker trace; the executed trace never reaches logging/model/persistence. No second scheduler or pipeline for-loop. Existing `graph-navigation/inputs.ts` skips target in, and `graph-navigation/edge.ts` selects the control route: data edges cannot replace the c1–c4 edges.

## Admission and execution restrictions
Whole-graph preflight completes before any resolver call; it clones/pins every node, including unreachable nodes, and validates exact parameters, declared ports, unique IDs/bindings, one Start, control routes, data-producer dominance and a DAG. Require explicit supported versions; reject unknown execution metadata and generic state-binding interpolation (DataExpression.input remains supported). Allow only new result nodes plus pinned Start/End/Branch; Start must have emitTimestamp:false. Reject sibling subgraphs, Call Flow/Subflow, native/importer/code nodes, callbacks, sinks, variable writes, clocks/randomness and external joins, regardless of model purity flags.
Reuse t1108 `processing/execute.ts:executePureDataStep`, `pure-step.ts:PureDataStep`, `record.ts:ProcessingRecord`, `context.ts:ProcessingContext` and `expression/evaluate-expression.ts:evaluateExpression`; no new operation loop. Step uses `dataStepSchema`, requires id=node.id, forbids input routing inside the step, and requires join.with.step to match its sole wired right producer. Keep the expression-only transform restriction and all closed validators; no callback/sink/map admission.
Add a trusted `nodeExecutionPolicy` port to graph options with before({node,definition,execute,parameters,consumer}) and after({node,result}) checks. In `node-execution/attempt.ts`, reject unsupported dispatch kinds before native/composite/subflow branches; recheck the actual prepared builtin parameters/function inside NodeUse.invoke immediately before execution (currently lines89 and267–271), then reject any effects before dispatchAutomationStudioEffects. Execute the captured admitted function to prevent registry mutation between check/call. A rejected whole graph runs zero nodes.
Add an opaque preloaded resultGraph context to graph options and `AutomationNodeExecutionContext`; its WeakMap lives in components/result-graph so components never import engine. Nodes receive immutable data only, with no reader or I/O callbacks. Source resolution finishes outside this context; final publication is outside the graph. Runner input never spreads arbitrary graph options or accepts hostRuntime, dispatchers, native/composite executors, repair/model callbacks or sinks. Honor explicit budgets and cancellation.

## Provenance, model delivery and exact additional owners
Keep conservative receipt unions, every distinct source capture, and original/selected/output counts separately; never infer completeness/correctness from output count or row validity. Incomplete originals remain incomplete after successful processing. New privately issued `$dataGraph:{runId,graphDigest,sourceSnapshotId,nodeId,portId,path}` markers identify computed values without claiming they are raw captured paths. Extend existing exact-property provenance and summary dispatch to these markers; preserve unrelated equal scalars and sensitive-binding precedence.
Ordinary saved traces expose markers only. Tools retain whole private output and issue host-bound inspection handles/cursors keyed to project/task, graph digest/revision and source snapshot. Screen only requested processed ranges/fields/large-value slices under the existing token estimator; no preview budget may enter computation or selection. Store declaration/references, never enumerable full sources/results; after restart rehydrate authorized sources and rerun, rather than treating serialized stage/cursors as authority.
Beyond the two new directories, foundation edits are exactly: `flows/executable/index.ts`; `engine/automation/{index.ts,contracts/graph-execution-options.ts,node-execution/attempt.ts,records/source/provenance.ts,records/summary.ts}`; `components/automation/{contracts.ts,index.ts,data/index.ts}`; and `framework/automation-service/public/index.ts`, plus their owning tests. New contract/parser directory is the flows/executable/result-data-graph directory above. Existing t1106 private-data/reader/store code need not change; SQL remains outside the pure runner.
Tool workers can start from the frozen declaration/state/runner/result-capability signatures: edit with expectedRevision, run held revision, inspect an opaque output handle. Persistence workers carry sibling resultDataGraph state through task memory/draft save/assembly/replay and digest; exact existing task-memory parser paths must be listed in their brief before edits. No raw capture IDs in reusable bindings. Keep legacy processing available until supported translations and actual fresh replay pass.
Checkpoint order: shared types/parser/portable node descriptors and public barrels; then canonical engine/admission plus source/output capabilities; then tools/inspection and persistence in parallel on disjoint paths. Actual dependency blocker is the shared checkpoint after paired t1106/t1108 integration; no new kernel, storage, scheduler or browser contract is needed to begin those workers.

## Return contract
Outcome: Done
Changed: This report only.
Validation: Read-only source/type/call-site inspection; no tests, compilers, builds or executable probes run.
Not verified: Proposed APIs, engine integration, admission, privacy/provenance and persistence/replay; implementation gates remain required.
Report: docs/working/full-page-model-input-plan/reports/phase5-canonical-api-proposal.md
Notes: t1106 source stayed frozen. Finished t1108 reads before its worktree removal. No shared documents or git state edited.
