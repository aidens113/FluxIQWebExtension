# t1138-b: run detail and the stored row

## Outcome

Partial. Item 7 is done. Item 6 is traced, proven and fixed in a private copy of Core, but the fix is in five engine files
outside this brief, so it is NOT in the tree. One test, `fluxnode/evidence/tests/failed-press.test.ts` "before the person
stopped the run keeps its attempts", is red in the tree until the patch at the end of this report is applied. The supervisor
was asked for these files three times and had not answered.

## What was wrong and why

**Item 6, run detail.**

- A press that failed in a replay is kept, at HEAD already, whatever way it fails (not retryable, retryable with four
  attempts, thrown, "uncertain"). It is in the session of the replay's own saved-Flow run, `<segment run id>.flow-run`,
  whose status is `failed`: in `actionAttempts`, in the action listing, after a restart, in the FluxNode's evidence, and also
  when the attempt goes on to repair and ends achieved. Six cases now pin this.
- The attempt's own session (`explore.*`) never holds a press, failed or succeeded. A reader that looks only there, or only at
  `succeeded` sessions, sees `attempts: []`. That is the likely reading behind the report of this item (inferred; that run's
  files were not read).
- **The real loss.** A saved-Flow run that a person's Stop, or the run's deadline, overtakes loses every press it had made,
  failed or not. `engine/automation/composite/child-bounds.ts` races the run against Stop and the deadline and answers the
  overtaken run with a new trace of `attempts: []`. Everything after it (run summary, run detail, evidence) stores that
  honestly.
- **The fix (patch below).** The bounds hand the graph a `progress` object; the graph answers it with its attempts that have
  ended, withheld as its saved trace would be; the overtaken trace holds those. An overtaken run is still not waited for.
- By-hand presses in an exploration or a repair are never in `actionAttempts`, failed or succeeded. They are in the attempt's
  `steps`, `tried` and `trail`. Nothing in the dispatch path differs by outcome, so they are equal as the brief asks, by being
  equally absent. See open items.

**Item 7, the row.** `outcome-of-record.ts` worked out its own proof from the attempt's path (`run_flow`, achieved, checked,
`liveSteps > 0`). A held-only replay meets all of that although it pressed nothing, so a never-proven Flow read as `ready`
while the task memory held it as not proven. Now the row carries `provenWhole`, written when the memory decides (in
`remember`), and it is the only thing read.

- A held-only replay takes no earlier proof away: where the attempt left the steps the memory keeps as best, the best's word
  is the decision.
- `lastWorkedAtMs` of a proven Flow is its task's latest achieved whole run, not a replay's that pressed nothing.
- **A row without the field is never `ready`** (it reads `partly_works`): its attempt has not ended or the decision was never
  written, and nothing says the Flow is proven. No reader for old rows.
- A row that could not be written is answered as `{ ok: false }` and reported by `remember`; the Flow then claims less than
  is true, never more.

## Files changed (Core, `packages/fluxiq/src/framework/automation-service/service`)

- `answer-first/attempt-store/`: `record.ts`, `store.ts` (`saveProvenWhole`), `keep-proven.ts` (new), `outcome-of-record.ts`,
  `index.ts`; tests `outcome-of-record`, `store`, `proven-row` (new).
- `answer-first/task-memory/`: `kept-proven.ts` (new), `index.ts`, a comment in `kept-state.ts`; test `kept-proven` (new).
- `fluxnode/evidence/tests/failed-press.test.ts` (new).
- Docs: `docs/architecture/automation-studio/llm-flow-bootstrap.md` (saved state), `docs/fluxnodes/reference/http-api.md`
  (`flowRuns` row; worker c edits other rows of that file).
- `answer-first/attempt/remember.ts` is worker a's file: worker a put in the call to `automationStudioAnswerFirstKeepProven`
  at my request, exactly as I gave it. Without it the field is never written.
