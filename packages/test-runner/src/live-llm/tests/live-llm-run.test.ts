import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DEFAULT_LLM_PROVIDER, DEFAULT_LLM_LAB_BUDGET, DEFAULT_LLM_MODEL, LLM_LAB_SCHEMA_VERSION, type LlmExecutionProfile } from "@fluxiq-web-extension/test-contracts";
import type { ExistingFlowSpend } from "../../existing-fluxiq-control.js";
import { RunnerFailure } from "../../failure.js";
import { flowPurse } from "./flow-purse.js";
import { fluxNodeEvidence } from "./fluxnode-evidence.js";
import { LAB_CEILING_USD, planAtLabCeiling } from "./lab-ceiling.js";
import { planLiveLlmExecution } from "../live-llm-plan.js";
import { beginLiveLlmRun, LiveLlmRun } from "../live-llm-run.js";

/**
 * One live run against a fake Core: install the key, settle each FluxNode run the lane followed from that run's own
 * evidence, and read back `snapshots/live-llm.json`. The fake answers only what a live run reads (the Flow's purse,
 * `get-flow-spend`, and the person's Secret Keys); its purse is what the test sets it to.
 */

const CREDENTIAL = { name: "CLAUDE_API_KEY", source: "test", value: "test-provider-credential-value" };

function profile(budget: Partial<LlmExecutionProfile["budget"]>): LlmExecutionProfile {
  return {
    schemaVersion: LLM_LAB_SCHEMA_VERSION,
    profileId: "lab-adapt",
    mode: "live",
    provider: DEFAULT_LLM_PROVIDER,
    model: DEFAULT_LLM_MODEL,
    task: "adapt",
    scenarioNetworkPolicy: "loopback-only",
    providerEgressPolicy: "core-trusted-provider-only",
    externalSideEffects: false,
    approvalMode: "manual",
    retainRawPrompts: false,
    retainRawResponses: false,
    maxConcurrentRuns: 1,
    budget: { ...DEFAULT_LLM_LAB_BUDGET, ...budget },
  };
}

const createFlow = (budget: Partial<LlmExecutionProfile["budget"]> = {}) => ({ ...profile(budget), task: "create-flow" as const });

function fakeCore(purse: ExistingFlowSpend | null = flowPurse({ build: [3, 0.003] })) {
  const keyCalls: string[] = [];
  const control = {
    async getFlowSpend(): Promise<ExistingFlowSpend | null> { return purse; },
    async reauthenticate(): Promise<void> {},
    async secretKeysCall(endpoint: string, payload: Record<string, unknown>): Promise<unknown> {
      keyCalls.push(endpoint);
      if (endpoint === "snapshot") return { keys: [] };
      return { id: "key-1", name: payload.name, kind: "llm", provider: payload.provider, metadata: payload.metadata, scope: "global", enabled: true };
    },
    async automationStudioCall(endpoint: string): Promise<unknown> { throw new Error(`a live run makes no ${endpoint} call: FluxNodes are the only way into Core`); },
  };
  return { control, keyCalls };
}

function recordingBundle() {
  const written: Array<{ path: string; value: Record<string, any> }> = [];
  const published: Array<Record<string, unknown>> = [];
  return {
    written, published,
    bundle: { writeStructured: async (bundlePath: string, value: unknown) => { written.push({ path: bundlePath, value: value as Record<string, any> }); } },
    publish: async (details: Record<string, unknown>) => { published.push(details); },
    snapshot: () => written.filter((entry) => entry.path === "snapshots/live-llm.json").at(-1)?.value,
  };
}

