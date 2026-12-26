// Local loopback HTTP + RFC 6455 WS Gateway wrapping Core's symbolic FluxNode engine (zero LLM calls).
// Serves `/client`, `/api/client-gateway/*`, `/api/programs/automation-studio/*`, and `/api/fluxnode/v1/*`.

import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";
import { DEFAULT_FLOW_STORE_PATH, DEFAULT_TASK_TIMEOUT_MS, OWNER_CALLER, REPO_ROOT } from "./cli.mjs";
import { createInstrumentedSymbolicHost, createPersistentJsonFlowStore, loadCoreModules, loadDomainEnvironmentBundle } from "./core-loader.mjs";
import { countViewNodes, extractRowsAndColumns, percentile, sampleViewNodes, summarizeRunResult } from "./metrics.mjs";
import { createFreshTracker, makeSpecForTask } from "./task-runner.mjs";
import { buildOfflineTraceBundle, writeOfflineTraceBundle } from "./trace-exporter.mjs";

export const STOCK_CHAT_ACTION_TIMEOUT_MS = 25_000;
export const STOCK_CHAT_GATEWAY_WAIT_MS = 35_000;

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_WS_FRAME_BYTES = 16 * 1024 * 1024;
const MAX_HTTP_BODY_BYTES = 4 * 1024 * 1024;
const PROTOCOL_VERSION = "0.1";
const PROJECT_ID = "real-web-lab-project";
const PROJECT_NAME = "Real Web Lab";

const safeEq = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
};
const makeEnv = (type, payload, sessionId) => JSON.stringify({ id: randomUUID(), type, protocolVersion: PROTOCOL_VERSION, timestamp: Date.now(), ...(sessionId ? { sessionId } : {}), payload });
const writeJson = (res, status, body) => {
  if (res.writableEnded || res.destroyed) return;
  const data = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(data), "cache-control": "no-store" });
  res.end(data);
};
const readJsonBody = (req, limit = MAX_HTTP_BODY_BYTES) => new Promise((resolve, reject) => {
  const chunks = [];
  let total = 0;
  req.on("data", (chunk) => {
    total += chunk.length;
    if (total > limit) {
      req.destroy();
      return reject(new Error(`Body exceeded ${limit} bytes.`));
    }
    chunks.push(chunk);
  });
  req.on("end", () => {
    const raw = Buffer.concat(chunks).toString("utf8").trim();
    if (!raw) return resolve({});
    try { resolve(JSON.parse(raw)); } catch { reject(new Error("Body is not valid JSON.")); }
  });
  req.on("error", reject);
});

function createConversationStore(projectId) {
  const threads = new Map();
  let turnSeq = 1;
  const open = ({ subjectKind, subjectId, title, fresh } = {}) => {
    const kind = subjectKind === "flow" || subjectKind === "build" || subjectKind === "run" ? subjectKind : "project";
    const id = typeof subjectId === "string" && subjectId.trim() ? subjectId.trim() : projectId;
    if (!fresh) {
      for (const e of threads.values()) if (e.conversation.subject.kind === kind && e.conversation.subject.id === id && e.conversation.status === "open") return e.conversation;
    }
    const now = Date.now();
    const conversation = { conversationId: `conv-${randomUUID()}`, projectId, subject: { kind, id }, status: "open", title: typeof title === "string" && title.trim() ? title.trim() : "Lab task", revision: 1, turnCount: 0, pendingAskCount: 0, createdAt: now, updatedAt: now };
    threads.set(conversation.conversationId, { conversation, turns: [] });
    return conversation;
  };
  const appendTurn = (conversationId, { author, text, actorId = null }) => {
    const entry = threads.get(conversationId) ?? threads.get(open({ fresh: true }).conversationId);
    const now = Date.now();
    const turn = { turnId: `turn-${turnSeq++}`, conversationId: entry.conversation.conversationId, ordinal: entry.turns.length + 1, author, createdAt: now, text: String(text ?? "").slice(0, 16_000), actorId, ask: null, attachment: null };
    entry.turns.push(turn);
    Object.assign(entry.conversation, { turnCount: entry.turns.length, revision: entry.conversation.revision + 1, updatedAt: now });
    return { conversation: entry.conversation, turn };
  };
  const getThread = (conversationId, sinceTurnId, limit = 50) => {
    const entry = threads.get(conversationId);
    if (!entry) return null;
    const idx = sinceTurnId ? entry.turns.findIndex((t) => t.turnId === sinceTurnId) : -1;
    const start = idx >= 0 ? idx + 1 : 0;
    const turns = entry.turns.slice(start, start + limit);
    return { conversation: entry.conversation, turns, hasMore: start + turns.length < entry.turns.length };
  };
  return { open, appendTurn, getThread, list: (limit = 50) => [...threads.values()].map((e) => e.conversation).slice(-limit) };
}

