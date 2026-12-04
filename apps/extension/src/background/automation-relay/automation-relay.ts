// Automation panel's relays (`AUTOMATION_PANEL_MESSAGES`): saved automations and their
// runs, a run's facts, a dataset's export, a task's attempts, whether an AI model key is set, and the
// recording's retired authoring. Reads only: every run, Run again and Carry on is a FluxNode run the chat starts and
// follows through the SDK client (`background/panel/fluxnode-run/`), so nothing here starts or controls one.
//
// Shaped like `panel/panel-control.ts`: only the side panel or the popup may
// ask (`control-page.ts`), and each relay sends Core exactly the fields named
// below -- never the panel's message spread into a request -- so a panel cannot
// widen what the pairing token asks for. Core narrows the same requests again
// on its side (`apps/web/src/lib/program-route.ts` in FluxIQ Core), and the two
// checks are meant to both hold.
//
// A reply carries Core's payload as Core returned it, with two exceptions: the
// automations list carries each Flow's newest run and no other, and the
// AI-key snapshot is cut to kind, provider, enabled and safe availability here as
// well as in Core, so an older Core that answered whole summaries still puts
// no key name or metadata in the panel.

import { pairedClientModelAccessState, readModelAccessState } from "@fluxiq/contracts/platform";
import { readModelKeyAvailability } from "fluxiq/ui";
import { AUTOMATION_PANEL_MESSAGES, type PanelRelayResponse, type AutomationPanelRequest } from "../../shared/protocol";
import type { PanelModelKeySummary } from "../../shared/model-key-messages";
import { relayPartsRequest } from "./parts-relay";

export type AutomationRelayDeps = {
  readonly isControlPage: (sender: chrome.runtime.MessageSender) => boolean;
  /** A Core program call carrying the pairing token (`callCoreProgram`). */
  readonly call: (endpoint: string, payload: Record<string, unknown>, programId?: string) => Promise<PanelRelayResponse>;
  /** The project this browser's session belongs to. */
  readonly projectId: () => string | null | undefined;
  readonly lastStoppedRecordingId: () => string | undefined;
  readonly removeRecordedStep: (activityId: string) => Promise<PanelRelayResponse>;
};

type ControlResult = { readonly handled: false } | { readonly handled: true; readonly response: PanelRelayResponse };

/** What a list's Run says: a run is a FluxNode run, which the chat follows to its answer, not a call that answers with a finished summary. */
const RUNS_FROM_THE_CHAT = "Ask for it in the chat and FluxIQ runs it there, where you can follow it.";

const MESSAGES: ReadonlySet<string> = new Set(Object.values(AUTOMATION_PANEL_MESSAGES));

export async function handleAutomationRelay(
  message: { type?: unknown } & AutomationPanelRequest,
  sender: chrome.runtime.MessageSender,
  deps: AutomationRelayDeps
): Promise<ControlResult> {
  if (typeof message.type !== "string" || !MESSAGES.has(message.type)) return { handled: false };
  if (!deps.isControlPage(sender)) return { handled: true, response: failure("forbidden", "Only the FluxIQ panel can do that.") };
  return { handled: true, response: await respond(message.type, message, deps) };
}