test("a run's --llm-permit is recorded, and a typed token budget is kept", () => {
  const run = new LiveLlmRun(planAtLabCeiling({ ...createFlow({ maxTotalTokensPerRun: DEFAULT_LLM_LAB_BUDGET.maxTotalTokensPerRequest * 3 }), permittedConsequences: ["create_new", "send_or_publish"] }), CREDENTIAL);
  assert.deepEqual(run.describe().permittedConsequences, ["send_or_publish", "create_new"]);
  assert.equal(run.describe().authorized.maxTotalTokensPerRun, DEFAULT_LLM_LAB_BUDGET.maxTotalTokensPerRequest * 3);
  assert.throws(() => run.assertChatBuildable(), /--llm-permit send_or_publish,create_new cannot reach a FluxNode run started from the extension's chat/u);
});

async function noKeyRepository(t: test.TestContext): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "fluxiq-live-run-no-key-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test("a live run refuses before a credential is read when its task or target does not fit", async (t) => {
  const repositoryRoot = await noKeyRepository(t);
  const begin = (task: LlmExecutionProfile["task"], targetMode: string) => beginLiveLlmRun({ profile: { ...profile({}), task }, repositoryRoot, environment: {}, targetMode });
  const retired = (error: unknown) => error instanceof RunnerFailure && error.category === "recording.contract" && error.details?.code === "automation.instruction_led_authoring_required";
  // The tasks that ran only on the retired recording-built Flow lane are refused by name with the path that replaced them.
  for (const task of ["diagnose", "adapt", "repair"] as const) {
    await assert.rejects(begin(task, "isolated"), retired, task);
    await assert.rejects(begin(task, "isolated"), new RegExp(`--llm-task ${task} ran against a Flow built from the run's recording[^]*--llm-task create-flow --instruction-task <task>[^]*pnpm lab replay`, "u"));
  }
  for (const targetMode of ["existing", "clone"]) {
    await assert.rejects(begin("create-flow", targetMode), new RegExp(`the ${targetMode} target's is not; use --target isolated or persistent-isolated`, "u"));
  }
  // Only once the task and the target fit does the missing credential refuse.
  await assert.rejects(begin("create-flow", "isolated"), (error: unknown) => error instanceof RunnerFailure && error.category === "environment.missing" && /CLAUDE_API_KEY is not set/u.test(error.message));
});

