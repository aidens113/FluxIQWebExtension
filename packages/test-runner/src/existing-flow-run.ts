import type { FluxIQ } from "@fluxiq/sdk";
import { RunnerFailure } from "./failure.js";
import { isBoundedHttpFailure, type FluxIQHttpOptions } from "./http-control/index.js";
import type { ExpectedAction } from "@fluxiq-web-extension/test-contracts";
import {
  parseExistingRunActions,
  parseExistingRunDetail,
  parseExistingRunEvents,
  type ExistingFlow,
  type ExistingFluxIQControlClient,
  type ExistingGatewayDiscovery,
  type ExistingProject,
  type ExistingRunAction,
  type ExistingRunDetail,
  type ExistingRunEvent,
} from "./existing-fluxiq-control.js";
import { assertFlowActions, connectPanelSessionSdk, persistedFlowRunOutcomeOf, readFlowActionTypes, runLabFlowTarget, type LabFlowRunSdk, type PersistedFlowRunOutcome } from "./flow-lane/index.js";
import { requireSecureGatewayUrl, type ExistingTargetConfiguration } from "./target-config.js";

export type PersistedFlowSelection = Pick<ExistingTargetConfiguration, "projectId" | "flowId">;

export type ExistingFluxIQPreflight = {
  project: ExistingProject;
  flow: ExistingFlow;
  gateway: ExistingGatewayDiscovery;
  gatewayUrl: string;
  sessionIdentityVerified: boolean;
};

/**
 * An existing Flow's run, as its FluxNode ran it. `runId` is the runtime session the run worked under (what Core's
 * datasets and the run manifest are keyed by); `fluxNodeRunId` is the FluxNode run. `detail`, `actions` and `events` are
 * that session's run detail, action records and runtime events, read from the run's evidence through the control client's
 * own parsers; an answer-first replay writes no action records, so `actions` may be empty, and `outcome.actions` (from the
 * trail there) is what the expectations are judged on.
 */
export type ExistingFlowExecution = {
  runId: string;
  fluxNodeRunId: string;
  status: "succeeded";
  detail: ExistingRunDetail;
  actions: ExistingRunAction[];
  events: ExistingRunEvent[];
  outcome: PersistedFlowRunOutcome;
  /** Attempt node id to the output its Flow node dispatches; empty when no expectation made it worth reading. */
  actionTypes: ReadonlyMap<string, string>;
};
/** `sdk` replaces the SDK client the run would open over the control client's panel session; a test hands in a stand-in. */
export type ExistingFlowExecutionBounds = FluxIQHttpOptions & { cancelTimeoutMs?: number; sdk?: ExistingFlowSdk };
export type ExistingFlowSdk = LabFlowRunSdk & Pick<FluxIQ, "getRun">;
export type ExistingFlowCancellationReport = {
  failure: "timeout" | "abort";
  runId?: string;
  cancellation: "not-attempted" | "confirmed" | "unconfirmed" | "unsupported" | "failed";
};
const cancellationReports = new WeakMap<object, ExistingFlowCancellationReport>();

export function existingFlowCancellationReport(error: unknown): ExistingFlowCancellationReport | undefined {
  return typeof error === "object" && error !== null ? cancellationReports.get(error) : undefined;
}

export async function preflightExistingFluxIQ(
  control: ExistingFluxIQControlClient,
  target: ExistingTargetConfiguration,
): Promise<ExistingFluxIQPreflight> {
  const identity = await control.validateCurrentSession(target.credentials.username);
  const project = await control.requireProject(target.projectId, "web-automation");
  if (project.domainId !== undefined && project.domainId !== null && project.domainId !== "web-automation") {
    throw new RunnerFailure("environment.missing", "Existing FluxIQ project is not bound to the web-automation domain");
  }
  const summaries = await control.listFlowSummaries(target.projectId);
  if (summaries.filter(item => item.flowId === target.flowId).length !== 1) {
    throw new RunnerFailure("environment.missing", "Configured persisted Flow is not uniquely accessible in the selected project");
  }
  const flow = await control.getExactFlow(target.projectId, target.flowId);
  const gateway = await control.gatewayDiscovery();
  const discoveredGatewayUrl = target.gatewayUrl ?? gateway.publicUrl;
  if (!gateway.enabled || !gateway.listening || !discoveredGatewayUrl) {
    throw new RunnerFailure("gateway.connection", "Existing FluxIQ client gateway is not enabled, listening, and discoverable");
  }
  let gatewayUrl: string;
  try { gatewayUrl = requireSecureGatewayUrl(discoveredGatewayUrl); }
  catch (cause) { throw new RunnerFailure("gateway.connection", "Existing FluxIQ gateway URL violates transport policy", { cause }); }
  return { project, flow, gateway, gatewayUrl, sessionIdentityVerified: identity.identityEndpointAvailable };
}

/**
 * Runs an existing Flow as itself through the FluxNode API (`startFlowRun`, in its own project), follows it to its end,
 * and judges it from its evidence: the run
 * must achieve its result with no failure it did not recover from, and every expected action must be among its attempts.
 * A node Core retried and then ran is not a fault (every node retries by rule); the run's unrecovered failure is.
 */
