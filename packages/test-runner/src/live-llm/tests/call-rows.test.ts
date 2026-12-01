import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DEFAULT_LLM_PROVIDER, DEFAULT_LLM_LAB_BUDGET, DEFAULT_LLM_MODEL, LLM_LAB_SCHEMA_VERSION, type LlmExecutionProfile } from "@fluxiq-web-extension/test-contracts";
import { flowPurse } from "./flow-purse.js";
import { fluxNodeEvidence } from "./fluxnode-evidence.js";
import { planAtLabCeiling } from "./lab-ceiling.js";
import { LiveLlmRun } from "../live-llm-run.js";

// `run-musp8nz1-dbd3905a` and `run-musq0b1m-0472cfa0`: the snapshot's per-call rows once held only what the settled
// phase itemized, with no row for the chat's call or the judges', while every one of those calls' `meta.json` in
// `steps/` named its request id and task kind. The snapshot's rows are the step log's; a FluxNode run's evidence
// carries counts, never rows.

const profile: LlmExecutionProfile = {
  schemaVersion: LLM_LAB_SCHEMA_VERSION, profileId: "lab-create", mode: "live", provider: DEFAULT_LLM_PROVIDER, model: DEFAULT_LLM_MODEL, task: "create-flow",
  scenarioNetworkPolicy: "loopback-only", providerEgressPolicy: "core-trusted-provider-only", externalSideEffects: false, approvalMode: "manual",
  retainRawPrompts: false, retainRawResponses: false, maxConcurrentRuns: 1, budget: { ...DEFAULT_LLM_LAB_BUDGET },
};

// Core's purse counts the same four calls the step log lists: the chat's, the run's two and its judge.
const purse = { async getFlowSpend() { return flowPurse({ chat: [1, 0.00119988], build: [2, 0.018550884], judge: [1, 0.0021] }); } };

type Meta = { kind: string; requestId: string | null; taskKind: string; phase: string; part: string | null; inputTokens: number; outputTokens: number; costUsd: number };
const metas: Meta[] = [
  { kind: "chat", requestId: null, taskKind: "panel_command", phase: "chat", part: null, inputTokens: 1_584, outputTokens: 78, costUsd: 0.00119988 },
  { kind: "decide", requestId: "llm.evidence_tool_decision.851c", taskKind: "evidence_tool_decision", phase: "explore", part: "creation", inputTokens: 13_787, outputTokens: 48, costUsd: 0.00919446 },
  { kind: "decide", requestId: "llm.evidence_tool_decision.9a10", taskKind: "evidence_tool_decision", phase: "explore", part: "creation", inputTokens: 14_891, outputTokens: 133, costUsd: 0.009356424 },
  { kind: "judge", requestId: "llm.answer_judge.77d2", taskKind: "answer_judge", phase: "judge", part: "creation", inputTokens: 3_000, outputTokens: 200, costUsd: 0.0021 },
];

test("live-llm.json lists every call the step log holds, each with its request id and task kind, the chat's and the judge's included", async (t) => {
  const steps = await mkdtemp(path.join(os.tmpdir(), "fluxiq-step-log-calls-"));
  t.after(() => rm(steps, { recursive: true, force: true }));
  for (const [index, meta] of metas.entries()) {
    const folder = path.join(steps, `${String(index * 2 + 1).padStart(4, "0")}-${meta.kind}`);
    await mkdir(folder);
    await writeFile(path.join(folder, "meta.json"), JSON.stringify({ step: index * 2 + 1, kind: meta.kind, provider: DEFAULT_LLM_PROVIDER, model: DEFAULT_LLM_MODEL, requestId: meta.requestId, taskKind: meta.taskKind, stage: null, part: meta.part, phase: meta.phase, usage: { inputTokens: meta.inputTokens, outputTokens: meta.outputTokens }, costUsd: meta.costUsd }));
    // A tool step between them names no provider, and one still being written has no meta yet: neither is a call.
    await mkdir(path.join(steps, `${String(index * 2 + 2).padStart(4, "0")}-tool-core.run_node`));
  }
  const run = new LiveLlmRun(planAtLabCeiling(profile), { name: "CLAUDE_API_KEY", source: "test", value: "test-provider-credential-value" });
  run.readStepLogFrom(steps);
  const written: Array<{ path: string; value: unknown }> = [];
  await run.settleFluxNodeRun(fluxNodeEvidence({ calls: 4, usd: 0.0308 }), "first", { control: purse, projectId: "project-1" }, { writeStructured: async (bundlePath, value) => { written.push({ path: bundlePath, value }); } }, async () => undefined);
  const snapshot = written.filter(entry => entry.path === "snapshots/live-llm.json").at(-1)?.value as Record<string, any>;
  const rows = snapshot.observed.observedCalls as Array<Record<string, unknown>>;
  assert.equal(rows.length, 4, "one row per call in the step log, none twice");
  assert.deepEqual(rows.map(row => [row.requestId, row.taskKind, row.provider, row.model, row.inputTokens, row.outputTokens, row.totalTokens, row.estimatedCostUsd]), metas.map(meta => [meta.requestId, meta.taskKind, DEFAULT_LLM_PROVIDER, DEFAULT_LLM_MODEL, meta.inputTokens, meta.outputTokens, meta.inputTokens + meta.outputTokens, meta.costUsd]));
  assert.equal(snapshot.observed.perCallRecords, "recorded");
  assert.equal(snapshot.observed.unrecordedCalls, 0);
  assert.equal(snapshot.observed.calls, 4, "the total beside the rows is the purse's");
  // The run's own record is Core's count, untouched by the rows.
  assert.deepEqual(snapshot.fluxNodeRuns.map((entry: Record<string, any>) => [entry.runId, entry.phase, entry.cost.calls]), [["fluxnode.run.one", "first", 4]]);
});

test("a call the step log says ran on another model fails the run, after the snapshot is written", async (t) => {
  const steps = await mkdtemp(path.join(os.tmpdir(), "fluxiq-step-log-stray-"));
  t.after(() => rm(steps, { recursive: true, force: true }));
  await mkdir(path.join(steps, "0001-decide"));
  await writeFile(path.join(steps, "0001-decide", "meta.json"), JSON.stringify({ provider: DEFAULT_LLM_PROVIDER, model: "some-other-model", requestId: "llm.decide.1", taskKind: "evidence_tool_decision", usage: { inputTokens: 10, outputTokens: 1 }, costUsd: 0.0001 }));
  const run = new LiveLlmRun(planAtLabCeiling(profile), { name: "CLAUDE_API_KEY", source: "test", value: "test-provider-credential-value" });
  run.readStepLogFrom(steps);
  const written: string[] = [];
  await assert.rejects(run.settleFluxNodeRun(fluxNodeEvidence({ calls: 1, usd: 0.0001 }), "first", {}, { writeStructured: async (bundlePath) => { written.push(bundlePath); } }, async () => undefined), /ran on .*\/some-other-model, not the authorized/u);
  assert.deepEqual(written, ["snapshots/live-llm.json"]);
});