test("a create-flow run fits only a scenario run that carries an instruction task, and no other task fits any", () => {
  const create = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  assert.equal(create.createsFlow, true);
  create.assertLane({ creation: true });
  assert.throws(() => create.assertLane({ creation: false }), /needs an instruction task to build from/u);
  const adapt = new LiveLlmRun(planAtLabCeiling(profile({})), CREDENTIAL);
  assert.equal(adapt.createsFlow, false);
  for (const lane of [{ creation: false }, { creation: true }]) assert.throws(() => adapt.assertLane(lane), /--llm-task adapt ran against a Flow built from the run's recording/u);
  // A dry run's description names where the key was found, never the key.
  const described = create.describe();
  assert.equal(described.purpose, "build_and_adapt");
  assert.equal(described.coreAuthoringMode, "answer-first");
  assert.deepEqual(create.describeTask(), { task: "create-flow", purpose: "build_and_adapt" });
  assert.deepEqual(described.credentialSource, { name: "CLAUDE_API_KEY", from: "test" });
  assert.equal(JSON.stringify(described).includes(CREDENTIAL.value), false);
});

test("a chat run's per-build ceiling is Core's own, and a lower one that cannot reach the chat's run is refused", () => {
  const ceiling = LAB_CEILING_USD;
  const chat = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  assert.equal(chat.describe().authorized.maxTotalEstimatedCostUsd, ceiling, "the run's ceiling and every build's come from one function");
  assert.equal(chat.fluxNodeBudgetUsd, ceiling, "a direct run's FluxNode gets the same purse");
  chat.assertChatBuildable();
  const lowered = new LiveLlmRun(planAtLabCeiling(createFlow({ maxEstimatedCostUsd: ceiling / 2 })), CREDENTIAL);
  assert.equal(lowered.describe().authorized.maxTotalEstimatedCostUsd, ceiling / 2);
  assert.throws(() => lowered.assertChatBuildable(), (error: unknown) => error instanceof Error && error.message.includes(`held to FluxIQ's per-build ceiling of $${ceiling}, and --llm-max-cost-usd ${ceiling / 2} cannot reach the run the chat starts`));
});

// The explicit Core ceiling may lower the profile's whole-build allowance. It can never raise the Lab's declared budget.
test("a chat run passes at the lower ceiling the Lab started its Core with, and a higher one never raises the declared allowance", () => {
  const ceiling = Math.min(LAB_CEILING_USD, DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd) / 2;
  const lowered = new LiveLlmRun(planLiveLlmExecution(createFlow(), ceiling), CREDENTIAL);
  lowered.assertChatBuildable();
  assert.equal(lowered.describe().authorized.maxTotalEstimatedCostUsd, ceiling);
  const declared = DEFAULT_LLM_LAB_BUDGET.maxEstimatedCostUsd;
  const higher = new LiveLlmRun(planLiveLlmExecution(createFlow(), declared * 3), CREDENTIAL);
  assert.equal(higher.describe().authorized.maxTotalEstimatedCostUsd, declared);
  assert.throws(() => higher.assertChatBuildable(), (error: unknown) => error instanceof RunnerFailure && error.message.includes(`Pass --llm-max-cost-usd ${declared * 3} or --llm-cost-ceiling-usd ${declared},`));
});

test("the key install puts the run's key in the person's Secret Keys, and only a build run installs one", async () => {
  const core = fakeCore();
  const run = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  await run.chatBuildAuthorizer(core.control, { projectId: "project-1", authorizationPassword: "account-password" })();
  assert.deepEqual(core.keyCalls, ["snapshot", "create-key"]);
  const adapt = new LiveLlmRun(planAtLabCeiling(profile({})), CREDENTIAL);
  await assert.rejects(adapt.chatBuildAuthorizer(core.control, { projectId: "project-1", authorizationPassword: "account-password" })(), /A diagnose_and_adapt run cannot build a Flow/u);
  await assert.rejects(run.chatBuildAuthorizer(core.control, { projectId: "project-1" })(), /needs the account password/u);
});

test("a FluxNode run settles from its own evidence: its record, the Flow's purse, and the run's usage", async () => {
  const core = fakeCore(flowPurse({ chat: [1, 0.001], build: [3, 0.003] }));
  const run = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  const sink = recordingBundle();
  assert.equal(run.usage.calls, 0, "nothing is counted before a run settles");
  await run.settleFluxNodeRun(fluxNodeEvidence({ calls: 3, usd: 0.003 }), "first", { control: core.control, projectId: "project-1" }, sink.bundle, sink.publish);
  const snapshot = sink.snapshot()!;
  assert.equal(snapshot.coreAuthoringMode, "answer-first");
  assert.equal(snapshot.observed.calls, 4, "the whole run's calls are the purse's, the chat's included");
  assert.equal(snapshot.runSpend.source, "flow_purse");
  assert.deepEqual(snapshot.fluxNodeRuns.map((entry: Record<string, any>) => [entry.runId, entry.phase, entry.status, entry.path, entry.cost.calls, entry.attempts[0].route]), [["fluxnode.run.one", "first", "achieved", "explored", 3, "explore"]]);
  assert.equal(JSON.stringify(snapshot).includes(CREDENTIAL.value), false);
  assert.deepEqual(sink.published[0]?.fluxNodeRun, { runId: "fluxnode.run.one", phase: "first", status: "achieved", path: "explored" });
  assert.equal(run.usage.calls, 4);
  // A later run is listed beside the first, never folded into it.
  await run.settleFluxNodeRun(fluxNodeEvidence({ runId: "fluxnode.run.two", path: "replayed", calls: 1, usd: 0.001 }), "later", { control: core.control, projectId: "project-1" }, sink.bundle, sink.publish);
  assert.deepEqual(sink.snapshot()!.fluxNodeRuns.map((entry: Record<string, any>) => [entry.runId, entry.phase, entry.cost.calls]), [["fluxnode.run.one", "first", 3], ["fluxnode.run.two", "later", 1]]);
});

test("with no purse to read, the run's calls are what every settled run's evidence counted, and the snapshot says why", async () => {
  const run = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  const sink = recordingBundle();
  await run.settleFluxNodeRun(fluxNodeEvidence({ calls: 2, usd: 0.002 }), "first", {}, sink.bundle, sink.publish);
  await run.settleFluxNodeRun(fluxNodeEvidence({ runId: "fluxnode.run.two", path: "replayed", calls: 1, usd: 0.001 }), "later", {}, sink.bundle, sink.publish);
  assert.equal(sink.snapshot()!.runSpend.source, "flow_unknown");
  assert.equal(sink.snapshot()!.observed.calls, 3);
  assert.equal(run.usage.calls, 3);
});

test("a run over its per-build ceiling fails on the budget, after its spend is written", async () => {
  const run = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  const sink = recordingBundle();
  await assert.rejects(run.settleFluxNodeRun(fluxNodeEvidence({ calls: 3, usd: LAB_CEILING_USD * 2 }), "first", {}, sink.bundle, sink.publish), (error: unknown) => error instanceof RunnerFailure && error.category === "performance.budget");
  assert.equal(sink.snapshot()!.fluxNodeRuns.length, 1, "the overspent run is on record");
  // Each run is held to the ceiling on its own: two runs at 0.8 of it apiece pass.
  const each = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  await each.settleFluxNodeRun(fluxNodeEvidence({ usd: LAB_CEILING_USD * 0.8 }), "first", {}, sink.bundle, sink.publish);
  await each.settleFluxNodeRun(fluxNodeEvidence({ runId: "fluxnode.run.two", path: "replayed", usd: LAB_CEILING_USD * 0.8 }), "later", {}, sink.bundle, sink.publish);
});

test("a first run that reached no provider fails closed, unless it waits for setup, which the lane reports itself", async () => {
  const run = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  const sink = recordingBundle();
  await assert.rejects(run.settleFluxNodeRun(fluxNodeEvidence({ calls: 0, usd: 0, status: "budget_out" }), "first", {}, sink.bundle, sink.publish), /Live LLM run reached no provider[^]*ended budget_out and Core counted no model call/u);
  await run.settleFluxNodeRun(fluxNodeEvidence({ calls: 0, usd: 0, status: "waiting_for_person", waitingReason: "setup" }), "first", {}, sink.bundle, sink.publish);
  assert.equal(sink.snapshot()!.observed.gate.code, "fluxnode.waiting.setup");
  // A later run of the saved Flow that made no call is a deterministic replay, not a run that missed its provider.
  await run.settleFluxNodeRun(fluxNodeEvidence({ runId: "fluxnode.run.two", calls: 0, usd: 0, path: "replayed" }), "later", {}, sink.bundle, sink.publish);
});

test("a later run is held to what the scenario declared: a declared zero-call run that called the model fails", async () => {
  const run = new LiveLlmRun(planAtLabCeiling(createFlow()), CREDENTIAL);
  run.expectProviderCalls({ count: 0, because: "the runtime absorbs the change", declaredBy: { scenarioId: "scenario", workflowId: null, variantId: "drift" } });
  const sink = recordingBundle();
  // The first run explores, so the declaration never reaches it.
  await run.settleFluxNodeRun(fluxNodeEvidence({ calls: 3 }), "first", {}, sink.bundle, sink.publish);
  await run.settleFluxNodeRun(fluxNodeEvidence({ runId: "fluxnode.run.two", path: "replayed", calls: 0, usd: 0 }), "later", {}, sink.bundle, sink.publish);
  await assert.rejects(run.settleFluxNodeRun(fluxNodeEvidence({ runId: "fluxnode.run.three", path: "repaired", calls: 2 }), "later", {}, sink.bundle, sink.publish), /Declared provider calls exceeded: scenario\/primary\/drift declares that this run makes no provider call/u);
  assert.deepEqual(sink.snapshot()!.expectedProviderCalls, { count: 0, because: "the runtime absorbs the change", declaredBy: { scenarioId: "scenario", workflowId: null, variantId: "drift" } });
});
