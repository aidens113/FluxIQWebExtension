import assert from "node:assert/strict";
import test from "node:test";
import type { LabFlowRunSdk } from "../../flow-lane/index.js";
import { runProviderFreeReplayFlow } from "../run-flow.js";

test("lab replay runs the saved Flow as itself and reports the model calls Core counted for the ended run", async () => {
  const calls: unknown[][] = [];
  const runDetail = { summary: { runId: "run.unit", status: "succeeded" }, actionAttempts: [{ attemptId: "attempt.unit", nodeId: "node.unit", definitionId: "unit.output", order: 0, status: "succeeded", startedAt: 1, finishedAt: 2 }], interventions: [], metadata: { resultVerification: { status: "unverified" } } };
  const sdk = {
    startFlowRun: async (...args: unknown[]) => {
      calls.push(["startFlowRun", ...args]);
      return { runId: "fluxnode.unit", state: "running" };
    },
    follow: async function* () { yield { type: "ended" }; },
    stop: async () => ({}),
    getRunEvidence: async (runId: string) => ({
      runId, name: "unit", state: "achieved", startedAt: 1, cost: {}, projectId: "project.unit", events: [], gaps: [],
      result: { status: "achieved", attemptId: "attempt.lab", projectId: "project.unit" },
      attempts: [{ attemptId: "attempt.lab", flowId: "flow.unit", ordinal: 2, route: "run_flow", path: "replayed", status: "achieved", spend: { calls: 0, inputTokens: 0, outputTokens: 0, usd: 0, ms: 0 }, budgetUsd: 1, liveSteps: 1, loopsCaught: [], startedAt: 1, sessionRunId: "run.unit", runDetail, actions: [], runtimeEvents: [], datasets: [], trail: [], steps: [] }],
    }),
  } as unknown as LabFlowRunSdk;
  const run = await runProviderFreeReplayFlow({ origin: "https://panel.example.test", sessionCookieValue: () => "unused" }, { projectId: "project.unit", flowId: "flow.unit", facilityRunId: "replay.unit", actionTypes: new Map(), inputs: { scenarioId: "s" }, sdk });
  assert.deepEqual(calls, [["startFlowRun", "flow.unit", "project.unit", { inputs: { scenarioId: "s" } }]]);
  assert.equal(run.runId, "run.unit");
  assert.equal(run.resultVerification, "unverified");
  assert.equal(run.fluxNode.modelCalls, 0);
  assert.equal(run.harnessActivations, 0);
});