export function buildActionRequest(req, seq, sessionId) {
  const parameters = { ...(req.params ?? {}) };
  const ref = req.targetRef ?? (typeof parameters.target === "string" ? parameters.target : undefined) ?? (typeof parameters.list === "string" ? parameters.list : undefined) ?? (typeof parameters.control === "string" ? parameters.control : undefined);
  if (ref) {
    if (req.action === "read_list" || req.action === "next_page") { if (typeof parameters.list !== "string") parameters.list = ref; }
    else if (typeof parameters.target !== "string") parameters.target = ref;
  }
  const commandId = `stock-chat-${seq}-${req.action}-${randomUUID().slice(0, 6)}`;
  return { commandId, wire: makeEnv("server.execute_action", { commandId, actionType: `web-automation.${req.action}`, lasting: false, timeoutMs: STOCK_CHAT_ACTION_TIMEOUT_MS, ...(ref ? { target: { ref } } : {}), parameters }, sessionId) };
}

const isFullEnvironmentView = (view) =>
  Boolean(view && typeof view === "object" && !Array.isArray(view) && Array.isArray(view.nodes));

export function recordSymbolicTraceStep(tracker, { beforeView, req, reply, afterView }) {
  if (!Array.isArray(tracker.recordedSteps)) tracker.recordedSteps = [];
  const step = {
    stepIndex: tracker.recordedSteps.length,
    beforeView: isFullEnvironmentView(beforeView) ? beforeView : undefined,
    req: {
      action: req?.action,
      ...(req?.targetRef ? { targetRef: req.targetRef } : {}),
      ...(req?.params !== undefined ? { params: req.params } : {}),
      ...(req?.safety ? { safety: req.safety } : {})
    },
    reply,
    afterView: isFullEnvironmentView(afterView) ? afterView : undefined
  };
  tracker.recordedSteps.push(step);
  return step;
}

export function applyActionReplyToTracker(req, rawReply, tracker, beforeView = tracker.lastView ?? undefined) {
  let reply = rawReply;
  if (reply?.view) {
    tracker.lastView = reply.view;
    tracker.viewsCaptured += 1;
    if (!tracker.initialFullView) tracker.initialFullView = reply.view;
  } else if (reply?.ok && req?.action === "read" && tracker.lastView) {
    reply = { ...reply, view: tracker.lastView };
  }
  const afterView = reply?.view ?? undefined;
  const step = recordSymbolicTraceStep(tracker, { beforeView, req, reply, afterView });
  return { reply, step };
}

export function buildRecordedTraceSession({
  taskId,
  environmentId = "web-automation",
  industry = "general",
  suite = "stock-chat",
  startUrl,
  instruction,
  goalCompile,
  status,
  initialView,
  lastView,
  recordedSteps = [],
  recordedAtMs = Date.now()
}) {
  const steps = Array.isArray(recordedSteps) ? recordedSteps : [];
  const recordings = steps.map((step, idx) => {
    const req = step?.req;
    const reply = step?.reply;
    const actionName = typeof req === "string" ? req : (req?.action ?? step?.action);
    const targetRef = (typeof req === "object" && req !== null ? req.targetRef : undefined) ?? step?.targetRef;
    const params = typeof req === "object" && req !== null ? (req.params ?? step?.params) : step?.params;
    const data = reply?.data !== undefined ? reply.data : step?.data;
    const error = reply?.error !== undefined ? reply.error : step?.error;
    const rec = {
      stepIndex: Number.isInteger(step?.stepIndex) ? step.stepIndex : idx,
      action: {
        action: actionName,
        ...(targetRef ? { targetRef } : {}),
        ...(params !== undefined ? { params } : {})
      },
      dispatchResult: {
        ok: Boolean(reply?.ok ?? step?.ok),
        ...(data !== undefined ? { data } : {}),
        ...(error !== undefined ? { error } : {})
      }
    };
    if (isFullEnvironmentView(step?.beforeView)) rec.beforeView = step.beforeView;
    if (isFullEnvironmentView(step?.afterView)) rec.afterView = step.afterView;
    return rec;
  });

  const resolvedInitialView =
    (isFullEnvironmentView(initialView) ? initialView : undefined) ??
    recordings.find((r) => isFullEnvironmentView(r.beforeView))?.beforeView ??
    recordings.find((r) => isFullEnvironmentView(r.afterView))?.afterView ??
    (isFullEnvironmentView(lastView) ? lastView : undefined) ??
    { settled: false, nodes: [], ...(typeof startUrl === "string" && startUrl ? { context: { url: startUrl } } : {}) };

  return {
    taskId: String(taskId ?? "chat-task"),
    environmentId,
    industry,
    suite,
    outcome: status ?? "unknown",
    ...(typeof startUrl === "string" && startUrl ? { startUrl } : {}),
    ...(goalCompile ? { goalCompile } : {}),
    instruction: typeof instruction === "string" ? instruction : "",
    initialView: resolvedInitialView,
    recordings,
    recordedAtMs
  };
}

