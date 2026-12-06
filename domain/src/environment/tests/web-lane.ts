import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createTestEnvironmentClient, type TestEnvironmentClient, type TestEnvironmentClientOptions } from "@fluxiq/client-gateway-websocket";
import { FluxIQ } from "fluxiq";
import { registerEnvironment, type AutomationStudioLlmProvider, type AutomationStudioLlmTaskRequest } from "fluxiq/automation";
import { CLIENT_GATEWAY_PROTOCOL_VERSION, clientGatewayTraceStateIsBookkeepingCall, readClientGatewayTraceOperation, type ClientGatewayClientMessage, type ClientGatewayTraceRecordedPayload, type ClientGatewayTraceStateDomain, type ClientGatewayTraceStateRecordedCall, type ClientGatewayTraceStateSight } from "fluxiq/client-gateway";
import type { JsonObject } from "fluxiq/core";
import { webEnvironment } from "../index";

type FluxNodes = FluxIQ["programs"]["fluxNodes"];
type RunState = Extract<Awaited<ReturnType<FluxNodes["get"]>>, { ok: true }>["value"];
export type WebEnvRunResult = NonNullable<RunState["result"]>;
export type WebEnvRunEvent = Awaited<ReturnType<FluxNodes["events"]>> extends infer O ? (O extends { ok: true; value: AsyncIterable<infer E> } ? E : never) : never;
export type WebEnvRunRequest = Parameters<FluxNodes["start"]>[1];
export type WebEnvImportFlow = Parameters<FluxNodes["importFlow"]>[1]["flow"];
export type WebEnvScriptedDecision = JsonObject | ((request: AutomationStudioLlmTaskRequest) => JsonObject);

export const WEB_NODE_OWNER = { principal: "owner", policy: "FluxNodeRunner", via: "open_mode" } as const;
const USAGE = { inputTokens: 1, outputTokens: 1, totalTokens: 2, estimatedCostUsd: 0 };

export type WebEnvAsked = { taskKind: string; source: string | undefined; scripted: boolean; at: number };
export type WebEnvTapeEntry = {
  commandId: string;
  operation: ClientGatewayTraceStateRecordedCall["operation"];
  callId: string | null;
  before: ClientGatewayTraceStateSight | null;
  after: ClientGatewayTraceStateSight | null;
  answer: ClientGatewayTraceRecordedPayload | null;
};

export type WebNodeLane = {
  rootDir: string;
  fluxiq: FluxIQ;
  fluxNodes: FluxNodes;
  client: TestEnvironmentClient;
  traceStateDomain: ClientGatewayTraceStateDomain;
  asked: WebEnvAsked[];
  unscripted: string[];
  unscriptedRequests: AutomationStudioLlmTaskRequest[];
  judgeRequests: AutomationStudioLlmTaskRequest[];
  setTape(on: boolean): void;
  tapedCalls(): ClientGatewayTraceStateRecordedCall[];
  unscriptedTail(entries?: number, toolId?: string): string;
  run(request: WebEnvRunRequest, decisions?: readonly WebEnvScriptedDecision[], judge?: readonly JsonObject[]): Promise<{ runId: string; events: WebEnvRunEvent[]; result: WebEnvRunResult; scriptedUsed: number }>;
  close(): Promise<void>;
};

