import assert from "node:assert/strict";
import test from "node:test";
import type { ExpectedAction } from "@fluxiq-web-extension/test-contracts";
import { executeExistingPersistedFlow, existingFlowCancellationReport, preflightExistingFluxIQ, type ExistingFlowSdk } from "../existing-flow-run.js";
import { RunnerFailure } from "../failure.js";
import { assertFlowActions } from "../flow-lane/index.js";
import type { ExistingTargetConfiguration } from "../target-config.js";

const target: ExistingTargetConfiguration = {
  mode: "existing", baseUrl: "https://panel.example.test", projectId: "project.web", flowId: "flow.main",
  credentials: { username: "runner", password: "secret", authorizationPin: "123456" },
};
const project = { id: "project.web", name: "Web", description: "", domainId: "web-automation", createdAt: 1, updatedAt: 2 };
const flow = { flowId: "flow.main", projectId: "project.web", name: "Main", updatedAt: 2, contentHash: "a".repeat(64), document: {} };
const summary = { runId: "run.one", projectId: "project.web", flowId: "flow.main", status: "succeeded", routeDecisionCount: 0, subflowEntryCount: 0, actionAttemptCount: 1, updatedAt: 4 };
// Core's real shape: every recorded action shares the `builtin.policy.action`
// node definition and the attempt drops the node's inputs, so the node's
// `parameterValues.outputId` is the only place the action it ran survives.
const action = { attemptId: "attempt.one", nodeId: "node.one", definitionId: "builtin.policy.action", order: 0, status: "succeeded", startedAt: 2, finishedAt: 3 };
const flowNodes = [{ id: "node.one", definitionId: "builtin.policy.action", parameterValues: { outputId: "web.dom.type" } }];
function client(overrides: Record<string, unknown> = {}) {
  return {
    validateCurrentSession: async () => ({ identityEndpointAvailable: false }),
    requireProject: async () => project,
    listFlowSummaries: async () => [{ flowId: "flow.main" }],
    getExactFlow: async () => flow,
    automationStudioCall: async (endpoint: string) => {
      if (endpoint === "get-flow") return { flow: { nodes: flowNodes } };
      if (endpoint === "list-flow-subflows") return { subflows: [] };
      throw new Error(`unexpected Automation Studio endpoint ${endpoint}`);
    },
    gatewayDiscovery: async () => ({ enabled: true, listening: true, publicUrl: "wss://panel.example.test/client", sessionCount: 0, pairingCount: 0, trustedClientCount: 0 }),
    ...overrides,
  } as any;
}

/** The run, as a stand-in SDK plays it: the Flow started as itself, followed to `ended`, read back as evidence. */
function sdk(options: { attempts?: unknown[]; status?: string; follow?: () => AsyncGenerator<{ type: string }>; state?: string } = {}) {
  const calls: Array<[string, ...unknown[]]> = [];
  const attempts = options.attempts ?? [action];
  const stand: ExistingFlowSdk = {
    startFlowRun: async (flowId: string, home: string, request: unknown) => {
      calls.push(["startFlowRun", flowId, home, request]);
      return { runId: "fluxnode.run.one", state: "running" };
    },
    follow: options.follow ?? async function* () { yield { type: "ended" }; },
    stop: async (runId: string) => {
      calls.push(["stop", runId]);
      return {};
    },
    getRun: async () => ({ state: options.state ?? "stopped" }),
    getRunEvidence: async (runId: string) => ({
      runId, name: "main-task", state: options.status ?? "achieved", startedAt: 1, cost: {}, projectId: "project.web", flowId: "flow.main", events: [], gaps: [],
      result: { status: options.status ?? "achieved", attemptId: "attempt.lab", projectId: "project.web" },
      attempts: [{ attemptId: "attempt.lab", flowId: "flow.main", ordinal: 2, route: "run_flow", path: "replayed", status: "achieved", spend: { calls: 0, inputTokens: 0, outputTokens: 0, usd: 0, ms: 0 }, budgetUsd: 1, liveSteps: 1, loopsCaught: [], startedAt: 1, sessionRunId: "run.one",
        runDetail: { summary: { ...summary, actionAttemptCount: attempts.length }, actionAttempts: attempts, routeDecisions: [], subflows: [] }, actions: attempts, runtimeEvents: [], datasets: [], trail: [], steps: [] }],
    }),
  } as unknown as ExistingFlowSdk;
  return { sdk: stand, calls };
}

const run = (expected: ExpectedAction[] = [], controlOverrides: Record<string, unknown> = {}, sdkOptions: Parameters<typeof sdk>[0] = {}) =>
  executeExistingPersistedFlow(client(controlOverrides), target, "facility.one", {}, expected, { sdk: sdk(sdkOptions).sdk });

test("preflights exact project, Flow, and discoverable gateway", async () => {
  const value = await preflightExistingFluxIQ(client(), target);
  assert.equal(value.flow.contentHash, "a".repeat(64));
  assert.equal(value.gatewayUrl, "wss://panel.example.test/client");
  assert.equal(value.sessionIdentityVerified, false);
  await assert.rejects(
    () => preflightExistingFluxIQ(client({ gatewayDiscovery: async () => ({ enabled: true, listening: true, publicUrl: "ws://gateway.example.test/client" }) }), target),
    (error: unknown) => error instanceof RunnerFailure && error.category === "gateway.connection" && /transport policy/.test(error.message),
  );
});