export async function executeExistingPersistedFlow(
  control: ExistingFluxIQControlClient,
  target: PersistedFlowSelection,
  facilityRunId: string,
  inputs: Record<string, unknown> = {},
  expectedActions: ExpectedAction[] = [],
  bounds: ExistingFlowExecutionBounds = {},
): Promise<ExistingFlowExecution> {
  let fluxNodeRunId: string | undefined;
  const httpBounds: FluxIQHttpOptions = { ...(bounds.signal ? { signal: bounds.signal } : {}), ...(bounds.timeoutMs === undefined ? {} : { timeoutMs: bounds.timeoutMs }) };
  const sdk = bounds.sdk ?? await connectPanelSessionSdk(control) as ExistingFlowSdk;
  try {
    // Read before the run, so an expectation names what the Flow's nodes dispatch rather than their shared definition.
    const actionTypes: ReadonlyMap<string, string> = expectedActions.length ? await readFlowActionTypes(control, target, httpBounds) : new Map();
    const evidence = await runLabFlowTarget(sdk, { projectId: target.projectId, flowId: target.flowId }, { inputs, ...(bounds.signal ? { signal: bounds.signal } : {}), onRunIdentified: (runId) => { fluxNodeRunId = runId; } });
    const outcome = persistedFlowRunOutcomeOf(evidence, { actionTypes });
    if (evidence.result?.status !== "achieved") throw new RunnerFailure("runtime.behavior", `Persisted FluxIQ Flow ${safeId(target.flowId)} ended ${evidence.result?.status ?? "without a result"} (run ${safeId(evidence.runId)}, facility run ${safeId(facilityRunId)})`);
    if (outcome.failure) throw new RunnerFailure("action.dispatch", `Persisted FluxIQ Flow ${safeId(target.flowId)} met a failure it did not recover from: ${outcome.failure.category}`);
    const attempt = evidence.attempts.find((candidate) => candidate.attemptId === evidence.result?.attemptId) ?? evidence.attempts.at(-1);
    if (!attempt?.runDetail || !attempt.sessionRunId) throw new RunnerFailure("runtime.behavior", `Persisted FluxIQ Flow run ${safeId(evidence.runId)} kept no runtime session to read: ${outcome.fluxNode.gaps.join("; ") || "Core named no gap"}`);
    const detail = parseExistingRunDetail(attempt.runDetail, { projectId: target.projectId, runId: attempt.sessionRunId });
    if (detail.summary.flowId !== target.flowId) throw new RunnerFailure("runtime.behavior", "Persisted FluxIQ Flow detail did not confirm a run of the matching Flow");
    // The Flow lane's rule, called rather than copied, so every lane reads an expected action alike: an entry with no
    // `outcome` is judged on the attempt's presence alone, never as `succeeded`.
    if (expectedActions.length) assertFlowActions(expectedActions, outcome.actions.map((action) => ({ ...action, actionType: safeId(action.actionType) })));
    return { runId: attempt.sessionRunId, fluxNodeRunId: evidence.runId, status: "succeeded", detail, actions: parseExistingRunActions(attempt.actions), events: parseExistingRunEvents(attempt.runtimeEvents), outcome, actionTypes };
  } catch (error) {
    if (!isBoundedHttpFailure(error)) throw error;
    const failure = error instanceof RunnerFailure && error.details?.bounded === "timeout" ? "timeout" : "abort";
    const report: ExistingFlowCancellationReport = { failure, ...(fluxNodeRunId ? { runId: fluxNodeRunId } : {}), cancellation: fluxNodeRunId ? await confirmStopped(sdk, fluxNodeRunId, bounds.cancelTimeoutMs) : "not-attempted" };
    if (typeof error === "object" && error !== null) cancellationReports.set(error, report);
    throw error;
  }
}

function safeId(value: string): string { return /^[A-Za-z0-9._:-]+$/.test(value) ? value : "[invalid-id]"; }

/**
 * Whether the FluxNode run a bounded failure left behind is stopped. The run door stops it on an abort; this only reads
 * how it stands, bounded by `timeoutMs`, so a report never claims a stop Core did not record.
 */
async function confirmStopped(sdk: ExistingFlowSdk, runId: string, timeoutMs = 5_000): Promise<ExistingFlowCancellationReport["cancellation"]> {
  // A refused Stop (the run had already ended, say) is not the answer: how the run stands is.
  let stopRefused: unknown;
  try {
    await sdk.stop(runId, "Test facility timeout or interruption");
  } catch (error) {
    stopRefused = error;
  }
  try {
    const state = await Promise.race([sdk.getRun(runId).then((run) => run.state), new Promise<"unread">((resolve) => setTimeout(() => resolve("unread"), timeoutMs).unref())]);
    if (state === "stopped") return "confirmed";
    return stopRefused === undefined ? "unconfirmed" : "failed";
  } catch (error) {
    if (error instanceof Error) return "failed";
    throw error;
  }
}
