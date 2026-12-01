import assert from "node:assert/strict";
import test from "node:test";
import { resolveScenarioWorkflow } from "@fluxiq-web-extension/test-contracts";
import { RunnerFailure } from "../../../../failure.js";
import type { LabRunEvidence } from "../../../fluxnode-run/index.js";
import { resetProducerResponse } from "../../../tests/support/index.js";
import { resolveCreatedFlowRequest } from "../../request.js";
import { catalogScenario, datasetTask, PAGE_ONE_RECORDS } from "../../tests/scenario-fixture.js";
import { labCreatedFluxNodeName, runCreatedFlowLane, type CreatedFlowLaneEvidence, type CreatedFlowLaneIncomplete, type CreatedFlowLaneInput } from "../index.js";

// The created-Flow lane on FluxNode runs, against stand-ins for the SDK and Core's reads: the first run is the chat's (or
// the Lab's own, test-only), later runs are the saved Flow run as itself, and every judgement comes from run evidence.

type RunOptions = { runId: string; status?: "achieved" | "budget_out" | "stopped" | "waiting_for_person"; waitingReason?: "person" | "setup"; waitingFor?: string; path?: "explored" | "replayed" | "repaired"; rows?: Array<Record<string, string>>; startedFrom?: string; calls?: number };

/** A FluxNode run's evidence as Core answers it: ended, one attempt, its trail and its datasets. */
function evidence(options: RunOptions): LabRunEvidence {
  const status = options.status ?? "achieved";
  const path = options.path ?? "explored";
  const rows = options.rows ?? PAGE_ONE_RECORDS;
  const calls = options.calls ?? (path === "explored" ? 4 : 0);
  return {
    runId: options.runId, name: "chat.synthetic", state: status, startedAt: 1_000, cost: { calls, tokens: calls * 100, usd: calls * 0.001 }, projectId: "project-1", flowId: "flow-1",
    result: {
      runId: options.runId, name: "chat.synthetic", flowId: "flow-1", flowPath: "nodes/chat/synthetic", status, verdict: { label: "unverified" }, path,
      cost: { calls, tokens: calls * 100, usd: calls * 0.001 }, timings: { startedAt: 1_000, endedAt: 2_000, durationMs: 1_000 }, projectId: "project-1", attemptId: `${options.runId}.attempt`,
      ...(status === "waiting_for_person" ? { waitingFor: "A person must act.", waitingReason: options.waitingReason ?? "person", resumeHandle: "resume-handle-0123456789" } : {}),
    },
    events: [],
    attempts: [{
      attemptId: `${options.runId}.attempt`, flowId: "flow-1", ordinal: 1, route: path === "explored" ? "explore" : "run_flow", path, status: status === "stopped" ? "stopped_by_person" : status,
      ...(options.waitingFor ? { waitingFor: options.waitingFor } : {}),
      ...(options.startedFrom ? { startedFrom: { route: "use", attemptId: "first.attempt", stepsDigest: options.startedFrom } } : {}),
      spend: { calls, inputTokens: 0, outputTokens: 0, usd: calls * 0.001, ms: 10 }, budgetUsd: 5, liveSteps: 2, loopsCaught: [], startedAt: 1_000, endedAt: 2_000, sessionRunId: `${options.runId}.session`,
      trail: [{ did: "web.dom.extract_list", framework: { status: "succeeded" } }], steps: [], actions: [], runtimeEvents: [], flowRuns: [],
      datasets: rows.length ? [{ datasetId: `${options.runId}.rows`, runId: `${options.runId}.session`, recordCount: rows.length, summary: { nodeIds: ["node.read"], truncated: false, invalidCount: 0 }, schema: {}, rows }] : [],
    }],
    gaps: [],
  } as unknown as LabRunEvidence;
}

type Harness = { input: CreatedFlowLaneInput; calls: string[]; recorded: CreatedFlowLaneEvidence[]; incomplete: CreatedFlowLaneIncomplete[] };

