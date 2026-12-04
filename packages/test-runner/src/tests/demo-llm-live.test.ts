import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { FIRST_LIVE_DIAGNOSIS_PROFILE, evaluateDemoLlmDiagnosis } from "../demo-llm-live.js";
import { DEFAULT_LLM_LAB_BUDGET, DEFAULT_LLM_PROVIDER, DEFAULT_LLM_MODEL } from "@fluxiq-web-extension/test-contracts";

const root = path.resolve(import.meta.dirname, "../../../..");
const summary = (runId: string, status: "failed" | "succeeded", interventions: number) => ({
  runId, projectId: "project.one", flowId: "flow.one", status,
  routeDecisionCount: 1, subflowEntryCount: 1, actionAttemptCount: 1,
  interventionCount: interventions, adaptationCount: 0, startedAt: 10, finishedAt: 20, updatedAt: 20,
});
const action = (status: "failed" | "succeeded") => ({ attemptId: "attempt.one", nodeId: "node.one", definitionId: "builtin.policy.action", order: 0, status, startedAt: 10, finishedAt: 15 });

test("first live profile carries the model's own token limits and a dollar purse", () => {
  assert.deepEqual(FIRST_LIVE_DIAGNOSIS_PROFILE.budget, {
    maxInputTokens: DEFAULT_LLM_LAB_BUDGET.maxInputTokens, maxOutputTokens: DEFAULT_LLM_LAB_BUDGET.maxOutputTokens, maxTotalTokensPerRequest: DEFAULT_LLM_LAB_BUDGET.maxTotalTokensPerRequest,
    timeoutMs: 20_000, maxRetries: 0, maxEstimatedCostUsd: 0.25,
  });
  assert.equal(FIRST_LIVE_DIAGNOSIS_PROFILE.externalSideEffects, false);
  assert.equal(FIRST_LIVE_DIAGNOSIS_PROFILE.retainRawPrompts, false);
  assert.equal(FIRST_LIVE_DIAGNOSIS_PROFILE.retainRawResponses, false);
});

test("certifies one diagnosis only after the failed action and a zero-call replay", () => {
  const result = evaluateDemoLlmDiagnosis({
    diagnosis: {
      summary: summary("run.diagnosis", "failed", 1), routeDecisions: [], subflows: [], actionAttempts: [action("failed")],
      interventions: [{ interventionId: "intervention.one", kind: "diagnosis", promptVersion: "automation-studio.runtime-diagnosis.v1", provider: DEFAULT_LLM_PROVIDER, model: DEFAULT_LLM_MODEL, validationOk: true, inputTokens: 100, outputTokens: 50, totalTokens: 150, estimatedCostUsd: 0.01 }],
      adaptationIds: [], changeProposalIds: [], providerCallCount: 1,
    },
    diagnosisEvents: [
      { sequence: 1, eventId: "event.action", eventKind: "action_attempt", timestampMs: 15, title: "Action", status: "failed" },
      { sequence: 2, eventId: "event.llm", eventKind: "intervention", timestampMs: 20, title: "Diagnosis", status: "created" },
    ],
    replay: { summary: summary("run.replay", "succeeded", 0), routeDecisions: [], subflows: [], actionAttempts: [action("succeeded")], interventions: [], adaptationIds: [], changeProposalIds: [], providerCallCount: 0 },
  });
  assert.equal(result.providerCallCount, 1);
  assert.equal(result.replayProviderCallCount, 0);
  assert.equal(result.evaluation.applyOutcome, "not-attempted");
});

test("fails closed on provider, prompt, usage, mutation, ordering, and replay violations", () => {
  const source = {
    summary: summary("run.diagnosis", "failed", 1), routeDecisions: [], subflows: [], actionAttempts: [action("failed")],
    interventions: [{ interventionId: "intervention.one", kind: "diagnosis" as const, promptVersion: "automation-studio.runtime-diagnosis.v1", provider: DEFAULT_LLM_PROVIDER, model: DEFAULT_LLM_MODEL, validationOk: true, inputTokens: 100, outputTokens: 50, totalTokens: 150, estimatedCostUsd: 0.01 }],
    adaptationIds: [], changeProposalIds: [], providerCallCount: 1,
  };
  const events = [{ sequence: 1, eventId: "event.action", eventKind: "action_attempt" as const, timestampMs: 15, title: "Action", status: "failed" }, { sequence: 2, eventId: "event.llm", eventKind: "intervention" as const, timestampMs: 20, title: "Diagnosis" }];
  const replay = { summary: summary("run.replay", "succeeded", 0), routeDecisions: [], subflows: [], actionAttempts: [action("succeeded")], interventions: [], adaptationIds: [], changeProposalIds: [], providerCallCount: 0 };
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: { ...source, interventions: [{ ...source.interventions[0]!, provider: "other" }] }, diagnosisEvents: events, replay }), /violated/);
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: { ...source, interventions: [{ ...source.interventions[0]!, promptVersion: "unexpected" }] }, diagnosisEvents: events, replay }), /violated/);
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: { ...source, interventions: [{ ...source.interventions[0]!, totalTokens: 3001 }] }, diagnosisEvents: events, replay }), /budget/);
  // No token ceiling fails the probe: a whole-page request (far past the old 2,000 / 512 / 3,000) with consistent figures passes.
  assert.doesNotThrow(() => evaluateDemoLlmDiagnosis({ diagnosis: { ...source, interventions: [{ ...source.interventions[0]!, inputTokens: 400_000, outputTokens: 9_000, totalTokens: 409_000 }] }, diagnosisEvents: events, replay }));
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: { ...source, interventions: [{ ...source.interventions[0]!, inputTokens: -1, totalTokens: 49 }] }, diagnosisEvents: events, replay }), /budget/);
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: { ...source, interventions: [{ ...source.interventions[0]!, estimatedCostUsd: Number.NaN }] }, diagnosisEvents: events, replay }), /budget/);
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: { ...source, adaptationIds: ["adaptation.one"] }, diagnosisEvents: events, replay }), /violated/);
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: source, diagnosisEvents: [...events].reverse().map((event, index) => ({ ...event, sequence: index + 1 })), replay }), /violated/);
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: source, diagnosisEvents: events, replay: { ...replay, interventions: [source.interventions[0]!] } }), /replay/);
  assert.throws(() => evaluateDemoLlmDiagnosis({ diagnosis: source, diagnosisEvents: events, replay: { ...replay, actionAttempts: [action("failed")] } }), /replay/);
});

