// One web FluxNode lane for domain tests: a real FluxIQ instance in a temporary directory with this domain
// registered exactly as the web host registers it (`../../host.ts`, `registerWebAutomationDomain`), a paired
// synthetic browser client over Core's own gateway showing the job-board page (`./job-board-page.ts`), and the
// FluxNode service Core builds for the process (`fluxiq.programs.fluxNodes`), the one way into Core's engine.
//
// **Runtime selection.** A web FluxNode names the runtime `web-automation`. The process's runtime registry has no
// bundle for it, so `forRuntime` answers the registry's fallback view: the run goes on in the service's bound
// environment, which is this process's own domain. `runtimeView` is that answer, for a test to assert.
//
// **The model.** A scripted provider answers the instruction-authority read with nothing instructed, and each
// evidence decision with the next entry of the lane's script. Any call past the script is recorded in `unscripted`
// and the run is stopped at once, so a test never waits on a model that will not answer. A replay asks none.
//
// No browser, provider key, network or user data is used; everything is written under the lane's temporary root.

import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FluxIQ } from "fluxiq";
import type { AutomationStudioFlowDraftStep, AutomationStudioLlmEvidenceRuntimeBinding, AutomationStudioNativeNodeRuntime, AutomationStudioLlmEvidenceToolExecutionResult, AutomationStudioLlmProvider, AutomationStudioLlmTaskRequest } from "fluxiq/automation";
import { CLIENT_GATEWAY_PROTOCOL_VERSION, type ClientGatewayClientMessage } from "fluxiq/client-gateway";
import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord } from "../../client";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { registerWebAutomationDomain } from "../../host";
import { webAutomationDomain } from "../../manifest";
import { webFluxNodeSpecHash, type WebFluxNodeFlowExportDocument, type WebFluxNodeSpec } from "./flow-export";
import { jobBoardPage, type JobBoardPage } from "./job-board-page";

type FluxNodes = FluxIQ["programs"]["fluxNodes"];
type RunState = Extract<Awaited<ReturnType<FluxNodes["get"]>>, { ok: true }>["value"];
export type WebFluxNodeRunResult = NonNullable<RunState["result"]>;
export type WebFluxNodeRunEvent = Awaited<ReturnType<FluxNodes["events"]>> extends infer Outcome ? Outcome extends { ok: true; value: AsyncIterable<infer Event> } ? Event : never : never;
export type WebFluxNodeCaller = Parameters<FluxNodes["start"]>[0];
export type WebFluxNodeRunRequest = Parameters<FluxNodes["start"]>[1];

export const WEB_FLUXNODE_OWNER: WebFluxNodeCaller = { principal: "owner", policy: "FluxNodeRunner", via: "open_mode" };
export const WEB_FLUXNODE_RUNTIME = "web-automation";

const TARGET_NOT_FOUND: JsonObject = (() => {
  const canonical = webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
  return { category: canonical.category, code: WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, stage: canonical.stage ?? "target_resolution", retryable: canonical.retryable, ...(canonical.effect === undefined ? {} : { effect: canonical.effect }) };
})();

/** A command the server sent the client: its id, action and parameters as sent. */
export type WebClientCommand = { commandId: string; actionType: string; parameters: JsonObject; payload: JsonObject };

/** How the client answers a command: an answer, or `lost` (no answer ever comes). */
export type WebClientAnswer = { status: "succeeded"; payload?: JsonObject } | { status: "failed"; failure: JsonObject } | "lost";

/** What the client says when asked what became of a command (`server.reconcile_command`). */
export type WebClientReconcileReply = { state: "landed"; result: JsonObject } | { state: "not_seen" } | { state: "unknown" };

/** One scripted evidence decision, or a function of the request that asked for it. */
export type WebScriptedDecision = JsonObject | ((request: AutomationStudioLlmTaskRequest) => JsonObject);

export type WebFluxNodeLaneOptions = {
  /** Directory-name prefix under the system temporary directory. */
  label: string;
  page?: JobBoardPage;
  /**
   * The client's action capability: with `actionTypes` it is also a runtime transport client; without, only the
   * domain IO's selected session. Extra metadata (such as `answersReconcile`) rides beside the domain id.
   */
  actionTypes?: readonly string[] | undefined;
  capabilityMetadata?: JsonObject;
  /** Further capabilities the client declares (such as the definition-fields reader). */
  extraCapabilities?: readonly JsonObject[];
  /** Overrides the client's answer to a command; `undefined` keeps the default (the page acts and is captured). */
  answer?: (command: WebClientCommand, page: JobBoardPage) => WebClientAnswer | undefined;
  reconcile?: (commandId: string) => WebClientReconcileReply;
};