async function respond(type: string, message: AutomationPanelRequest, deps: AutomationRelayDeps): Promise<PanelRelayResponse> {
  if (type === AUTOMATION_PANEL_MESSAGES.removeRecordingStep) {
    const entryId = text(message.entryId);
    return entryId ? deps.removeRecordedStep(entryId) : missing("entryId");
  }
  if (type === AUTOMATION_PANEL_MESSAGES.modelReadiness) return modelReadiness(deps);
  if (type === AUTOMATION_PANEL_MESSAGES.startingHumanness) return startingHumanness(deps);

  const projectId = text(message.projectId) ?? text(deps.projectId());
  if (!projectId) return failure("no_project", "Make a project in the FluxIQ panel, or send a message and FluxIQ makes one.");

  switch (type) {
    case AUTOMATION_PANEL_MESSAGES.listAutomations:
      return listAutomations(projectId, deps);
    case AUTOMATION_PANEL_MESSAGES.runAutomation:
      return failure("failed", RUNS_FROM_THE_CHAT);
    case AUTOMATION_PANEL_MESSAGES.runDetail: {
      const runId = text(message.runId);
      return runId ? runDetail(projectId, runId, deps) : missing("runId");
    }
    case AUTOMATION_PANEL_MESSAGES.exportDataset: {
      const runId = text(message.runId);
      const datasetId = text(message.datasetId);
      const format = text(message.format);
      if (!runId) return missing("runId");
      if (!datasetId) return missing("datasetId");
      if (!format) return missing("format");
      return deps.call("export-run-dataset", { projectId, runId, datasetId, format });
    }
    case AUTOMATION_PANEL_MESSAGES.listParts:
    case AUTOMATION_PANEL_MESSAGES.getPart:
    case AUTOMATION_PANEL_MESSAGES.savePart:
    case AUTOMATION_PANEL_MESSAGES.runPart:
      return relayPartsRequest(type, projectId, message, deps.call);
    case AUTOMATION_PANEL_MESSAGES.taskOutcomes: {
      const conversationId = text(message.conversationId);
      const attemptId = text(message.attemptId);
      if (conversationId && !attemptId) return deps.call("list-conversation-task-attempts", { projectId, conversationId });
      if (attemptId && !conversationId) return deps.call("get-task-attempt", { projectId, attemptId });
      return failure("invalid_request", "That request must name one conversation or one attempt.");
    }
    case AUTOMATION_PANEL_MESSAGES.listTasks: {
      const limit = count(message.limit);
      const cursor = text(message.cursor ?? undefined);
      return deps.call("list-project-tasks", { projectId, ...(limit !== undefined ? { limit } : {}), ...(cursor ? { cursor } : {}) });
    }
    case AUTOMATION_PANEL_MESSAGES.listFlowSubflows: {
      // Only the primary subflow is asked for, and only the Flow named: a panel cannot widen what the pairing token reads.
      const flowId = text(message.flowId);
      return flowId ? deps.call("list-flow-subflows", { projectId, flowId, role: "primary", status: "active", limit: 3, offset: 0 }) : missing("flowId");
    }
    case AUTOMATION_PANEL_MESSAGES.renameTask: {
      const taskId = text(message.taskId);
      const title = text(message.title);
      if (!taskId) return missing("taskId");
      if (!title) return missing("title");
      return deps.call("rename-task", { projectId, taskId, title });
    }
    case AUTOMATION_PANEL_MESSAGES.removeTask: {
      const taskId = text(message.taskId);
      return taskId ? deps.call("remove-task", { projectId, taskId }) : missing("taskId");
    }
    case AUTOMATION_PANEL_MESSAGES.generateFromRecording:
    case AUTOMATION_PANEL_MESSAGES.testGeneratedAutomation:
    case AUTOMATION_PANEL_MESSAGES.saveGeneratedAutomation:
      return failure("invalid_request", "Author task instructions in FluxIQ and optionally attach a described recording. Recording-only automation authoring has been retired.");
    default:
      return failure("invalid_request", "That request is not one FluxIQ knows.");
  }
}

/** How many Flows' newest runs one answer of Core's run list carries, its largest page; the next page is asked for until Core's total is read. */
const NEWEST_RUNS_PAGE = 100;

/**
 * The project's Flows, and each Flow's newest run. Core answers every Flow's newest run in one read (`list-flow-runs`
 * with `onePerFlow`, newest first): one call while the project has no more Flows than a page holds, and one more for
 * each further page, whatever the number of runs. A Flow that never ran is simply not in the answer, and no Flow costs
 * a call of its own or a read through the project's run history (t1131 finding 23, B-12).
 */