test("runs the stored Flow as itself in its project, and reads the run back from its evidence", async () => {
  const { sdk: stand, calls } = sdk();
  const value = await executeExistingPersistedFlow(client(), target, "facility.one", { query: "earbuds" }, [{ action: "web.dom.type", outcome: "succeeded" }], { sdk: stand });
  assert.deepEqual(calls[0], ["startFlowRun", "flow.main", "project.web", { inputs: { query: "earbuds" } }]);
  assert.equal(value.runId, "run.one");
  assert.equal(value.fluxNodeRunId, "fluxnode.run.one");
  assert.equal(value.actions[0]?.status, "succeeded");
  assert.equal(value.detail.summary.flowId, "flow.main");
});

test("a run that did not achieve its result, or met a failure it did not recover from, fails the lane", async () => {
  await assert.rejects(() => run([], {}, { status: "budget_out" }), /ended budget_out/u);
  const failure = { category: "target_not_found", code: "web.target.not_found", retryable: true };
  await assert.rejects(() => run([], {}, { attempts: [{ ...action, status: "failed", failure }] }), (error: unknown) => error instanceof RunnerFailure && error.category === "action.dispatch" && /did not recover from: target_not_found/u.test(error.message));
  // A node Core retried and then ran is not a fault.
  const retried = await run([], {}, { attempts: [{ ...action, status: "failed", failure }, { ...action, attemptId: "attempt.two", order: 1 }] });
  assert.equal(retried.status, "succeeded");
});

test("the existing and clone lanes judge an expected action by the Flow lane's own rule", async () => {
  // The same attempt as the Flow lane holds it. This lane must throw exactly
  // what `assertFlowActions` throws, or not throw, for every expectation.
  const flowLaneAttempts = [{ actionType: "web.dom.type", nodeId: "node-1", attemptIndex: 0, startedAt: new Date(2).toISOString(), durationMs: 1, status: "succeeded" as const, failure: null }];
  const verdictOf = (error: unknown) => error instanceof RunnerFailure ? { category: error.category, message: error.message, details: error.details } : error;
  const cases: ExpectedAction[][] = [
    [{ action: "web.dom.type" }],
    [{ action: "web.dom.type", outcome: "succeeded" }],
    [{ action: "web.dom.click" }],
    [{ action: "web.dom.click", outcome: "succeeded" }],
    [{ action: "web.dom.type", outcome: "failed" }],
  ];
  for (const expected of cases) {
    let flowLane: unknown;
    try { assertFlowActions(expected, flowLaneAttempts); } catch (error) { flowLane = error; }
    const existingLane = await run(expected).then(() => undefined, (error: unknown) => error);
    assert.deepEqual(verdictOf(existingLane), verdictOf(flowLane), `expectation ${JSON.stringify(expected)}`);
  }
});

test("an expected action is matched through the node id, not the shared definition id", async () => {
  const value = await run([{ action: "web.dom.type", outcome: "succeeded" }]);
  assert.equal(value.actions[0]?.definitionId, "builtin.policy.action");
  await assert.rejects(() => run([{ action: "builtin.policy.action", outcome: "succeeded" }]), (error: unknown) => error instanceof RunnerFailure && /did not produce a builtin\.policy\.action action/.test(error.message) && /web\.dom\.type:succeeded/.test(error.message));
  // A node the Flow does not declare keeps the definition id as its fallback.
  const native = { ...action, nodeId: "node.native", definitionId: "web.dom.wait" };
  assert.equal((await run([{ action: "web.dom.wait", outcome: "succeeded" }], {}, { attempts: [native] })).status, "succeeded");
});

test("the execution carries the action-type map so the run manifest can label attempts", async () => {
  assert.equal((await run([{ action: "web.dom.type", outcome: "succeeded" }])).actionTypes.get("node.one"), "web.dom.type");
  assert.equal((await run()).actionTypes.size, 0);
});

test("a bounded failure after the run began stops the run once and reports whether Core shows it stopped", async () => {
  const original = new RunnerFailure("runtime.behavior", "The Lab stopped FluxNode run fluxnode.run.one before it ended", { details: { bounded: "abort" } });
  const { sdk: stand, calls } = sdk({ follow: async function* () { throw original; } });
  let caught: unknown;
  try { await executeExistingPersistedFlow(client(), target, "facility.abort", {}, [], { sdk: stand }); } catch (error) { caught = error; }
  assert.equal(caught, original);
  assert.equal(calls.filter(([name]) => name === "stop").length, 1);
  assert.deepEqual(existingFlowCancellationReport(caught), { failure: "abort", runId: "fluxnode.run.one", cancellation: "confirmed" });
  const unconfirmed = sdk({ follow: async function* () { throw original; }, state: "running" });
  try { await executeExistingPersistedFlow(client(), target, "facility.abort", {}, [], { sdk: unconfirmed.sdk }); } catch (error) { caught = error; }
  assert.equal(existingFlowCancellationReport(caught)?.cancellation, "unconfirmed");
  assert.equal(JSON.stringify(existingFlowCancellationReport(caught)).includes(target.credentials.password), false);
});

test("does not stop anything when a bounded failure comes before a run exists", async () => {
  const original = new RunnerFailure("runtime.behavior", "FluxIQ request get-flow timed out after 10ms", { details: { bounded: "timeout" } });
  const { sdk: stand, calls } = sdk();
  // The node read an expectation needs comes before the run, so its timeout leaves no run to stop.
  const control = client({ automationStudioCall: async () => { throw original; } });
  await assert.rejects(() => executeExistingPersistedFlow(control, target, "facility.start-timeout", {}, [{ action: "web.dom.type" }], { sdk: stand }), (error) => error === original);
  assert.deepEqual(calls, []);
  assert.deepEqual(existingFlowCancellationReport(original), { failure: "timeout", cancellation: "not-attempted" });
});
