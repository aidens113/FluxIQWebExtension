import assert from "node:assert/strict";
import test from "node:test";
import { RunnerFailure } from "../../../failure.js";
import { evidenceOf } from "../../tests/support/index.js";
import { executeLabFlowRun } from "../execute-lab-flow-run.js";
import { runLabFlowTarget, type LabFlowRunSdk } from "../run-lab-flow-target.js";

const TARGET = { projectId: "project.web", flowId: "flow.saved" };
const DETAIL = { summary: { runId: "run.one", status: "succeeded" }, actionAttempts: [{ attemptId: "a.1", nodeId: "node.one", definitionId: "web.dom.click", order: 0, status: "succeeded", startedAt: 1_000, finishedAt: 1_010 }], interventions: [] };

/** A stand-in SDK: records every call, starts a run, and plays `events` on its stream. */
function sdkOf(events: Array<{ type: string }>, options: { state?: string; onFollow?: () => void } = {}) {
  const calls: Array<[string, ...unknown[]]> = [];
  const sdk = {
    startFlowRun: async (flowId: string, home: string, request: unknown) => {
      calls.push(["startFlowRun", flowId, home, request]);
      return { runId: "fluxnode.run.one", state: options.state ?? "running" };
    },
    follow: async function* (runId: string) {
      calls.push(["follow", runId]);
      options.onFollow?.();
      for (const event of events) yield event;
    },
    stop: async (runId: string) => {
      calls.push(["stop", runId]);
      return {};
    },
    getRunEvidence: async (runId: string) => {
      calls.push(["getRunEvidence", runId]);
      return evidenceOf(DETAIL);
    },
  } as unknown as LabFlowRunSdk;
  return { sdk, calls };
}

test("a saved Flow runs as itself in its project (startFlowRun) and is read back once it ended", async () => {
  const { sdk, calls } = sdkOf([{ type: "step" }, { type: "ended" }, { type: "after-the-end" }]);
  const named: string[] = [];
  const evidence = await runLabFlowTarget(sdk, TARGET, { inputs: { query: "earbuds" }, onRunIdentified: (runId) => named.push(runId) });
  assert.deepEqual(calls, [
    ["startFlowRun", "flow.saved", "project.web", { inputs: { query: "earbuds" } }],
    ["follow", "fluxnode.run.one"],
    ["getRunEvidence", "fluxnode.run.one"],
  ]);
  assert.deepEqual(named, ["fluxnode.run.one"]);
  assert.equal(evidence.runId, "fluxnode.run.one");
});

test("a run from a named step asks Core to start there", async () => {
  const { sdk, calls } = sdkOf([{ type: "ended" }]);
  await runLabFlowTarget(sdk, { ...TARGET, start: "node.search" });
  assert.deepEqual(calls[0], ["startFlowRun", "flow.saved", "project.web", { inputs: {}, start: "node.search" }]);
});

test("a run that answered already ended is not followed", async () => {
  const { sdk, calls } = sdkOf([], { state: "achieved" });
  await runLabFlowTarget(sdk, TARGET);
  assert.deepEqual(calls.map(([name]) => name), ["startFlowRun", "getRunEvidence"]);
});

test("a stream that closes before the run ended is a fault, and the run is not read as finished", async () => {
  const { sdk, calls } = sdkOf([{ type: "step" }]);
  await assert.rejects(runLabFlowTarget(sdk, TARGET), (error: unknown) => error instanceof RunnerFailure && /closed before the run ended/u.test(error.message));
  assert.equal(calls.some(([name]) => name === "getRunEvidence"), false);
});

test("the Lab's abort stops the run through the SDK, and is reported as an abort", async () => {
  const controller = new AbortController();
  const { sdk, calls } = sdkOf([], { onFollow: () => controller.abort() });
  await assert.rejects(runLabFlowTarget(sdk, TARGET, { signal: controller.signal }), (error: unknown) => error instanceof RunnerFailure && error.details?.bounded === "abort");
  assert.deepEqual(calls.filter(([name]) => name === "stop"), [["stop", "fluxnode.run.one"]]);
});

test("a run is judged from its evidence as the Lab's judges read any run", async () => {
  const { sdk } = sdkOf([{ type: "ended" }]);
  const outcome = await executeLabFlowRun(sdk, { target: TARGET, actionTypes: new Map([["node.one", "web.dom.click"]]) });
  assert.equal(outcome.status, "succeeded");
  assert.deepEqual(outcome.actions.map((action) => [action.actionType, action.nodeId]), [["web.dom.click", "node.one"]]);
  assert.equal(outcome.fluxNode.runId, "fluxnode.run.one");
});