export async function exportGatewayRunTrace(sessionInput, replayCorpusDir) {
  if (typeof replayCorpusDir !== "string" || replayCorpusDir.trim().length === 0) {
    return null;
  }
  try {
    const session = buildRecordedTraceSession(sessionInput);
    const bundle = buildOfflineTraceBundle(session);
    const written = await writeOfflineTraceBundle(bundle, replayCorpusDir);
    return {
      exported: true,
      path: written.filePath,
      redactionCount: written.redactionCount
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[lab-gateway] Offline trace export failed for task "${sessionInput?.taskId ?? "unknown"}": ${message}`);
    return { exported: false, error: message };
  }
}

function extractActionReply(msgPayload) {
  const outer = msgPayload && typeof msgPayload === "object" ? msgPayload : {};
  const inner = outer.payload && typeof outer.payload === "object" ? outer.payload : outer;
  const rawStatus = outer.status ?? inner.status;
  const ok = rawStatus === "succeeded";
  const view = inner.view ?? outer.view;
  const data = inner.data ?? outer.data;
  const error = ok ? undefined : (outer.error ?? outer.failure?.message ?? inner.message ?? `Action status: ${String(rawStatus)}`);
  return { ok, rawStatus, ...(view !== undefined ? { view } : {}), ...(data !== undefined ? { data } : {}), ...(error ? { error } : {}), ...(outer.failure?.code ? { failureCode: outer.failure.code } : {}) };
}

export async function createLabGatewayServer({
  repoRoot = REPO_ROOT,
  flowStorePath = DEFAULT_FLOW_STORE_PATH,
  freshFlows = false,
  taskTimeoutMs = DEFAULT_TASK_TIMEOUT_MS,
  defaultStartUrl,
  defaultTaskId = "chat-task",
  industry,
  defaultIndustry = "general",
  suite,
  defaultSuite = "stock-chat",
  replayCorpusDir
} = {}) {
  const resolvedIndustry = industry ?? defaultIndustry ?? "general";
  const resolvedSuite = suite ?? defaultSuite ?? "stock-chat";
  const { webEnvironment, resolveCoreRoot } = await loadDomainEnvironmentBundle(repoRoot);
  const coreRoot = resolveCoreRoot();
  const globalPath = path.join(coreRoot, ".fluxiq", "models", "global-model.fxkm");
  const l2Path = path.join(repoRoot, ".fluxiq", "models", "env-web.fxkm");
  if (!existsSync(globalPath) || !existsSync(l2Path)) throw new Error(`Missing live FXKM models: ${globalPath}, ${l2Path}`);

  const wsBase = path.join(coreRoot, "packages", "fluxiq", "dist", "server", "client-gateway-websocket");
  const apiBase = path.join(coreRoot, "packages", "fluxiq", "dist", "server", "fluxnode-api");
  const [{ encodeWebSocketFrame }, { readWebSocketFrame }, fluxNodeApi, core] = await Promise.all([
    import(pathToFileURL(path.join(wsBase, "encode-frame.js")).href),
    import(pathToFileURL(path.join(wsBase, "read-frame.js")).href),
    import(pathToFileURL(path.join(apiBase, "index.js")).href),
    loadCoreModules(coreRoot)
  ]);

  const modelDb = await core.openLayeredModelDatabase({ globalPath, envPaths: [l2Path] });
  const flowStore = await createPersistentJsonFlowStore(flowStorePath, freshFlows);
  const serviceDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-stock-chat-svc-"));
  const activeRef = { current: null };
  const instrumentedHost = createInstrumentedSymbolicHost({ core, modelDb, flowStore, webEnvironment, activeRef });
  const service = new core.AutomationStudioService({
    dataDir: serviceDir,
    llmProviderResolver: () => { throw new Error("ZERO-LLM violation: llmProviderResolver invoked in stock-chat symbolic lab."); }
  });
  const fluxNodes = core.createFluxNodeService({ service, domainId: webEnvironment.id, symbolic: instrumentedHost, runStore: core.createMemoryFluxNodeRunStore() });

  const enrolmentTicket = randomUUID();
  const sessionToken = randomUUID();
  const sessionId = `lab-sess-${randomUUID().slice(0, 8)}`;
  const conversations = createConversationStore(PROJECT_ID);
  let activeSocket = null;
  let connectedClientId = "stock-chrome";
  let sessionReady = false;
  let activeTabId;
  let activeUrl = defaultStartUrl;
  let activitySeq = 0;
  let resolveReady;
  let rejectReady;
  const readyPromise = new Promise((res, rej) => {
    resolveReady = res;
    rejectReady = rej;
  });
  const pendingActions = new Map();
  const pendingDevCommands = new Map();
  const runWaiters = new Set();
  const completedRuns = [];

  const sendWsText = (text) => {
    if (!activeSocket || activeSocket.destroyed || !activeSocket.writable) return false;
    activeSocket.write(encodeWebSocketFrame(0x1, Buffer.from(text, "utf8")));
    return true;
  };
  const emitActivity = (runId, phase, label, detail, { conversationId, final = false } = {}) => {
    sendWsText(makeEnv("server.activity", {
      activityId: runId, sequence: ++activitySeq, subject: { kind: "run", id: runId, projectId: PROJECT_ID },
      phase, label: String(label).slice(0, 160),
      ...(detail ? { detail: { ...detail, title: String(detail.title).slice(0, 160) } } : {}),
      ...(conversationId ? { conversationId } : {}), ...(final ? { final: true } : {}), at: new Date().toISOString()
    }, sessionId));
  };
  const emitConversationChanged = (conversationId) => sendWsText(makeEnv("server.conversation_changed", { conversationId, projectId: PROJECT_ID }, sessionId));

  const callPending = (map, key, wire, label, timeoutMs) => {
    if (!activeSocket || !sessionReady) return Promise.reject(new Error(`Cannot send ${label}: extension WS session not ready.`));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        map.delete(key);
        reject(new Error(`${label} timed out after ${timeoutMs}ms.`));
      }, timeoutMs);
      map.set(key, { resolve, reject, timer });
      sendWsText(wire);
    });
  };
  const sendDevTestCommand = (command, payload = {}, timeoutMs = 25_000) => {
    const requestId = `dev-${randomUUID().slice(0, 10)}`;
    return callPending(
      pendingDevCommands,
      requestId,
      makeEnv("server.dev_test_command", { requestId, command, payload }, sessionId),
      `Dev-test "${command}"`,
      timeoutMs
    );
  };
  const sendExecuteAction = (cmd, timeoutMs = STOCK_CHAT_GATEWAY_WAIT_MS) => callPending(pendingActions, cmd.commandId, cmd.wire, `execute_action ${cmd.commandId}`, timeoutMs);

  const captureInitialView = async (url, tracker) => {
    if (tracker.lastView) {
      if (!tracker.initialFullView) tracker.initialFullView = tracker.lastView;
      return tracker.lastView;
    }
    const switched = extractActionReply(await sendExecuteAction(buildActionRequest({ action: "tab", params: { operation: "switch", url } }, ++tracker.actionSeq, sessionId)));
    if (switched.ok && switched.view) {
      tracker.lastView = switched.view;
      if (!tracker.initialFullView) tracker.initialFullView = switched.view;
      tracker.viewsCaptured += 1;
      return switched.view;
    }
    const navigated = extractActionReply(await sendExecuteAction(buildActionRequest({ action: "navigate", params: { url } }, ++tracker.actionSeq, sessionId)));
    if (!navigated.ok || !navigated.view) throw new Error(`Could not capture initial EnvironmentView over WS: ${navigated.error ?? "no view returned"}`);
    tracker.lastView = navigated.view;
    if (!tracker.initialFullView) tracker.initialFullView = navigated.view;
    tracker.viewsCaptured += 1;
    return navigated.view;
  };

  const dispatchSymbolicAction = async (req, tracker) => {
    const seq = ++tracker.actionSeq;
    const beforeView = tracker.lastView ?? undefined;
    const t0 = performance.now();
    let rawReply;
    try {
      rawReply = extractActionReply(await sendExecuteAction(buildActionRequest(req, seq, sessionId)));
    } catch (err) {
      rawReply = { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    const { reply } = applyActionReplyToTracker(req, rawReply, tracker, beforeView);
    if (reply.data !== undefined) tracker.dataPayloads.push(reply.data);
    tracker.actionsDispatched.push({
      seq, action: req.action, safety: req.safety, ...(req.targetRef ? { targetRef: req.targetRef } : {}), params: req.params,
      ok: reply.ok, durationMs: Number((performance.now() - t0).toFixed(2)),
      ...(reply.rawStatus ? { rawStatus: reply.rawStatus } : {}), ...(reply.failureCode ? { failureCode: reply.failureCode } : {}),
      ...(reply.error ? { error: reply.error } : {}), ...(Array.isArray(reply.data?.rows) ? { rowsCount: reply.data.rows.length } : {})
    });
    return reply;
  };

  const pumpRunToCompletion = async ({ runId, name, conversationId, startUrl, text, tracker, startedAt }) => {
    const abort = new AbortController();
    const events = [];
    const timer = setTimeout(() => abort.abort(), taskTimeoutMs + 10_000);
    try {
      const stream = await fluxNodes.events(OWNER_CALLER, runId, 0, abort.signal);
      if (stream.ok) {
        for await (const ev of stream.value) {
          events.push(ev);
          if (ev.type === "step") {
            const st = ev.state === "succeeded" ? "succeeded" : ev.state === "failed" ? "failed" : "started";
            emitActivity(runId, "running", ev.label, { kind: "step", title: ev.label, status: st, ref: ev.stepId }, { conversationId });
          } else if (ev.type === "activity") {
            emitActivity(runId, "running", ev.title, { kind: "note", title: ev.title, ...(ev.detail ? { text: ev.detail } : {}), ...(ev.status ? { status: ev.status } : {}) }, { conversationId });
          }
        }
      }
    } catch {
      /* best-effort: abort timeout ends event streaming cleanly */
    } finally {
      clearTimeout(timer);
    }
    const stateOut = await fluxNodes.get(OWNER_CALLER, runId).catch(() => ({ ok: false }));
    const result = stateOut.ok ? stateOut.value.result : undefined;
    const wallMs = Number((performance.now() - startedAt).toFixed(2));
    const attempt = summarizeRunResult(result, events, tracker, wallMs);
    const extracted = extractRowsAndColumns(tracker.dataPayloads);
    const counts = tracker.lastView ? countViewNodes(tracker.lastView) : null;
    const traceExport = replayCorpusDir
      ? await exportGatewayRunTrace({
        taskId: defaultTaskId,
        environmentId: webEnvironment.id,
        industry: resolvedIndustry,
        suite: resolvedSuite,
        startUrl,
        instruction: text,
        goalCompile: tracker.goalCompile,
        status: result?.status ?? "unknown",
        initialView: tracker.initialFullView,
        lastView: tracker.lastView,
        recordedSteps: tracker.recordedSteps,
        recordedAtMs: Date.now()
      }, replayCorpusDir)
      : null;
    const summary = {
      runId, name, conversationId, startUrl, instruction: text, status: result?.status ?? "unknown",
      rows: extracted.rowCount, columns: extracted.columns, sampleRows: extracted.sampleRows,
      p50: percentile(tracker.stepDurationsMs, 50), p95: percentile(tracker.stepDurationsMs, 95),
      actions: attempt.actionsDispatched, viewsCaptured: tracker.viewsCaptured,
      initialView: counts ? { nodeCount: counts.total, listNodeCount: counts.listCount, sampleNodes: sampleViewNodes(tracker.lastView, 6) } : null,
      cost: attempt.cost, offline: attempt.offline, goalCompile: tracker.goalCompile,
      endingCode: attempt.endingCode, endingCause: attempt.endingCause, waitingFor: attempt.waitingFor,
      engineLogs: tracker.engineLogs, eventsCount: events.length, wallMs,
      ...(traceExport ? { traceExport } : {})
    };
    activeRef.current = null;
    completedRuns.push(summary);
    conversations.appendTurn(conversationId, { author: "automation", text: `Run ${summary.status}: extracted ${summary.rows} row(s), ${summary.actions.length} action(s), ${summary.cost?.calls ?? 0} LLM calls (${wallMs}ms).` });
    emitConversationChanged(conversationId);
    emitActivity(runId, summary.status === "achieved" ? "done" : "failed", `Run finished: ${summary.status}`, { kind: "note", title: `Run ${summary.status}`, status: summary.status === "achieved" ? "succeeded" : "failed" }, { conversationId, final: true });
    for (const waiter of [...runWaiters]) {
      if (!waiter.runId || waiter.runId === runId) {
        clearTimeout(waiter.timer);
        runWaiters.delete(waiter);
        waiter.resolve(summary);
      }
    }
  };

  const startSymbolicRunFromTurn = async ({ conversationId, text, pageUrl }) => {
    const startUrl = pageUrl || activeUrl || defaultStartUrl;
    if (!startUrl) throw new Error("Cannot start symbolic run: no pageUrl or defaultStartUrl available.");
    activeUrl = startUrl;
    const task = { id: String(defaultTaskId).replace(/[^A-Za-z0-9_.-]/gu, "_"), startUrl, instruction: text };
    const spec = makeSpecForTask(task, webEnvironment, taskTimeoutMs);
    const registered = await fluxNodes.register(OWNER_CALLER, { spec });
    if (!registered.ok) throw new Error(`FluxNode register failed: ${registered.refusal.code}: ${registered.refusal.message}`);
    const tracker = createFreshTracker();
    tracker.initialFullView = null;
    tracker.recordedSteps = [];
    activeRef.current = { task, ctrl: { getView: () => captureInitialView(startUrl, tracker), dispatch: (req) => dispatchSymbolicAction(req, tracker) }, tracker };
    const startedAt = performance.now();
    const started = await fluxNodes.start(OWNER_CALLER, { name: spec.name, inputs: {} });
    if (!started.ok) {
      activeRef.current = null;
      throw new Error(`FluxNode start failed: ${started.refusal.code}: ${started.refusal.message}`);
    }
    const { runId, name } = started.value;
    emitActivity(runId, "running", "Running symbolic task", { kind: "note", title: "Symbolic run started", status: "started" }, { conversationId });
    void pumpRunToCompletion({ runId, name, conversationId, startUrl, text, tracker, startedAt });
    return { runId, name };
  };

  const handleWsMessage = (rawText) => {
    let msg;
    try { msg = JSON.parse(rawText); } catch { return; }
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "client.hello") {
      const hello = msg.payload ?? {};
      if (typeof hello.clientId === "string" && hello.clientId) connectedClientId = hello.clientId;
      if (hello.enrolmentTicket !== undefined && !safeEq(hello.enrolmentTicket, enrolmentTicket)) {
        sendWsText(makeEnv("server.error", { code: "enrolment.unknown", message: "Invalid enrolment ticket." }));
        activeSocket?.end();
        return;
      }
      sessionReady = true;
      sendWsText(makeEnv("server.session_ready", { sessionId, token: sessionToken, projectId: PROJECT_ID }, sessionId));
      resolveReady?.({ sessionId, clientId: connectedClientId });
      return;
    }
    if (msg.type === "client.dev_test_result") {
      const reqId = msg.requestId ?? msg.payload?.requestId;
      const entry = pendingDevCommands.get(reqId);
      if (entry) {
        pendingDevCommands.delete(reqId);
        clearTimeout(entry.timer);
        entry.resolve(msg.result ?? msg.payload?.result ?? msg.payload);
      }
      return;
    }
    if (msg.type === "client.action_result") {
      const entry = pendingActions.get(msg.payload?.commandId);
      if (entry) {
        pendingActions.delete(msg.payload.commandId);
        clearTimeout(entry.timer);
        entry.resolve(msg.payload);
      }
      return;
    }
    if (msg.type === "client.state_update") {
      const parsedTab = Number(msg.payload?.state?.activeTabId ?? msg.payload?.activeContextId);
      if (Number.isInteger(parsedTab) && parsedTab >= 0) activeTabId = parsedTab;
      if (typeof msg.payload?.state?.url === "string" && /^https?:\/\//iu.test(msg.payload.state.url)) activeUrl = msg.payload.state.url;
    }
  };

  const handleProgramEndpoint = async (endpoint, body, res) => {
    if (endpoint === "projects") return writeJson(res, 200, { ok: true, payload: { projects: [{ id: PROJECT_ID, name: PROJECT_NAME, updatedAt: Date.now() }] } });
    if (endpoint === "list-conversations") return writeJson(res, 200, { ok: true, payload: { conversations: conversations.list(body.limit ?? 50), unreadableProjects: [] } });
    if (endpoint === "open-conversation") return writeJson(res, 200, { ok: true, payload: { conversation: conversations.open(body) } });
    if (endpoint === "get-conversation") return writeJson(res, 200, { ok: true, payload: { conversation: conversations.getThread(String(body.conversationId ?? ""), body.sinceTurnId, body.limit ?? 50) } });
    if (endpoint === "append-turn") {
      const text = String(body.text ?? "").trim();
      const { conversation, turn } = conversations.appendTurn(String(body.conversationId ?? ""), { author: "person", text, actorId: "lab-user" });
      const pageUrl = typeof body.onScreen?.pageUrl === "string" ? body.onScreen.pageUrl : undefined;
      try {
        const run = await startSymbolicRunFromTurn({ conversationId: conversation.conversationId, text, pageUrl });
        const startText = `Started symbolic run ${run.runId} (0 LLM calls).`;
        conversations.appendTurn(conversation.conversationId, { author: "automation", text: startText });
        emitConversationChanged(conversation.conversationId);
        return writeJson(res, 200, { ok: true, payload: { turn, response: { decision: "invoke", capabilityId: "flow.createHere", text: startText, execution: { status: "started", run }, run }, problem: null } });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        conversations.appendTurn(conversation.conversationId, { author: "automation", text: `Failed to start run: ${message}` });
        emitConversationChanged(conversation.conversationId);
        return writeJson(res, 500, { ok: false, error: message });
      }
    }
    if (endpoint === "model-readiness") return writeJson(res, 200, { ok: true, payload: { keys: [] } });
    if (["list-flows", "list-automations", "list-tasks", "list-parts"].includes(endpoint)) return writeJson(res, 200, { ok: true, payload: { items: [], flows: [], tasks: [], parts: [] } });
    if (endpoint === "list-task-outcomes") return writeJson(res, 200, { ok: true, payload: { outcomes: [] } });
    return writeJson(res, 200, { ok: true, payload: {} });
  };

  const server = createServer(async (req, res) => {
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    if (typeof req.headers.origin === "string" && req.headers.origin.startsWith("chrome-extension://")) {
      res.setHeader("access-control-allow-origin", req.headers.origin);
      res.setHeader("access-control-allow-headers", "authorization, content-type, accept, last-event-id, fluxiq-client");
      res.setHeader("access-control-allow-methods", "GET, POST, PUT, OPTIONS");
      res.setHeader("vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }
    if (reqUrl.pathname === "/health") return writeJson(res, 200, { ok: true, sessionReady });
    const auth = req.headers.authorization ?? "";
    if (!safeEq(auth.startsWith("Bearer ") ? auth.slice(7).trim() : "", sessionToken)) return writeJson(res, 401, { ok: false, error: "Unauthorized lab gateway request." });

    if (reqUrl.pathname === "/api/client-gateway/snapshot" && req.method === "GET") {
      return writeJson(res, 200, { ok: true, payload: { sessions: [{ sessionId, clientId: connectedClientId, projectId: PROJECT_ID, status: activeSocket && sessionReady ? "connected" : "disconnected" }], webRuntime: { automationStudio: { activeProjectId: PROJECT_ID, activeProjectName: PROJECT_NAME } } } });
    }
    if (reqUrl.pathname === "/api/client-gateway/first-project" && req.method === "POST") return writeJson(res, 200, { ok: true, payload: { projectId: PROJECT_ID } });
    if (reqUrl.pathname === "/api/client-gateway/automation-studio-context" && req.method === "POST") {
      const body = await readJsonBody(req);
      return writeJson(res, 200, { ok: true, payload: { activeProjectId: body.activeProjectId ?? PROJECT_ID, activeFlowId: body.activeFlowId ?? null } });
    }
    if (reqUrl.pathname === "/api/client-gateway/forget-pairing" && req.method === "POST") return writeJson(res, 200, { ok: true, payload: {} });
    if (reqUrl.pathname.startsWith("/api/client-gateway/trace-artifacts/") && req.method === "PUT") {
      req.resume();
      return writeJson(res, 200, { ok: true, payload: { stored: true } });
    }
    if (reqUrl.pathname.startsWith("/api/programs/automation-studio/state-assets/") && req.method === "PUT") {
      req.resume();
      return writeJson(res, 200, { ok: true, payload: { contentRef: `lab://state-assets/${reqUrl.pathname.split("/").pop() ?? "asset"}` } });
    }
    if (reqUrl.pathname === "/api/recordings" && req.method === "GET") return writeJson(res, 200, { items: [], page: 1, pageSize: 10, total: 0 });
    if (reqUrl.pathname.startsWith("/api/fluxnode/v1/")) {
      const reply = await fluxNodeApi.answerFluxNodeCall(fluxNodes, OWNER_CALLER, {
        method: req.method ?? "GET", url: reqUrl,
        header: (n) => {
          const v = req.headers[n.toLowerCase()];
          return v === undefined ? undefined : Array.isArray(v) ? v.join(", ") : v;
        },
        readBody: (limit) => fluxNodeApi.readFluxNodeJsonBody(req, limit)
      }, MAX_HTTP_BODY_BYTES);
      if (reply.kind === "refusal") return fluxNodeApi.writeFluxNodeRefusal(res, reply.refusal);
      if (reply.kind === "json") return fluxNodeApi.writeFluxNodeJson(res, 200, reply.body);
      return fluxNodeApi.streamFluxNodeEvents(res, reply.events, reply.controller, 15_000);
    }
    const progMatch = /^\/api\/programs\/automation-studio\/([^/]+)$/u.exec(reqUrl.pathname);
    if (progMatch && req.method === "POST") {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        return writeJson(res, 400, { ok: false, error: err instanceof Error ? err.message : String(err) });
      }
      return handleProgramEndpoint(decodeURIComponent(progMatch[1]), body, res);
    }
    return writeJson(res, 404, { ok: false, error: `Unknown lab gateway endpoint: ${req.method} ${reqUrl.pathname}` });
  });

  server.on("upgrade", (req, socket, head) => {
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    const key = req.headers["sec-websocket-key"];
    if (reqUrl.pathname !== "/client" || typeof key !== "string") {
      socket.write(`HTTP/1.1 ${reqUrl.pathname !== "/client" ? "404 Not Found" : "400 Bad Request"}\r\n\r\n`);
      return socket.destroy();
    }
    const accept = createHash("sha1").update(`${key}${WS_GUID}`).digest("base64");
    socket.write(["HTTP/1.1 101 Switching Protocols", "Upgrade: websocket", "Connection: Upgrade", `Sec-WebSocket-Accept: ${accept}`, "", ""].join("\r\n"));
    if (activeSocket && activeSocket !== socket) activeSocket.destroy();
    activeSocket = socket;
    sessionReady = false;
    let buffer = Buffer.alloc(0);
    let frags = [];
    const onData = (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        const read = readWebSocketFrame(buffer, MAX_WS_FRAME_BYTES);
        if (read.kind === "incomplete") break;
        if (read.kind === "too_large") return socket.destroy();
        buffer = buffer.subarray(read.frame.bytesRead);
        const { fin, opcode, payload } = read.frame;
        if (opcode === 0x8) {
          socket.write(encodeWebSocketFrame(0x8, Buffer.alloc(0)));
          return socket.end();
        }
        if (opcode === 0x9) {
          socket.write(encodeWebSocketFrame(0xa, payload));
          continue;
        }
        if (opcode === 0x1 || opcode === 0x0) {
          frags.push(payload);
          if (fin) {
            const text = Buffer.concat(frags).toString("utf8");
            frags = [];
            handleWsMessage(text);
          }
        }
      }
    };
    const clearSocket = () => {
      if (activeSocket === socket) {
        activeSocket = null;
        sessionReady = false;
      }
    };
    socket.on("data", onData);
    socket.on("close", clearSocket);
    socket.on("error", clearSocket);
    if (head.length > 0) onData(head);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  const rejectMap = (map, msg) => {
    for (const e of map.values()) {
      clearTimeout(e.timer);
      e.reject(new Error(msg));
    }
    map.clear();
  };
  const close = async () => {
    rejectReady?.(new Error("Lab gateway closed before session ready."));
    rejectMap(pendingActions, "Lab gateway closed.");
    rejectMap(pendingDevCommands, "Lab gateway closed.");
    for (const w of runWaiters) {
      clearTimeout(w.timer);
      w.reject(new Error("Lab gateway closed."));
    }
    runWaiters.clear();
    activeSocket?.destroy();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve()));
    await fluxNodes.close?.();
    await instrumentedHost.close();
    await service.close();
    await modelDb.close();
    await rm(serviceDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 })
      .catch(/* best-effort: temporary lab service directory cleanup on close */ () => undefined);
  };

  return {
    port, gatewayUrl: `ws://127.0.0.1:${port}/client`, coreApiUrl: `http://127.0.0.1:${port}`,
    enrolmentTicket, sessionToken, sessionId, projectId: PROJECT_ID,
    setActiveUrl: (url) => { activeUrl = url; }, getActiveTabId: () => activeTabId,
    setActiveTab: (tabId) => {
      activeTabId = tabId;
      sendWsText(makeEnv("server.set_active_tab", { tabId: String(tabId) }, sessionId));
    },
    waitForSessionReady: (timeoutMs = 15_000) => Promise.race([readyPromise, new Promise((_, rej) => setTimeout(() => rej(new Error(`Extension WS session not ready after ${timeoutMs}ms.`)), timeoutMs))]),
    sendDevTestCommand,
    waitForRunCompletion: (timeoutMs = taskTimeoutMs + 20_000, runId) => {
      const found = runId ? completedRuns.find((r) => r.runId === runId) : completedRuns[completedRuns.length - 1];
      if (found) return Promise.resolve(found);
      return new Promise((resolve, reject) => {
        const w = {
          runId,
          resolve,
          reject,
          timer: setTimeout(() => {
            runWaiters.delete(w);
            reject(new Error(`Timed out waiting for run completion after ${timeoutMs}ms.`));
          }, timeoutMs)
        };
        runWaiters.add(w);
      });
    },
    getCompletedRuns: () => [...completedRuns],
    close
  };
}