export async function webNodeLane(options: {
  label: string;
  world: Pick<TestEnvironmentClientOptions, "screens" | "on" | "start">;
  rootDir?: string;
}): Promise<WebNodeLane> {
  const ownsRoot = options.rootDir === undefined;
  const root = options.rootDir ?? (await mkdtemp(path.join(os.tmpdir(), `${options.label}-`)));
  const instanceOptions = { rootDir: root, domainId: webEnvironment.id, loadEnv: false, modelProvidersEnabled: false };
  if (ownsRoot) {
    const bootstrap = FluxIQ.create(instanceOptions);
    try {
      await bootstrap.setup();
    } finally {
      await bootstrap.close();
    }
  }
  const fluxiq = FluxIQ.create(instanceOptions);
  registerEnvironment(fluxiq, webEnvironment);

  const bundle = fluxiq.runtimeBundles.forDomain(webEnvironment.id);
  const traceStateDomain = bundle.nodes?.getTargetHooks(webEnvironment.id)?.traceStateDomain as ClientGatewayTraceStateDomain | undefined;
  if (!traceStateDomain) throw new Error("registerEnvironment bound no traceStateDomain");

  const tape: { on: boolean; sight: ClientGatewayTraceStateSight | null; pending: Map<string, WebEnvTapeEntry>; entries: WebEnvTapeEntry[] } = {
    on: false,
    sight: null,
    pending: new Map(),
    entries: []
  };

  const client: TestEnvironmentClient = createTestEnvironmentClient(webEnvironment, {
    ...options.world,
    clientId: `${options.label}.web`
  });
  const gateway = fluxiq.programs.clientGateway;
  let receiveChain = Promise.resolve();
  const session = gateway.connect({
    socket: {
      send: (raw) => {
        const message = JSON.parse(raw) as { type: string; payload?: JsonObject };
        if (tape.on && message.type === "server.execute_action" && message.payload) {
          const payload = message.payload;
          const commandId = String(payload.commandId);
          const metadata = payload.metadata as { callId?: unknown } | undefined;
          const entry: WebEnvTapeEntry = {
            commandId,
            operation: readClientGatewayTraceOperation(payload),
            callId: typeof metadata?.callId === "string" ? metadata.callId : null,
            before: tape.sight,
            after: null,
            answer: null
          };
          for (const prev of tape.entries) if (prev.after === null) prev.after = tape.sight;
          tape.pending.set(commandId, entry);
          tape.entries.push(entry);
        }
        receiveChain = receiveChain.then(() => client.receive(message));
      }
    }
  });
  let seq = 0;
  await client.attach({
    send: async (type, payload) => {
      seq += 1;
      if (type === "client.state_update" || type === "client.action_result") {
        const nextSight = traceStateDomain.sightOf?.({ from: type === "client.state_update" ? "update" : "answer", payload: payload as JsonObject });
        if (nextSight !== undefined) {
          tape.sight = nextSight;
          if (tape.on) for (const prev of tape.entries) if (prev.after === null) prev.after = nextSight;
        }
      }
      if (tape.on && type === "client.action_result" && payload) {
        const res = payload as unknown as ClientGatewayTraceRecordedPayload;
        const entry = tape.pending.get(String(res.commandId));
        if (entry) entry.answer = res;
      }
      await gateway.receive(session.sessionId, {
        id: `${options.label}.${seq}`,
        protocolVersion: CLIENT_GATEWAY_PROTOCOL_VERSION,
        timestamp: Date.now(),
        type,
        payload
      } as ClientGatewayClientMessage);
    }
  });
  const pairing = gateway.snapshot().pairings.find((entry) => entry.requestedBySessionId === session.sessionId);
  if (!pairing) throw new Error("the environment client asked for no pairing");
  await gateway.approvePairing(pairing.pairingCode, { approvedByUserId: `${options.label}.owner` });
  await receiveChain;
  await client.sendView();

  const fluxNodes = fluxiq.programs.fluxNodes;
  const script: { decisions: WebEnvScriptedDecision[]; at: number; judge: JsonObject[]; judged: number } = { decisions: [], at: 0, judge: [], judged: 0 };
  const asked: WebEnvAsked[] = [];
  const unscripted: string[] = [];
  const unscriptedRequests: AutomationStudioLlmTaskRequest[] = [];
  const judgeRequests: AutomationStudioLlmTaskRequest[] = [];
  let running: string | undefined;

  const provider: AutomationStudioLlmProvider = {
    metadata: { provider: "scripted", model: "scripted-web-env" },
    estimateCostUsd: () => 0,
    runTask: async (request) => {
      const source = typeof request.metadata?.source === "string" ? request.metadata.source : undefined;
      if (source === "instructionAuthority") {
        asked.push({ taskKind: request.taskKind, source, scripted: true, at: Date.now() });
        return { response: { kind: "evidence_tool_decision", summary: "Read.", decision: { kind: "complete", result: { instructed: [] } } }, usage: USAGE };
      }
      if (request.taskKind === "loop_verification" && script.judged < script.judge.length) {
        asked.push({ taskKind: request.taskKind, source, scripted: true, at: Date.now() });
        judgeRequests.push(request);
        const diagnosis = script.judge[script.judged]!;
        script.judged += 1;
        return { response: { kind: "diagnosis", summary: "Judged the run.", diagnosis }, usage: USAGE };
      }
      const next = request.taskKind === "evidence_tool_decision" ? script.decisions[script.at] : undefined;
      asked.push({ taskKind: request.taskKind, source, scripted: next !== undefined, at: Date.now() });
      if (next === undefined) {
        unscripted.push(request.taskKind);
        unscriptedRequests.push(request);
        if (running) void fluxNodes.stop(WEB_NODE_OWNER, running, { reason: "Script exhausted" } as Parameters<FluxNodes["stop"]>[2]);
        throw new Error(`script exhausted at ${request.taskKind}`);
      }
      script.at += 1;
      const decision = typeof next === "function" ? next(request) : next;
      return { response: { kind: "evidence_tool_decision", summary: "Scripted.", decision }, usage: USAGE };
    }
  } as AutomationStudioLlmProvider;
  fluxiq.programs.automationStudio.bindLlmExecutionProvider(() => ({ provider }) as unknown as ReturnType<Parameters<typeof fluxiq.programs.automationStudio.bindLlmExecutionProvider>[0]>);

  return {
    rootDir: root,
    fluxiq,
    fluxNodes,
    client,
    traceStateDomain,
    asked,
    unscripted,
    unscriptedRequests,
    judgeRequests,
    setTape(on: boolean) {
      tape.on = on;
    },
    tapedCalls(): ClientGatewayTraceStateRecordedCall[] {
      return tape.entries
        .filter((entry) => !clientGatewayTraceStateIsBookkeepingCall(entry.callId))
        .map((entry, ordinal) => ({ ordinal, sequence: ordinal, operation: entry.operation, callId: entry.callId, answer: entry.answer, before: entry.before, after: entry.after ?? tape.sight, latencyMs: null, redacted: false }));
    },
    unscriptedTail(entries = 3, toolId?: string): string {
      const loop = (unscriptedRequests[0]?.context as { evidenceLoop?: { evidence?: Array<{ toolId?: unknown }> } } | undefined)?.evidenceLoop;
      const evidence = (loop?.evidence ?? []).filter((entry) => toolId === undefined || entry.toolId === toolId);
      return JSON.stringify(evidence.slice(-entries)).slice(0, 6000);
    },
    async run(request: WebEnvRunRequest, decisions: readonly WebEnvScriptedDecision[] = [], judge: readonly JsonObject[] = []): Promise<{ runId: string; events: WebEnvRunEvent[]; result: WebEnvRunResult; scriptedUsed: number }> {
      script.decisions = [...decisions];
      script.at = 0;
      script.judge = [...judge];
      script.judged = 0;
      const started = await fluxNodes.start(WEB_NODE_OWNER, request);
      if (!started.ok) throw new Error(`run start refused: ${JSON.stringify(started.refusal)}`);
      running = started.value.runId;
      try {
        const stream = await fluxNodes.events(WEB_NODE_OWNER, running, 0, new AbortController().signal);
        if (!stream.ok) throw new Error(`run events refused: ${JSON.stringify(stream.refusal)}`);
        const events: WebEnvRunEvent[] = [];
        for await (const event of stream.value) {
          events.push(event);
          if (event.type === "check_needed") {
            const answered = await fluxNodes.answer(WEB_NODE_OWNER, running, { type: "check_answer", eventId: event.eventId, pass: true } as Parameters<FluxNodes["answer"]>[2]);
            if (!answered.ok) throw new Error(`check answer refused: ${JSON.stringify(answered.refusal)}`);
          }
        }
        const state = await fluxNodes.get(WEB_NODE_OWNER, running);
        if (!state.ok || !state.value.result) throw new Error(`run ended without result: ${JSON.stringify(events)}`);
        return { runId: running, events, result: state.value.result, scriptedUsed: script.at };
      } finally {
        running = undefined;
      }
    },
    async close(): Promise<void> {
      try {
        await fluxiq.close();
      } finally {
        if (ownsRoot) await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
      }
    }
  };
}