- Contracts: not touched (the row's type is in `attempt-store/record.ts`).

## Commands and observed results

All through the heavy gate, label `t1138-b`. Final run on the real tree, `cd packages/fluxiq`:

- `node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql` over answer-first `attempt-store completion task-memory
  attempt` and `fluxnode/evidence fluxnode/tests`: parallel 54 files, 331 passed; real-sql 43 files passed and 1 failed, 203
  tests passed and 1 failed. The failure is the Stop case: `expected [] to deeply equal [ [ ... "library.no_search" ] ]`.
  (An earlier run had worker a's `no-client` and two `phase-c/chat-turn-runs` cases red; both are green now.)
- Private copy (HEAD plus these files plus the patch), over `engine/automation/{composite,tests,frames,input-use}`,
  `composite-executor.test.ts`, `answer-first/flow-run`, `candidate-trial`, `answer-first/tests/acts`, `later-attempt`,
  `attempt-store`, `fluxnode/evidence`, `fluxnode/tests/phase-c`, `bootstrap/verification`: parallel 86 files passed (1 skipped),
  698 tests passed (2 skipped); real-sql 25 files, 186 passed. The Stop case is green there.
- `node --max-old-space-size=8192 node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`: rc 2, three errors, none in my
  files: `client-wait/tests/client-wait.test.ts` (TS2724 twice), `run-control/tests/trace.test.ts(77,75)` (TS2379).
- `node scripts/structure-audit.mjs`: 4 violations, none in my files: `answer-first/attempt/` 26 files over 25,
  `evidence-loop-decision.ts` 16 exported values, `run-control/tests/trace.test.ts` line 19, one web-domain-wording.

## Red proof (in the private copy; the real tree was never mutated)

- HEAD's `outcome-of-record.ts` put back: 4 of 13 outcome cases failed (`expected { state: 'ready' } to deeply equal
  { state: 'partly_works' }`), and proven-row's never-proven case failed (`expected ready to match partly_works`).
- `flow-run.ts` changed to drop the trace of a run that did not reach its end: 5 failed-press cases failed.
- Without the engine patch: the Stop case fails (real tree, above).
- `child-bounds.test.ts` was run green with the patch; it was not separately run without it (it cannot compile its `progress`
  argument there, and the old code answers `attempts: []`).

## Not verified

- The engine patch in the real tree (tests, tsc, audit): not applied.
- tsc over the patched files: only vitest ran in the copy.
- No live or browser run.

## Open items

1. Apply the patch. Then the comment at `answer-first/flow-run/dispatch-watch.ts:2` ("A trace a deadline overtook holds no
   attempts", worker a's file) is wrong: it holds the ended ones; the watch is still what knows of one still under way.
2. An attempt still under way when the run is overtaken, and presses inside a child frame whose parent call is still in
   flight, stay unrecorded with the patch: only ended attempts of the overtaken frame are answered.
3. `graph-run.ts`'s catch of an unhandled fault also answers `attempts: []`. A failing press does not reach it (a thrown one
   is kept); not changed.
4. By-hand presses have no `actionAttempts` in any run detail. If run detail is meant to hold them it is a new record, not a
   lost one.
5. Scratch left behind: the private copy under
   `C:/Users/osrs_/AppData/Local/Temp/claude/bc302d3e1bd85154/43a5d5e1-fd52-4040-88b3-9ccf6139a0ca/scratchpad/t1138b`. It has
   junctions to the real `node_modules`: never remove it recursively without removing the junctions first.

## The exact change

`python <scratch>/patch.py "C:/Users/osrs_/FluxStuff/fxwork/t1138/!FluxIQ"` applies it (it keeps each file's line endings and
refuses a file that is not as expected); `<scratch>` is the folder in open item 5. Copy
`<scratch>/packages/fluxiq/src/engine/automation/composite/tests/child-bounds.test.ts` with it. Both in full:

```diff
--- a/packages/fluxiq/src/engine/automation/contracts/graph-execution-options.ts
+++ b/packages/fluxiq/src/engine/automation/contracts/graph-execution-options.ts
@@ -65,6 +65,11 @@
   ) => AutomationStudioTargetRefreshResolution;
   signal?: AbortSignal;
   /**
+   * Set by the bounds a graph runs under (`../composite/child-bounds.ts`) and answered by the graph itself: its attempts
+   * that have ended so far, as its saved trace would hold them. It is this graph's alone and is not handed on to anything it runs.
+   */
+  progress?: { attempts?: () => AutomationStudioGraphExecutionTrace["attempts"] };
+  /**
    * How the run waits between retry attempts. A real timer by default; a test
    * or a simulator supplies its own so a backoff costs no wall clock.
    */
--- a/packages/fluxiq/src/engine/automation/composite/child-bounds.ts
+++ b/packages/fluxiq/src/engine/automation/composite/child-bounds.ts
@@ -6,12 +6,17 @@
  * bounds overtook is answered with a failed or cancelled trace and its command
  * run is stopped; the run itself sees its signal abort.
  *
+ * That trace holds the attempts that had ended by then, as the run's saved trace
+ * would have (`progress`): a run is not waited for once it is overtaken, since a
+ * node may ignore its signal, but what it had done is not lost with it. An
+ * attempt still under way is in neither; no value of the run crosses a call.
+ *
  * The deadline runs on `startTimer`, the run's
  * `AutomationStudioGraphExecutionOptions.startTimer`, as a region's timeout does
  * (`../regions/execution.ts`): the real `setTimeout` when it is absent, exactly
  * as before; an environment's own timers when it supplies them.
  */
-export async function runAutomationStudioChildWithBounds(run: (signal: AbortSignal) => Promise<AutomationStudioGraphExecutionTrace>, deadlineAt?: number, signal?: AbortSignal, now: () => number = Date.now, commandRun?: AutomationStudioGraphExecutionOptions["commandRun"], startTimer: NonNullable<AutomationStudioGraphExecutionOptions["startTimer"]> = startRealDeadlineTimer): Promise<AutomationStudioGraphExecutionTrace> {
+export async function runAutomationStudioChildWithBounds(run: (signal: AbortSignal, progress: NonNullable<AutomationStudioGraphExecutionOptions["progress"]>) => Promise<AutomationStudioGraphExecutionTrace>, deadlineAt?: number, signal?: AbortSignal, now: () => number = Date.now, commandRun?: AutomationStudioGraphExecutionOptions["commandRun"], startTimer: NonNullable<AutomationStudioGraphExecutionOptions["startTimer"]> = startRealDeadlineTimer): Promise<AutomationStudioGraphExecutionTrace> {
   const startedAt = now();
   if (signal?.aborted) {
     await commandRun?.stop("executor.composite_cancelled");
@@ -23,12 +28,14 @@
   const stop = async () => {
     await commandRun?.stop("executor.composite_stopped");
   };
+  const progress: NonNullable<AutomationStudioGraphExecutionOptions["progress"]> = {};
+  const overtaken = (status: "cancelled" | "failed", message: string): AutomationStudioGraphExecutionTrace => ({ status, startedAt, finishedAt: now(), attempts: progress.attempts?.() ?? [], values: {}, effects: [], message });
   const bounds: Array<Promise<AutomationStudioGraphExecutionTrace>> = [];
   if (deadlineAt !== undefined) {
     bounds.push(new Promise((resolve, reject) => {
       timer = startTimer({ kind: "run_deadline" }, Math.max(0, deadlineAt - now()), () => {
         controller.abort(new Error("Flow execution deadline exceeded."));
-        void stop().then(() => resolve({ status: "failed", startedAt, finishedAt: now(), attempts: [], values: {}, effects: [], message: "Flow execution deadline exceeded." }), reject);
+        void stop().then(() => resolve(overtaken("failed", "Flow execution deadline exceeded.")), reject);
       });
     }));
   }
@@ -36,13 +43,13 @@
     bounds.push(new Promise((resolve, reject) => {
       abortListener = () => {
         controller.abort(signal.reason);
-        void stop().then(() => resolve({ status: "cancelled", startedAt, finishedAt: now(), attempts: [], values: {}, effects: [], message: "Run cancelled." }), reject);
+        void stop().then(() => resolve(overtaken("cancelled", "Run cancelled.")), reject);
       };
       signal.addEventListener("abort", abortListener, { once: true });
     }));
   }
   try {
-    const start = () => run(controller.signal);
+    const start = () => run(controller.signal, progress);
     const running = commandRun ? commandRun.own(start) : start();
     return bounds.length ? await Promise.race([running, ...bounds]) : await running;
   } finally {
--- a/packages/fluxiq/src/engine/automation/composite/boundary.ts
+++ b/packages/fluxiq/src/engine/automation/composite/boundary.ts
@@ -84,8 +84,8 @@
   for (let attempt = 0; attempt < Math.max(1, request.maxAttempts); attempt += 1) {
     await parentOptions.commandRun?.checkpoint();
     const framed = childFrame = request.frame(childInputs);
-    childTrace = await runAutomationStudioChildWithBounds((signal) => {
-      const ordinary = { ...childOptions, signal, ...(framed ? { invocation: framed } : {}) };
+    childTrace = await runAutomationStudioChildWithBounds((signal, progress) => {
+      const ordinary = { ...childOptions, signal, progress, ...(framed ? { invocation: framed } : {}) };
       if (!parentInputUse) return request.runChild(ordinary);
       return (async () => {
         const childInputUse = await InputUse.child(parentInputUse, inputHandoff, parentOptions.invocation, framed, signal, automationStudioRunSecrets() !== undefined);
--- a/packages/fluxiq/src/engine/automation/graph-run.ts
+++ b/packages/fluxiq/src/engine/automation/graph-run.ts
@@ -138,13 +138,13 @@
   onExecutedTrace?: (executed: AutomationStudioGraphExecutionTrace, saved: AutomationStudioGraphExecutionTrace) => void
 ): Promise<AutomationStudioGraphExecutionTrace> {
   const startedAt = seed?.startedAt ?? options.now?.() ?? Date.now();
-  const { referenceNow: suppliedReferenceNow, ...baseOptions } = options;
+  const { referenceNow: suppliedReferenceNow, progress, ...baseOptions } = options;
   const referenceNow = automationStudioReferenceNow(seed?.referenceNow) ?? automationStudioReferenceNow(suppliedReferenceNow) ?? automationStudioReferenceNow(startedAt);
   const executionOptions = automationStudioHumannessSeeded({ ...baseOptions, ...(referenceNow !== undefined ? { referenceNow } : {}) }, startedAt);
   try {
     await options.commandRun?.checkpoint();
     // The run executes as its frame, pushed for exactly as long as it runs (`frames/graph-frame.ts`).
-    return await runAutomationStudioGraphInFrame(flow, executionOptions, runAutomationStudioGraph, (framed) => runGraphToTrace(flow, framed, startedAt, seed, onExecutedTrace));
+    return await runAutomationStudioGraphInFrame(flow, executionOptions, runAutomationStudioGraph, (framed) => runGraphToTrace(flow, framed, startedAt, seed, onExecutedTrace, progress));
   } catch (error) {
     await options.commandRun?.stop("executor.graph_stopped");
     const fault = automationStudioFaultFromThrownError(error, { now: options.now?.() ?? Date.now(), aborted: options.signal?.aborted === true });
@@ -168,7 +168,8 @@
   options: AutomationStudioGraphExecutionOptions,
   startedAt: number,
   seed: AutomationStudioGraphRunSeed | undefined,
-  onExecutedTrace?: (executed: AutomationStudioGraphExecutionTrace, saved: AutomationStudioGraphExecutionTrace) => void
+  onExecutedTrace: ((executed: AutomationStudioGraphExecutionTrace, saved: AutomationStudioGraphExecutionTrace) => void) | undefined,
+  progress: AutomationStudioGraphExecutionOptions["progress"]
 ): Promise<AutomationStudioGraphExecutionTrace> {
   // A run's secret inputs travel beside it, never in its inputs (`runtime/run-secrets/`); here they answer a
   // binding to their name like any input, and an input the run was given by that name wins.
@@ -179,7 +180,7 @@
   try {
     const inputUse = port ? await InputUse.enter(port, flow.flowId, options, suppliedInputs, secrets !== undefined, seed !== undefined) : undefined;
     const prepared = inputUse?.inputs;
-    return await runGraphWithInputs(flow, prepared ? { ...options, inputs: prepared } : options, startedAt, seed, onExecutedTrace, inputUse);
+    return await runGraphWithInputs(flow, prepared ? { ...options, inputs: prepared } : options, startedAt, seed, onExecutedTrace, inputUse, progress);
   } finally {
     if (port) InputUse.close(port);
   }
@@ -192,7 +193,8 @@
   startedAt: number,
   seed: AutomationStudioGraphRunSeed | undefined,
   onExecutedTrace: ((executed: AutomationStudioGraphExecutionTrace, saved: AutomationStudioGraphExecutionTrace) => void) | undefined,
-  inputUse: AutomationStudioGraphInputUseFrame | undefined
+  inputUse: AutomationStudioGraphInputUseFrame | undefined,
+  progress: AutomationStudioGraphExecutionOptions["progress"]
 ): Promise<AutomationStudioGraphExecutionTrace> {
   const withholding = automationStudioTraceWithholding();
   const runState = automationStudioRunState(options);
@@ -209,9 +211,28 @@
   const lifecycle = automationStudioStepLifecycleFrame();
   // Each pass over a node is a timed step of the step log (`step-loop/step-timing.ts`); the last ends as the run leaves the loop.
   const timing = automationStudioStepTiming();
+  const attempts: AutomationStudioNodeAttemptTrace[] = seed ? [...seed.attempts] : [];
+  // What a child withheld by value or captured as rows, this frame's trace withholds and marks as well.
+  const includeChildren = (ended: readonly AutomationStudioNodeAttemptTrace[]): void => {
+    for (const attempt of ended) {
+      const childWithheld = attempt.childTrace ? withheldBySavedTrace.get(attempt.childTrace) : undefined;
+      if (childWithheld) withholding.include(childWithheld);
+      const childCaptured = attempt.childTrace ? capturedBySavedTrace.get(attempt.childTrace) : undefined;
+      if (childCaptured) runState.records.include(childCaptured);
+    }
+  };
+  // Each value is kept once (`node-execution/shared-inputs.ts`), then rows are replaced, while the trace
+  // holds the run's very objects: the rewrites after these copy what they change, found by identity no more.
+  const withheldOf = (defended: AutomationStudioGraphExecutionTrace): AutomationStudioGraphExecutionTrace => withholding.apply(automationStudioWithholdRunInputs(automationStudioTraceWithSharedInputs(runState.records.apply(defended), options.inputs ?? {}), options.inputs ?? {}));
+  // Asked where a bound overtakes this run (`composite/child-bounds.ts`): the attempts that ended, as the saved trace would hold them.
+  if (progress) progress.attempts = () => {
+    const ended = [...attempts];
+    includeChildren(ended);
+    return withheldOf({ status: "cancelled", startedAt, finishedAt: startedAt, attempts: ended, values: {}, effects: [] }).attempts;
+  };
   const start = async () => {
     try {
-      return await executeAutomationStudioGraph(flow, options, startedAt, withholding, runState, lifecycle, repeatTraceProvenance, timing, seed, inputUse);
+      return await executeAutomationStudioGraph(flow, options, startedAt, withholding, runState, lifecycle, repeatTraceProvenance, timing, attempts, seed, inputUse);
     } finally {
       timing.end();
     }
@@ -223,21 +244,14 @@
   automationStudioStepEndFrameIncident(options.invocation, executed);
   // A run stopped as Outcome uncertain keeps its trace: in a required run the latch that would refuse this checkpoint is why it stopped.
   if (executed.failure?.code !== "run.outcome_uncertain") await options.commandRun?.checkpoint();
-  for (const attempt of executed.attempts) {
-    const childWithheld = attempt.childTrace ? withheldBySavedTrace.get(attempt.childTrace) : undefined;
-    if (childWithheld) withholding.include(childWithheld);
-    const childCaptured = attempt.childTrace ? capturedBySavedTrace.get(attempt.childTrace) : undefined;
-    if (childCaptured) runState.records.include(childCaptured);
-  }
-  // Each value is kept once (`node-execution/shared-inputs.ts`), then rows are replaced, while the trace
-  // holds the run's very objects: the rewrites after these copy what they change, found by identity no more.
+  includeChildren(executed.attempts);
   // What the run survived rides on the trace, so a host that persists a run
   // persists the faults it absorbed without a store of its own. A fault computed
   // and discarded is the shape of bug this repository keeps meeting.
   // The paces it held nodes to ride beside it: a learned one is what a promotion writes back.
   const defence = runState.defence.summary(), pace = runState.pace.summary();
   const defended = automationStudioTraceWithHumanness(defence || pace ? { ...executed, ...(defence ? { defence } : {}), ...(pace ? { pace } : {}) } : executed, options);
-  const withheld = withholding.apply(automationStudioWithholdRunInputs(automationStudioTraceWithSharedInputs(runState.records.apply(defended), options.inputs ?? {}), options.inputs ?? {}));
+  const withheld = withheldOf(defended);
   const saved = automationStudioTraceWithLifecycle(withheld, lifecycle, options.invocation);
   repeatTraceProvenance.copy(trace, defended);
   repeatTraceProvenance.copy(trace, saved);
@@ -298,11 +312,11 @@
   lifecycle: AutomationStudioStepLifecycleFrame,
   repeatTraceProvenance: ReturnType<typeof automationStudioRuntimeRepeatTraceProvenance.frame>,
   timing: AutomationStudioStepTiming,
+  attempts: AutomationStudioNodeAttemptTrace[],
   seed?: AutomationStudioGraphRunSeed,
   inputUse?: AutomationStudioGraphInputUseFrame
 ): Promise<AutomationStudioGraphExecutionTrace> {
   const now = options.now ?? Date.now;
-  const attempts: AutomationStudioNodeAttemptTrace[] = seed ? [...seed.attempts] : [];
   // A resumed run keeps what it had computed, with the caller's own inputs put
   // back over it: the seed comes from a saved trace, whose run inputs are
   // withheld, and a host that supplies them again gets the real ones back.
--- a/packages/fluxiq/src/framework/automation-service/composite-execution/owner.ts
+++ b/packages/fluxiq/src/framework/automation-service/composite-execution/owner.ts
@@ -97,7 +97,7 @@
   // The run's root frame and the holder its frames share, unless a caller framed it already (C1).
   const invocation = options.invocation ?? automationStudioRootInvocation(flow, options, runSubflow);
   const rootOptions: AutomationStudioGraphExecutionOptions = { ...options, invocation, ...(Number.isFinite(deadlineAt) ? { deadlineAt } : {}) };
-  const trace = await runAutomationStudioChildWithBounds((signal) => runDocument(flow, options.inputs ?? {}, [`${flow.flowId}@draft`], { ...rootOptions, signal }), Number.isFinite(deadlineAt) ? deadlineAt : undefined, options.signal, options.now, options.commandRun, options.startTimer);
+  const trace = await runAutomationStudioChildWithBounds((signal, progress) => runDocument(flow, options.inputs ?? {}, [`${flow.flowId}@draft`], { ...rootOptions, signal, progress }), Number.isFinite(deadlineAt) ? deadlineAt : undefined, options.signal, options.now, options.commandRun, options.startTimer);
   if (trace.failure?.code !== "run.outcome_uncertain") await options.commandRun?.checkpoint();
   onExecutedTrace?.(executedTrace(trace), trace);
   return trace;
```

`packages/fluxiq/src/engine/automation/composite/tests/child-bounds.test.ts` (new):

```ts
// What a run its bounds overtook is answered with (t1138): the attempts that had ended by then, as its saved trace would
// hold them, and never one still under way. A node that ignores its signal is not waited for, and takes nothing else with it.
import { describe, expect, it } from "vitest";
import { automationNodeStateBinding } from "../../../../components/automation/index.ts";
import type { AutomationStudioFlowDocument } from "../../tests/fixture-contracts.ts";
import { runAutomationStudioGraph, type AutomationStudioGraphExecutionOptions } from "../../index.ts";
import { runAutomationStudioChildWithBounds } from "../index.ts";

const press = (id: string) => ({ id, definitionId: "builtin.policy.action", parameterValues: { outputId: `synthetic.${id}`, parameters: { typed: automationNodeStateBinding("typed") } } });
const flow: AutomationStudioFlowDocument = {
  schemaVersion: "0.1", flowId: "flow.synthetic-bounds", ownerKind: "task", ownerId: "task.synthetic", name: "Bounds", createdAt: 1, updatedAt: 1,
  nodes: [press("first"), press("second"), press("hangs")],
  edges: [
    { id: "first.second", sourceNodeId: "first", sourcePortId: "success", targetNodeId: "second", targetPortId: "in" },
    { id: "second.hangs", sourceNodeId: "second", sourcePortId: "failed", targetNodeId: "hangs", targetPortId: "in" }
  ]
};
const TYPED = "words-a-person-typed";

/** Runs the Flow under its bounds: its first press lands, its second fails and quotes what was typed, and its third never answers. `overtake` is called once it is under way. */
async function overtaken(bounds: { signal?: AbortSignal; deadlineAt?: number; startTimer?: NonNullable<AutomationStudioGraphExecutionOptions["startTimer"]> }, overtake: () => void) {
  const dispatched: string[] = [];
  return {
    trace: await runAutomationStudioChildWithBounds((signal, progress) => runAutomationStudioGraph(flow, {
      signal, progress, inputs: { typed: TYPED }, delay: async () => undefined,
      effectDispatcher: async (effect) => {
        const outputId = String((effect.payload as { outputId?: unknown }).outputId);
        dispatched.push(outputId);
        if (outputId === "synthetic.first") return { status: "success", route: "success", outputs: {} };
        if (outputId === "synthetic.second") return { status: "failed", route: "failed", outputs: {}, message: `Nothing is called ${TYPED} here.`, failure: { category: "action_failed", code: "synthetic.refused", retryable: false, stage: "execution", effect: "unacted" } };
        overtake();
        return await new Promise<never>(() => undefined);
      }
    }), bounds.deadlineAt, bounds.signal, undefined, undefined, bounds.startTimer),
    dispatched
  };
}

describe("a run its bounds overtook", () => {
  it("that a person stopped keeps every attempt that ended, the failed one with its failure, and withholds what its saved trace would", async () => {
    const stop = new AbortController();
    const { trace, dispatched } = await overtaken({ signal: stop.signal }, () => stop.abort(new Error("Stopped.")));
    expect(dispatched).toEqual(["synthetic.first", "synthetic.second", "synthetic.hangs"]);
    expect(trace).toMatchObject({ status: "cancelled", message: "Run cancelled.", values: {}, effects: [] });
    expect(trace.attempts.map((attempt) => [attempt.nodeId, attempt.status, attempt.failure?.code])).toEqual([["first", "succeeded", undefined], ["second", "failed", "synthetic.refused"]]);
    expect(JSON.stringify(trace)).not.toContain(TYPED);
  });

  it("at its deadline keeps them too", async () => {
    let fire!: () => void;
    const startTimer: NonNullable<AutomationStudioGraphExecutionOptions["startTimer"]> = (_wait, _delayMs, passed) => {
      fire = passed;
      return { cancel: () => undefined };
    };
    const { trace } = await overtaken({ deadlineAt: Date.now() + 60_000, startTimer }, () => fire());
    expect(trace).toMatchObject({ status: "failed", message: "Flow execution deadline exceeded." });
    expect(trace.attempts.map((attempt) => attempt.nodeId)).toEqual(["first", "second"]);
  });

  it("before it started anything holds none", async () => {
    const stop = new AbortController();
    stop.abort();
    expect(await runAutomationStudioChildWithBounds(async () => { throw new Error("not run"); }, undefined, stop.signal)).toMatchObject({ status: "cancelled", attempts: [] });
  });

  it("is not changed by what it goes on to do after it was answered", async () => {
    const stop = new AbortController();
    let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const trace = await runAutomationStudioChildWithBounds((signal, progress) => runAutomationStudioGraph(flow, {
      signal, progress, inputs: { typed: TYPED }, delay: async () => undefined,
      effectDispatcher: async () => {
        stop.abort(new Error("Stopped."));
        await held;
        return { status: "success", route: "success", outputs: {} };
      }
    }), undefined, stop.signal);
    expect(trace.attempts).toEqual([]);
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(trace.attempts).toEqual([]);
  });
});

```