export type WebFluxNodeLane = Awaited<ReturnType<typeof webFluxNodeLane>>;

export async function webFluxNodeLane(options: WebFluxNodeLaneOptions) {
  const root = await mkdtemp(path.join(os.tmpdir(), `${options.label}-`));
  const instanceOptions = { rootDir: root, domainId: WEB_AUTOMATION_DOMAIN_ID, loadEnv: false, modelProvidersEnabled: false, domains: [webAutomationDomain] };
  const bootstrap = FluxIQ.create(instanceOptions);
  try {
    for (const [key, location] of Object.entries(bootstrap.paths)) {
      if (key === "domainId" || typeof location !== "string") continue;
      const relative = path.relative(root, path.resolve(location));
      if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error("the lane's storage must stay inside its temporary root");
    }
    await bootstrap.setup();
  } finally {
    await bootstrap.close();
  }
  const fluxiq = FluxIQ.create(instanceOptions);
  // The evidence runtime the host binds, kept so a test can draft steps through it as a model's core.run_node does.
  const service = fluxiq.programs.automationStudio;
  const bind = service.bindLlmEvidenceRuntime.bind(service);
  let evidence: AutomationStudioLlmEvidenceRuntimeBinding | undefined;
  service.bindLlmEvidenceRuntime = (runtime) => {
    evidence = runtime;
    return bind(runtime);
  };
  // And the native node runtime it binds, which carries the domain's half of Core's trace state rule.
  const bindNative = service.bindNativeNodeRuntime.bind(service);
  let native: AutomationStudioNativeNodeRuntime | undefined;
  service.bindNativeNodeRuntime = (bound, identity) => {
    native = bound;
    return bindNative(bound, identity);
  };
  registerWebAutomationDomain(fluxiq);
  if (!evidence || !native) throw new Error("the web host bound no evidence or native node runtime");
  const nativeRuntime = native;
  const runtime = evidence;

  const page = options.page ?? jobBoardPage();
  const gateway = fluxiq.programs.clientGateway;
  const commands: WebClientCommand[] = [];
  const reconciled: string[] = [];
  const reply = (sessionId: string, message: Pick<ClientGatewayClientMessage, "type" | "payload">) => {
    const sent = { ...message, id: `lane.${message.type}.${commands.length}.${reconciled.length}`, protocolVersion: CLIENT_GATEWAY_PROTOCOL_VERSION, timestamp: Date.now() } as ClientGatewayClientMessage;
    setTimeout(() => void gateway.receive(sessionId, sent), 1);
  };
  const client = gateway.connect({ socket: { send: (raw) => {
    const message = JSON.parse(raw) as { type: string; payload: JsonObject };
    if (message.type === "server.reconcile_command") {
      const commandId = String(message.payload.commandId);
      reconciled.push(commandId);
      const answer = options.reconcile?.(commandId) ?? { state: "unknown" };
      reply(client.sessionId, { type: "client.reconcile_result", payload: { commandId, ...answer } } as Pick<ClientGatewayClientMessage, "type" | "payload">);
      return;
    }
    if (message.type !== "server.execute_action") return;
    const command: WebClientCommand = { commandId: String(message.payload.commandId), actionType: String(message.payload.actionType), parameters: (message.payload.parameters ?? {}) as JsonObject, payload: message.payload };
    commands.push(command);
    const given = options.answer?.(command, page);
    if (given === "lost") return;
    // A press the page finds no target for is answered as the extension answers one: the target was not found.
    const acted = given === undefined ? page.apply(command.actionType, command.parameters) : true;
    const answer: Exclude<WebClientAnswer, "lost"> = given ?? (acted ? { status: "succeeded", payload: { clicked: true } } : { status: "failed", failure: TARGET_NOT_FOUND });
    const payload = answer.status === "succeeded" ? { commandId: command.commandId, status: "succeeded", payload: { ...answer.payload, snapshot: page.snapshot() } } : { commandId: command.commandId, status: "failed", failure: answer.failure };
    reply(client.sessionId, { type: "client.action_result", payload } as Pick<ClientGatewayClientMessage, "type" | "payload">);
  } } });
  await gateway.receive(client.sessionId, { id: "lane.hello", protocolVersion: CLIENT_GATEWAY_PROTOCOL_VERSION, timestamp: Date.now(), type: "client.hello", payload: {
    clientId: `${options.label}.web`, clientType: "extension", capabilities: [
      { id: "web.actions", kind: "action", ...(options.actionTypes ? { actionTypes: [...options.actionTypes] } : {}), metadata: { domainId: WEB_AUTOMATION_DOMAIN_ID, ...options.capabilityMetadata } },
      ...(options.extraCapabilities ?? [])
    ]
  } } as ClientGatewayClientMessage);
  const pairing = gateway.snapshot().pairings.find((entry) => entry.requestedBySessionId === client.sessionId);
  if (!pairing) throw new Error("the lane's client was not offered a pairing");
  await gateway.approvePairing(pairing.pairingCode, { approvedByUserId: `${options.label}.user` });

  // The scripted model (header).
  const fluxNodes = fluxiq.programs.fluxNodes;
  const script: { decisions: WebScriptedDecision[]; at: number; judge: JsonObject[]; judged: number } = { decisions: [], at: 0, judge: [], judged: 0 };
  /** Every model call, with when it was made, so a test can place it beside the run's events. */
  const asked: Array<{ taskKind: string; source: string | undefined; scripted: boolean; at: number }> = [];
  const unscripted: string[] = [];
  /** The requests the script had no answer for, for a failing test to say what the run was asking. */
  const unscriptedRequests: AutomationStudioLlmTaskRequest[] = [];
  /** The requests the judge was asked with, so a test can read what it was shown. */
  const judgeRequests: AutomationStudioLlmTaskRequest[] = [];
  let running: string | undefined;
  const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2, estimatedCostUsd: 0 };
  const provider: AutomationStudioLlmProvider = {
    metadata: { provider: "scripted", model: "scripted-web-lane" },
    estimateCostUsd: () => 0,
    runTask: async (request) => {
      const source = typeof request.metadata?.source === "string" ? request.metadata.source : undefined;
      if (source === "instructionAuthority") {
        asked.push({ taskKind: request.taskKind, source, scripted: true, at: Date.now() });
        return { response: { kind: "evidence_tool_decision", summary: "Read.", decision: { kind: "complete", result: { instructed: [] } } }, usage };
      }
      if (request.taskKind === "loop_verification" && script.judged < script.judge.length) {
        asked.push({ taskKind: request.taskKind, source, scripted: true, at: Date.now() });
        judgeRequests.push(request);
        const diagnosis = script.judge[script.judged]!;
        script.judged += 1;
        return { response: { kind: "diagnosis", summary: "Judged the run.", diagnosis }, usage };
      }
      const next = request.taskKind === "evidence_tool_decision" ? script.decisions[script.at] : undefined;
      asked.push({ taskKind: request.taskKind, source, scripted: next !== undefined, at: Date.now() });
      if (next === undefined) {
        unscripted.push(request.taskKind);
        unscriptedRequests.push(request);
        if (running) void fluxNodes.stop(WEB_FLUXNODE_OWNER, running, {} as Parameters<FluxNodes["stop"]>[2]);
        throw new Error(`the web lane's script has no answer for ${request.taskKind}`);
      }
      script.at += 1;
      const decision = typeof next === "function" ? next(request) : next;
      return { response: { kind: "evidence_tool_decision", summary: "Scripted.", decision }, usage };
    }
  } as AutomationStudioLlmProvider;
  service.bindLlmExecutionProvider(() => ({ provider }) as unknown as ReturnType<Parameters<typeof service.bindLlmExecutionProvider>[0]>);

  // Core's retry pauses do not hold the process open by themselves (a live service is long-lived); this does, for the lane's life.
  const keepAlive = setInterval(() => undefined, 1_000);
  const scope = { projectId: `project.${options.label}`, flowId: `flow.${options.label}`, permission: async () => ({ permitted: true as const }) };
  let drafted = 0;

  return {
    fluxiq, page, commands, reconciled, asked, unscripted, unscriptedRequests, judgeRequests, nativeRuntime,
    /** The last few evidence entries the first unscripted request carried: what the run had just been told. */
    unscriptedTail(entries = 3, toolId?: string): string {
      const loop = (unscriptedRequests[0]?.context as { evidenceLoop?: { evidence?: Array<{ toolId?: unknown }> } } | undefined)?.evidenceLoop;
      const evidence = (loop?.evidence ?? []).filter((entry) => toolId === undefined || entry.toolId === toolId);
      return JSON.stringify(evidence.slice(-entries)).slice(0, 6000);
    },
    /** What the process's runtime registry answers for a web FluxNode (header, "Runtime selection"). */
    // Typed through `FluxIQ` because the view's own type is not exported from a public entry, and an inferred
    // one cannot be named in this fixture's declaration.
    runtimeView: (): ReturnType<FluxIQ["runtimeBundles"]["forRuntime"]> => fluxiq.runtimeBundles.forRuntime(WEB_FLUXNODE_RUNTIME),
    /** One core.run_node through the bound web evidence runtime, as a model's call makes one, opening with the initial look. */
    /** `permission` answers the run's permission port for this call; every lasting act is permitted otherwise. */
    async runNode(value: JsonObject, permission: Parameters<typeof runtime.executeTool>[0]["permission"] = scope.permission): Promise<AutomationStudioLlmEvidenceToolExecutionResult> {
      if (drafted === 0) {
        const initial = runtime.runsNodes?.initial;
        if (!initial) throw new Error("the web evidence runtime offers no initial look");
        await runtime.executeTool({ ...scope, callId: "lane.initial", toolId: "core.run_node", value: initial as unknown as JsonObject });
      }
      drafted += 1;
      return await runtime.executeTool({ ...scope, permission, callId: `lane.call.${drafted}`, toolId: "core.run_node", value }) as AutomationStudioLlmEvidenceToolExecutionResult;
    },
    /** A saved Flow step at `position` from a core.run_node result's draft, as a build keeps a step it ran. */
    savedStep(position: number, ran: AutomationStudioLlmEvidenceToolExecutionResult): AutomationStudioFlowDraftStep {
      const draft = ran.draft;
      if (!draft?.actionId || !draft.input) throw new Error(`the run_node call drafted no step: ${ran.resultCode}`);
      return { position, iteration: 1, callId: `lane.call.${position}`, toolId: "core.run_node", disposition: "kept", ...draft, actionId: draft.actionId, input: draft.input, effect: draft.effect ?? "mutate" } as AutomationStudioFlowDraftStep;
    },
    /** Imports `flow`, holding the fixture's digests to the ones Core's import answers. */
    async importFlow(flow: WebFluxNodeFlowExportDocument, spec: WebFluxNodeSpec) {
      const imported = await fluxNodes.importFlow(WEB_FLUXNODE_OWNER, { replace: false, flow });
      if (!imported.ok) throw new Error(`the import was refused: ${JSON.stringify(imported.refusal)}`);
      if (imported.value.specHash !== webFluxNodeSpecHash(spec)) throw new Error("the fixture's spec hash is not Core's");
      if (imported.value.stepsDigest !== flow.stepsDigest) throw new Error("the fixture's steps digest is not Core's");
      return imported.value;
    },
    /** Starts a run with this script (and these judge diagnoses) and reads its events to `ended`, then its result. */
    async run(request: WebFluxNodeRunRequest, decisions: readonly WebScriptedDecision[] = [], judge: readonly JsonObject[] = []): Promise<{ runId: string; events: WebFluxNodeRunEvent[]; result: WebFluxNodeRunResult; scriptedUsed: number }> {
      script.decisions = [...decisions];
      script.at = 0;
      script.judge = [...judge];
      script.judged = 0;
      const started = await fluxNodes.start(WEB_FLUXNODE_OWNER, request);
      if (!started.ok) throw new Error(`the run was refused: ${JSON.stringify(started.refusal)}`);
      running = started.value.runId;
      try {
        const stream = await fluxNodes.events(WEB_FLUXNODE_OWNER, started.value.runId, 0, new AbortController().signal);
        if (!stream.ok) throw new Error(`the run's events were refused: ${JSON.stringify(stream.refusal)}`);
        const events: WebFluxNodeRunEvent[] = [];
        for await (const event of stream.value) {
          events.push(event);
          // The developer's own check (a spec with `hasCheck`), as the SDK runs it: passed here.
          if (event.type === "check_needed") {
            const answered = await fluxNodes.answer(WEB_FLUXNODE_OWNER, started.value.runId, { type: "check_answer", eventId: event.eventId, pass: true } as Parameters<FluxNodes["answer"]>[2]);
            if (!answered.ok) throw new Error(`the check's answer was refused: ${JSON.stringify(answered.refusal)}`);
          }
        }
        const state = await fluxNodes.get(WEB_FLUXNODE_OWNER, started.value.runId);
        if (!state.ok || !state.value.result) throw new Error(`the run ended with no result: ${JSON.stringify(events)}`);
        return { runId: started.value.runId, events, result: state.value.result, scriptedUsed: script.at };
      } finally {
        running = undefined;
      }
    },
    /** What the run did, as Core keeps it for its attempt. */
    async evidence(runId: string) {
      const read = await fluxNodes.evidence(WEB_FLUXNODE_OWNER, runId);
      if (!read.ok) throw new Error(`the run's evidence was refused: ${JSON.stringify(read.refusal)}`);
      return read.value;
    },
    async close(): Promise<void> {
      clearInterval(keepAlive);
      try {
        await fluxiq.close();
      } finally {
        const owned = path.resolve(root);
        if (path.dirname(owned) !== path.resolve(os.tmpdir()) || !path.basename(owned).startsWith(`${options.label}-`)) throw new Error("refusing to remove a directory the lane did not make");
        await rm(owned, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
      }
    }
  };
}