async function listAutomations(projectId: string, deps: AutomationRelayDeps): Promise<PanelRelayResponse> {
  const flows = await deps.call("list-flow-summaries", { projectId });
  if (!flows.ok) return flows;
  const listed = field(flows.payload, "flows") ?? [];
  const runs: unknown[] = [];
  while (Array.isArray(listed) && listed.length > 0) {
    const newest = await deps.call("list-flow-runs", { projectId, onePerFlow: true, sort: "updated", direction: "desc", limit: NEWEST_RUNS_PAGE, offset: runs.length });
    if (!newest.ok) return newest;
    const found = field(newest.payload, "runs");
    if (!Array.isArray(found) || found.length === 0) break;
    runs.push(...found);
    const total = count(field(field(newest.payload, "page"), "total"));
    if (total === undefined || runs.length >= total) break;
  }
  return { ok: true, payload: { flows: listed, runs } };
}

async function runDetail(projectId: string, runId: string, deps: AutomationRelayDeps): Promise<PanelRelayResponse> {
  const detail = await deps.call("get-flow-run-detail", { projectId, runId, compact: true });
  if (!detail.ok) return detail;
  const runDetailValue = field(detail.payload, "runDetail") ?? null;
  const flowId = text(field(runDetailValue, "flowId")) ?? text(field(field(runDetailValue, "summary"), "flowId"));
  if (!flowId) return { ok: true, payload: { runDetail: runDetailValue, adaptations: [] } };
  const adaptations = await deps.call("list-flow-adaptations", { projectId, flowId });
  if (!adaptations.ok) return adaptations;
  return { ok: true, payload: { runDetail: runDetailValue, adaptations: field(adaptations.payload, "adaptations") ?? field(adaptations.payload, "items") ?? [] } };
}

/** The person's own starting humanness as Core holds it (empty body only; Core refuses any field). Answered as exactly `{ startingHumanness: number | null }`. */
async function startingHumanness(deps: AutomationRelayDeps): Promise<PanelRelayResponse> {
  const read = await deps.call("get-my-preferences", {}, "identity-access");
  if (!read.ok) return read;
  const value = field(read.payload, "startingHumanness");
  return { ok: true, payload: { startingHumanness: typeof value === "number" && Number.isFinite(value) ? value : null } };
}

async function modelReadiness(deps: AutomationRelayDeps): Promise<PanelRelayResponse> {
  const snapshot = await deps.call("snapshot", {}, "secret-keys");
  if (!snapshot.ok) return snapshot;
  const listed = field(snapshot.payload, "keys");
  // No list says nothing about the keys: passed on as an empty one, it read as
  // "no key" and the chat said FluxIQ needed one (round 5). The panel reads a
  // reply with no list as unknown and says nothing.
  if (!Array.isArray(listed)) return { ok: true, payload: {} };
  const keys: PanelModelKeySummary[] = listed.map((key) => {
    const kind = text(field(key, "kind"));
    const rawProvider = field(key, "provider");
    const provider = rawProvider === undefined ? undefined : text(rawProvider) ?? "";
    const availability = field(key, "availability");
    const heldByYou = field(key, "heldByYou");
    return {
      ...(kind ? { kind } : {}),
      ...(provider !== undefined ? { provider } : {}),
      enabled: field(key, "enabled") === true,
      ...(typeof heldByYou === "boolean" ? { heldByYou } : {}),
      ...(availability !== undefined ? { availability: readModelKeyAvailability(availability) } : field(key, "unlocked") === false ? { unlocked: false as const } : {})
    };
  });
  // Core's model-access state (t924) says whether the key in use works and,
  // when not, why, in the words the chat replies with. Read through the
  // contract, so a malformed one is dropped, and with no key id, as Core sends
  // it to paired clients.
  const modelAccess = readModelAccessState(field(snapshot.payload, "modelAccess"));
  return { ok: true, payload: { keys, ...(modelAccess ? { modelAccess: pairedClientModelAccessState(modelAccess) } : {}) } };
}

function field(value: unknown, key: string): unknown {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>)[key] : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function count(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
}

function missing(name: string): PanelRelayResponse {
  return failure("invalid_request", `That request is missing its ${name}.`);
}

function failure(code: Extract<PanelRelayResponse, { ok: false }>["code"], error: string): PanelRelayResponse {
  return { ok: false, code, error };
}