test("live command is real-UI, credential-boundary safe, and provider-secret free", async () => {
  const packageJson = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(packageJson.scripts["demo:llm:diagnose"], "node scripts/lab/live-guards/cli/behind-dev.mjs && node scripts/run-demo-llm-diagnosis.mjs");
  const launcher = await readFile(path.join(root, "scripts/run-demo-llm-diagnosis.mjs"), "utf8");
  assert.equal(launcher.includes("withoutProviderSecrets(process.env)"), true);
  assert.doesNotMatch(launcher, /CLAUDE_API_KEY|ANTHROPIC_API_KEY|DEEPSEEK_API_KEY|setupDemoWorkspaceDeepSeekKey|deepSeekSecretFromDriverEnvironment/u);
  const laneModule = await readFile(path.join(root, "packages/test-runner/src/demo-workspace/diagnosis-lanes.ts"), "utf8");
  const uiModule = await readFile(path.join(root, "packages/test-runner/src/demo-workspace/diagnosis-ui.ts"), "utf8");
  // Skip diagnosis-lanes.ts's import header: its alphabetically sorted import
  // line names restoreDiagnosisScenario before runDiagnosisFromPanel, which
  // would invert the ordering assertion below.
  const lane = [laneModule.slice(laneModule.indexOf("export async function runDemoLlmDiagnosis")), uiModule].join("\n");
  for (const required of ["withWorkspaceLock", "withPersistentDemoCore", "withDemoBrowser", "configureFirstLiveDiagnosisViaUi", "connectExtension", "introduce-missing-target", "runDiagnosisFromPanel", "restoreDiagnosisScenario", "runDemoFlowFromPanel", "authenticated session", "Encrypted API key", "TESTING_LAB_LLM_KEY_NAME"]) assert.equal(lane.includes(required), true, required);
  assert.doesNotMatch(lane, /Authorize One Diagnosis|llm-runtime-password|llm-runtime-pin/u);
  assert.match(lane, /const provider = llmSection\.getByLabel\("Provider", \{ exact: true \}\)/u);
  assert.match(lane, /provider\.waitFor\(\{ state: "visible", timeout: 10_000 \}\)[\s\S]*provider\.selectOption\(DEFAULT_LLM_PROVIDER\)/u);
  assert.match(lane, /const model = llmSection\.getByLabel\("Model", \{ exact: true \}\)/u);
  assert.match(lane, /model\.selectOption\(DEFAULT_LLM_MODEL\)/u);
  assert.match(lane, /const input = llmSection\.getByLabel\(label, \{ exact: true \}\)/u);
  assert.doesNotMatch(lane, /exactWrappedSettingsControl|label:has\(> span:text-is/u);
  const settingsLoaded = lane.indexOf('getByText("Loading saved Flow settings..."');
  const sectionResolved = lane.indexOf('button[aria-controls="flow-settings-llm"]');
  const sectionActivated = lane.indexOf('getAttribute("aria-current")');
  const providerVisible = lane.indexOf('provider.waitFor({ state: "visible"');
  assert.ok(settingsLoaded >= 0 && sectionResolved > settingsLoaded && sectionActivated > sectionResolved && providerVisible > sectionActivated);
  assert.doesNotMatch(lane, /if \(await sectionButton\.count\(\)\)/u);
  assert.ok(lane.indexOf("introduce-missing-target") < lane.indexOf("runDiagnosisFromPanel"));
  assert.ok(lane.indexOf("runDiagnosisFromPanel") < lane.indexOf("restoreDiagnosisScenario"));
  const runtimeStart = lane.indexOf("export async function runDiagnosisFromPanel");
  const runtime = lane.slice(runtimeStart);
  assert.match(runtime, /RUN_READINESS_CHECK_TEXT[\s\S]*const runButton[\s\S]*initialRunEnabled[\s\S]*missingActiveInstruction[\s\S]*llm-runtime-not-ready/u);
  assert.ok(runtime.indexOf("initialRunEnabled") < runtime.indexOf('"llm-runtime-run-request"'));
  assert.match(runtime, /llm-runtime-mode-not-ready[\s\S]*Diagnosis-only mode did not remain ready to run/u);
  assert.doesNotMatch(lane, /deepSeekSecretFromDriverEnvironment|ensureDeepSeekKeyViaUi|rawMetadata/u);
});