/** The lane's stand-ins: `runs` are the FluxNode runs in the order they start, the first being the chat's. */
function harness(runs: LabRunEvidence[], overrides: Partial<CreatedFlowLaneInput> = {}): Harness {
  const calls: string[] = [];
  const recorded: CreatedFlowLaneEvidence[] = [];
  const incomplete: CreatedFlowLaneIncomplete[] = [];
  const byId = new Map(runs.map((run) => [run.runId, run]));
  let listed = 0;
  let next = 1;
  const version = 1;
  const request = resolveCreatedFlowRequest(catalogScenario, datasetTask());
  const workflow = resolveScenarioWorkflow(catalogScenario, request.workflowId === undefined ? {} : { workflowId: request.workflowId });
  const sdk = {
    listRuns: async () => {
      listed += 1;
      return { runs: listed === 1 ? [] : [{ runId: runs[0]!.runId, name: "chat.synthetic" }] };
    },
    follow: async function* (runId: string) {
      calls.push(`follow ${runId}`);
      yield { type: "ended" };
    },
    getRunEvidence: async (runId: string) => {
      calls.push(`evidence ${runId}`);
      return byId.get(runId)!;
    },
    run: async (node: { name: string }) => {
      calls.push(`run ${node.name}`);
      const first = runs[0]!;
      return { runId: first.runId, status: first.result!.status, path: first.result!.path, flowId: "flow-1", cost: first.cost, timings: { durationMs: 1 }, outputs: null };
    },
    startFlowRun: async (flowId: string, home: string) => {
      const run = runs[next++]!;
      calls.push(`startFlowRun ${flowId} ${home} -> ${run.runId}`);
      return { runId: run.runId, state: "running" };
    },
    stop: async () => { throw new Error("nothing is stopped here"); },
    exportFlow: async (target: string | { flowId: string; home: string }) => {
      calls.push(`export ${typeof target === "string" ? target : `${target.flowId}@${target.home}`}`);
      // A replay leaves the Flow as it stood, so every export names the same version and steps.
      return { flowId: "flow-1", flowVersion: version, stepsDigest: "digest-1" };
    },
  };
  const control = {
    async automationStudioCall(endpoint: string): Promise<unknown> {
      calls.push(endpoint);
      if (endpoint === "get-flow") return { flow: { nodes: [], edges: [] } };
      if (endpoint === "list-flow-subflows") return { subflows: [] };
      if (endpoint === "list-conversations") return { conversations: [] };
      throw new Error(`the lane makes no ${endpoint} call`);
    },
  };
  const input: CreatedFlowLaneInput = {
    sdk: sdk as unknown as CreatedFlowLaneInput["sdk"], control, projectId: "project-1", request, workflow,
    scenarioOrigin: "http://127.0.0.1:41000", startLocation: "http://127.0.0.1:41000/scenarios/product-catalog/", runToken: "token", secrets: [],
    entry: { kind: "chat", authorizeChat: async () => { calls.push("authorize"); }, chat: { panelInput: "trusted", type: async () => { calls.push("type"); }, shows: async () => "Here are the rows." }, wait: { pollMs: 0, startMs: 1_000, sleep: async () => undefined } },
    fluxNode: { name: labCreatedFluxNodeName("catalog-first-page", "run-1"), budgetUsd: 5 },
    laterAttempts: 1,
    settleRun: async (run, phase) => { calls.push(`settle ${phase} ${run.runId}`); },
    prepareFlowPage: async (moment) => { calls.push(`prepare ${moment}`); },
    recordEvidence: async (lane) => { recorded.push(lane); },
    recordIncompleteEvidence: async (lane) => { incomplete.push(lane); },
    judgeFinalState: async () => ({ held: true, unheldFacts: [] }),
    fetchLab: async (_url, init) => {
      calls.push(`reset ${init.method}`);
      return resetProducerResponse(init.method) as unknown as Awaited<ReturnType<NonNullable<CreatedFlowLaneInput["fetchLab"]>>>;
    },
    ...overrides,
  };
  return { input, calls, recorded, incomplete };
}

test("a chat task's run saves the Flow, a later run of it continues from it, and the right rows pass, all from run evidence", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first" }), evidence({ runId: "fluxnode.later", path: "replayed", startedFrom: "digest-1" })]);
  const lane = await runCreatedFlowLane(lab.input);
  assert.ok("run" in lane);
  assert.equal(lane.flowId, "flow-1");
  assert.equal(lane.oracles.records, "held");
  assert.equal(lane.observation.flowCreated, true);
  assert.deepEqual(lane.laterAttempts.map((attempt) => [attempt.ordinal, attempt.continuation, attempt.path, attempt.modelCalls]), [[2, "proven", "replayed", 0]]);
  assert.equal(lane.run.fluxNode.runId, "fluxnode.later");
  assert.equal(lane.graph.read, "no_action_nodes", "an answer-first Flow's steps are not graph nodes, and the snapshot says so");
  assert.equal(lane.graph.ownPage, null);
  assert.equal(lab.recorded.length, 1);
  assert.equal(lab.incomplete.length, 0);
  // The order is the product's: the page, the key, the message, the run followed, settled, then the saved Flow run as itself.
  const order = lab.calls.filter((call) => !call.startsWith("export") && call !== "get-flow" && call !== "list-flow-subflows" && call !== "list-conversations" && !call.startsWith("reset GET"));
  assert.deepEqual(order, ["prepare build", "authorize", "type", "follow fluxnode.first", "evidence fluxnode.first", "settle first fluxnode.first", "reset POST", "prepare playback", "startFlowRun flow-1 project-1 -> fluxnode.later", "follow fluxnode.later", "evidence fluxnode.later", "settle later fluxnode.later"]);
  assert.ok(lab.calls.includes("export flow-1@project-1"), "the saved Flow is read by its id from its own project");
});

