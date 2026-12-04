// The panel's one door to a FluxNode run: `panelFluxNodeRun` with an `op`. The background holds the SDK client and
// the paired-client token; the panel holds neither and asks here, so the chat's FluxNode port
// (`panel/chat/transport/ports/fluxnodes/`) is the SDK's own client seen through messages.
//
// Each op names only the fields it needs and sends the SDK exactly those, never the panel's message spread into a
// request, so a panel cannot widen what the pairing token asks for. A carry on's secret inputs are one of those fields:
// they reach the SDK's start and are kept, logged and answered nowhere here, whatever becomes of the call.

import type { PanelRelayResponse } from "../../../shared/protocol";
import type { PanelRelayContext } from "../relay-context";
import { relayFailure } from "../relay-failure";
import { collectEvents } from "./collect-events";
import type { FluxNodeRunClient, FluxNodeRunClientSource } from "./run-client";
import { NOT_PAIRED, relayFailureOf } from "./relay-failure-of";
import { runsOfAttempts, type AttemptAsked } from "./runs-of-attempts";

export type FluxNodeRunRelayDeps = {
  readonly client: FluxNodeRunClientSource;
  readonly projectId: PanelRelayContext["projectId"];
  /** This browser's client gateway session id: the session a run's acts go to (Core matches it to `ClientGatewaySession.sessionId`). */
  readonly clientSessionId?: () => string | undefined;
};

type RunMessage = {
  readonly op?: unknown;
  readonly runId?: unknown;
  readonly after?: unknown;
  readonly eventId?: unknown;
  readonly outcome?: unknown;
  readonly note?: unknown;
  readonly action?: unknown;
  readonly request?: unknown;
  readonly projectId?: unknown;
  readonly flowId?: unknown;
  readonly attempts?: unknown;
};

/** The calls that name no run. */
const OF_NO_RUN: ReadonlySet<string> = new Set(["start", "startFlow", "runsOfAttempts"]);
const OPS: ReadonlySet<string> = new Set(["start", "startFlow", "events", "answer", "stop", "control", "read", "runsOfAttempts"]);

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const record = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

export async function relayFluxNodeRun(message: RunMessage, deps: FluxNodeRunRelayDeps): Promise<PanelRelayResponse> {
  const op = text(message.op);
  const runId = text(message.runId);
  if (op === undefined || !OPS.has(op)) return relayFailure("invalid_request", "That request names no FluxNode run call.");
  if (!OF_NO_RUN.has(op) && runId === undefined) return relayFailure("invalid_request", "That request is missing its run.");
  const client = await deps.client();
  if (client === undefined) return NOT_PAIRED;
  try {
    if (op === "start") return { ok: true, payload: await client.startRun(await startBody(message, deps)) };
    if (op === "startFlow") return await startFlow(message, deps, client);
    if (op === "runsOfAttempts") return { ok: true, payload: { runs: await runsOfAttempts(client, attemptsAsked(message.attempts)) } };
    const id = runId as string;
    if (op === "events") {
      const after = typeof message.after === "number" && Number.isSafeInteger(message.after) && message.after >= 0 ? message.after : 0;
      return { ok: true, payload: await collectEvents(client, id, after) };
    }
    if (op === "answer") {
      const eventId = text(message.eventId);
      if (eventId === undefined || (message.outcome !== "done" && message.outcome !== "declined")) return relayFailure("invalid_request", "That answer needs the question it answers and done or declined.");
      const note = text(message.note);
      await client.answer(id, { type: "person_answer", eventId, outcome: message.outcome, ...(note === undefined ? {} : { note }) });
      return { ok: true, payload: {} };
    }
    if (op === "stop") {
      await client.stop(id);
      return { ok: true, payload: {} };
    }
    if (op === "control") {
      if (message.action !== "take_over" && message.action !== "hand_back") return relayFailure("invalid_request", "Control is take over or hand back.");
      await client.control(id, message.action);
      return { ok: true, payload: {} };
    }
    return { ok: true, payload: await client.getRun(id) };
  } catch (error) {
    return relayFailureOf(error);
  }
}

/** The automations list's Run: the Flow runs as itself, and Core resolves which FluxNode it is. Answers `{ runId, name }`. */
async function startFlow(message: RunMessage, deps: FluxNodeRunRelayDeps, client: FluxNodeRunClient): Promise<PanelRelayResponse> {
  const flowId = text(message.flowId);
  if (flowId === undefined) return relayFailure("invalid_request", "That request is missing its automation.");
  const projectId = text(message.projectId) ?? text(await deps.projectId());
  if (projectId === undefined) return relayFailure("no_project");
  const clientSessionId = text(deps.clientSessionId?.());
  return { ok: true, payload: await client.startFlowRun(flowId, projectId, clientSessionId === undefined ? {} : { context: { clientSessionId } }) };
}

/** The body of a start by name: the inputs, the run's home project and the client session it acts through. */
function runBody(name: string, inputs: Record<string, unknown>, projectId: string | undefined, deps: FluxNodeRunRelayDeps): Record<string, unknown> {
  const clientSessionId = text(deps.clientSessionId?.());
  const context = { ...(projectId === undefined ? {} : { home: { projectId } }), ...(clientSessionId === undefined ? {} : { clientSessionId }) };
  return { name, ...(Object.keys(inputs).length > 0 ? { inputs } : {}), ...(Object.keys(context).length > 0 ? { context } : {}) };
}

/** The attempts a `runsOfAttempts` names; anything that is not one is left out. */
function attemptsAsked(value: unknown): AttemptAsked[] {
  return (Array.isArray(value) ? value : []).flatMap((each) => {
    const { attemptId, startedAtMs } = record(each);
    return typeof attemptId === "string" && attemptId !== "" && typeof startedAtMs === "number" && Number.isFinite(startedAtMs) ? [{ attemptId, startedAtMs }] : [];
  });
}

/**
 * A run by a Flow's name, or carried on from its resume handle, with the secret inputs the person gave again where they
 * gave any; the project it belongs to travels as the run's home. The secret inputs go into this body and nowhere else.
 */
async function startBody(message: RunMessage, deps: FluxNodeRunRelayDeps): Promise<Record<string, unknown>> {
  const asked = record(message.request);
  const resumeHandle = text(asked.resumeHandle);
  if (resumeHandle !== undefined) {
    const add = asked.addBudgetUsd;
    if (asked.secretInputs !== undefined && !isRecord(asked.secretInputs)) throw new Error("The secret inputs given could not be read. Type them again.");
    return {
      resumeHandle,
      ...(typeof add === "number" && Number.isFinite(add) && add > 0 ? { addBudgetUsd: add } : {}),
      ...(isRecord(asked.secretInputs) ? { secretInputs: asked.secretInputs } : {})
    };
  }
  const name = text(asked.name);
  if (name === undefined) throw new Error("Say which FluxNode to run, or which run to carry on.");
  const projectId = text(message.projectId) ?? text(await deps.projectId());
  return runBody(name, record(asked.inputs), projectId, deps);
}