test("--replays adds later runs, each proven to continue from the one before it", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first" }), evidence({ runId: "fluxnode.two", path: "replayed" }), evidence({ runId: "fluxnode.three", path: "replayed", calls: 1 })], { laterAttempts: 2 });
  const lane = await runCreatedFlowLane(lab.input);
  assert.ok("run" in lane);
  assert.deepEqual(lane.laterAttempts.map((attempt) => [attempt.ordinal, attempt.runId, attempt.continuation, attempt.modelCalls]), [[2, "fluxnode.two", "proven", 0], [3, "fluxnode.three", "proven", 1]]);
  assert.equal(lane.run.fluxNode.runId, "fluxnode.three", "the last later run is the one judged");
  assert.equal(lab.recorded.length, 1, "published once");
});

test("a later run that explored again breaks the continuation: it is published with its measurement, then fails", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first" }), evidence({ runId: "fluxnode.later", path: "explored", calls: 3 })]);
  await assert.rejects(runCreatedFlowLane(lab.input), (error: unknown) => error instanceof RunnerFailure && error.details?.code === "lab.continuation_broken" && /did not replay the Flow attempt 1 saved \(it explored again\)/u.test(error.message));
  assert.equal(lab.recorded.length, 1);
  assert.equal(lab.recorded[0]!.laterAttempts[0]!.continuation, "broken");
});

test("a later run that began from other steps than the saved ones breaks the continuation", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first" }), evidence({ runId: "fluxnode.later", path: "replayed", startedFrom: "digest-other" })]);
  await assert.rejects(runCreatedFlowLane(lab.input), /began from steps digest-other, not the steps attempt 1 saved \(digest-1\)/u);
});

test("wrong rows fail the records oracle, after the run is published", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first" }), evidence({ runId: "fluxnode.later", path: "replayed", rows: [{ name: "Lamp", price: "$99" }] })]);
  await assert.rejects(runCreatedFlowLane(lab.input), RunnerFailure);
  assert.equal(lab.recorded[0]!.oracles.records, "failed");
  assert.equal(lab.recorded[0]!.observation.oracleVerdict, "failed");
});

test("a missing model key is the first run waiting for setup: a setup failure, recorded, with no Flow run", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first", status: "waiting_for_person", waitingReason: "setup", rows: [] })]);
  await assert.rejects(runCreatedFlowLane(lab.input), (error: unknown) => error instanceof RunnerFailure && error.category === "environment.missing" && error.details?.code === "lab.fluxnode_waiting_for_setup" && error.details?.waitingReason === "setup");
  assert.equal(lab.calls.some((call) => call.startsWith("startFlowRun")), false);
  assert.equal(lab.incomplete.length, 1);
  assert.equal(lab.incomplete[0]!.stoppedAt, "first-run");
  assert.deepEqual(lab.incomplete[0]!.build, { outcome: "waiting_for_person", runId: "fluxnode.first" });
  assert.equal(lab.incomplete[0]!.review, null);
});

test("a first run that saved no Flow, with no answer to score, fails in words and runs nothing more", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first", status: "budget_out", rows: [] })]);
  await assert.rejects(runCreatedFlowLane(lab.input), (error: unknown) => error instanceof RunnerFailure && error.details?.code === "lab.fluxnode_no_saved_flow" && /ended budget_out and saved no Flow/u.test(error.message));
  assert.equal(lab.calls.some((call) => call.startsWith("startFlowRun")), false);
});

test("a run that stops to ask for permission on a task that declares no permission point fails as permission.required", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first", status: "waiting_for_person", waitingFor: "permission", rows: [] })]);
  await assert.rejects(runCreatedFlowLane(lab.input), (error: unknown) => error instanceof RunnerFailure && error.details?.outcome === "permission.required" && error.details?.permissionPoint === "no_point_declared");
});

test("a direct run is the Lab's own FluxNode through the SDK, never the chat, and its saved Flow continues the same way", async () => {
  const lab = harness([evidence({ runId: "fluxnode.first" }), evidence({ runId: "fluxnode.later", path: "replayed" })], { entry: { kind: "direct-api", authorize: async () => undefined } });
  const lane = await runCreatedFlowLane(lab.input);
  assert.ok("run" in lane);
  assert.equal(lane.buildEntry, "direct-api");
  assert.ok(lab.calls.includes("run lab.catalog-first-page.run-1"));
  assert.equal(lab.calls.includes("type"), false);
});

test("the lane needs at least one later run, and a workflow that is its task's", async () => {
  await assert.rejects(runCreatedFlowLane(harness([], { laterAttempts: 0 }).input), /at least one later attempt/u);
  const other = harness([]);
  await assert.rejects(runCreatedFlowLane({ ...other.input, workflow: { ...other.input.workflow, workflowId: "paginated-extraction" } }), /handed a workflow other than the one its task resolved to/u);
});

test("a direct run's FluxNode name is Core's spelling of the task and the run", () => {
  assert.equal(labCreatedFluxNodeName("Catalog First Page", "run-ABC.1"), "lab.catalog-first-page.run-abc-1");
  assert.equal(labCreatedFluxNodeName("--", "run"), "lab.x.run");
});
