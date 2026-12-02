// The worker half of the panel's own requests: saving settings, opening
// FluxIQ, the conversation and its thread list, Stop, Take over / Hand back and the FluxNode run calls (each through the SDK client), a Flow's or a task's own
// humanness, and FluxIQ's live activity.
//
// Shaped like `extraction/control.ts`: one `handled` / `response` answer per
// message, so `background/index.ts` gains two lines.
//
// **Only the panel may ask.** Every one of these is accepted from the side
// panel or the popup and from nothing else (`control-page.ts`). Eleven of them
// spend the pairing token, and a page under test that could send them would be
// able to talk to FluxIQ as the person who paired this browser, read their
// threads, rename or delete them, answer a question FluxIQ asked them, stop
// their run, or change how human-like a Flow or a task acts. Saving
// settings is no less sharp: whoever sets the FluxIQ address decides where the
// token is sent next. `tests/panel-control.test.ts` proves each refusal happens
// before anything is touched. The activity requests spend no token, but the
// overlay preference is the panel's control over what is drawn on the page
// under test, so the page does not get to set it.
//
// A message the person sends passes through the activity relay's `sending`,
// which puts the starting status on the page as it leaves and takes it down
// when Core answers without starting work (`activity/send-start.ts`). Opening
// a thread alone is not a message and does not, and neither does the thread
// list's New chat, which is an open (`kind: "open"`, `fresh: true`).

import type { AutomationStudioRecordingCapturePolicy } from "fluxiq/components/automation";
import { ACTIVITY_MESSAGES, type ActivityOverlayPreference, type ExtensionActivityState } from "../../shared/activity/index";
import { RUNTIME_MESSAGES } from "../../shared/constants";
import { fluxIQWebPageAddress } from "../../shared/fluxiq-web-routes";
import type { ExtensionStatus, FluxIQSettings, PanelFluxNodeRunRequest, PanelHandBackRunRequest, PanelStopRunRequest, PanelTakeOverRunRequest } from "../../shared/protocol";
import { isActivityOverlayPreference } from "../activity/index";
import { isControlPage } from "../control-page";
import { relayConversation } from "./conversation-relay";
import { HUMANNESS_MESSAGES, relayHumanness } from "./humanness-relay";
import { fluxIQPurposeAddress, fluxIQWebAddress } from "./open-fluxiq";
import type { PanelRelayContext } from "./relay-context";
import { relayFailure } from "./relay-failure";
import { handBackRun, relayFluxNodeRun, stopRun, takeOverRun, type FluxNodeRunClientSource } from "./fluxnode-run";
import { mergeSettings } from "./settings-save";
import { PROJECT_MESSAGES, relayProjects, type ProjectsRelayContext } from "../projects/index";

type ControlResult = { readonly handled: false } | { readonly handled: true; readonly response: unknown };

type ControlMessage = { readonly type?: string; readonly [key: string]: unknown };

/** What the panel's requests reach the rest of the worker and the browser through. */
export type PanelControlDeps = {
  readonly relay: PanelRelayContext;
  /** The SDK client of the server this browser is paired with, made with the paired-client credential; the token never leaves the worker. Undefined while not paired. */
  readonly fluxNode: FluxNodeRunClientSource;
  /** This browser's client gateway session id, put on every run it starts (`context.clientSessionId`). */
  readonly clientSessionId?: () => string | undefined;
  /** The project messages: Core's calls and the worker's project choice (`background/projects/`). */
  readonly projects: ProjectsRelayContext;
  readonly readSettings: () => Promise<FluxIQSettings>;
  readonly writeSettings: (settings: FluxIQSettings) => Promise<void>;
  /** Core's recording-capture policy a save is clamped by: the last one Core gave, or its default. */
  readonly capturePolicy: () => AutomationStudioRecordingCapturePolicy;
  /** Hands stored settings to the live connection without connecting. */
  readonly applySettings: (settings: FluxIQSettings) => void;
  readonly status: () => Promise<ExtensionStatus>;
  readonly openTab: (url: string) => Promise<void>;
  readonly activity: {
    readonly read: () => Promise<ExtensionActivityState>;
    readonly setOverlay: (overlay: ActivityOverlayPreference) => Promise<ExtensionActivityState>;
    /** Runs one send of the person's message under the starting status (`ActivityRelay.sending`). Absent: the send runs alone. */
    readonly sending?: <T>(send: () => Promise<T>) => Promise<T>;
  };
};

const PANEL_MESSAGES: ReadonlySet<string> = new Set([
  RUNTIME_MESSAGES.panelSaveSettings,
  RUNTIME_MESSAGES.panelOpenFluxIQ,
  RUNTIME_MESSAGES.panelConversationRead,
  RUNTIME_MESSAGES.panelConversationSend,
  RUNTIME_MESSAGES.panelConversationAnswer,
  RUNTIME_MESSAGES.panelFlowHumannessSet,
  RUNTIME_MESSAGES.panelTaskHumannessSet,
  ...PROJECT_MESSAGES,
  RUNTIME_MESSAGES.panelFluxNodeRun,
  RUNTIME_MESSAGES.panelStopRun,
  RUNTIME_MESSAGES.panelTakeOverRun,
  RUNTIME_MESSAGES.panelHandBackRun,
  ACTIVITY_MESSAGES.read,
  ACTIVITY_MESSAGES.setOverlay
]);

export async function handlePanelControl(message: ControlMessage, sender: chrome.runtime.MessageSender, deps: PanelControlDeps): Promise<ControlResult> {
  if (typeof message.type !== "string" || !PANEL_MESSAGES.has(message.type)) return { handled: false };
  if (!isControlPage(sender)) return { handled: true, response: relayFailure("forbidden") };
  return { handled: true, response: await respond(message, deps) };
}

async function respond(message: ControlMessage, deps: PanelControlDeps): Promise<unknown> {
  if (message.type === RUNTIME_MESSAGES.panelSaveSettings) {
    await deps.writeSettings(mergeSettings(await deps.readSettings(), message.settings, deps.capturePolicy()));
    deps.applySettings(await deps.readSettings());
    return { ok: true, status: await deps.status() };
  }
  if (message.type === RUNTIME_MESSAGES.panelOpenFluxIQ) {
    let automation: { projectId: string; flowId: string } | undefined;
    if (message.purpose !== undefined) {
      if ((message.purpose !== "model-key" && message.purpose !== "projects" && message.purpose !== "pairing") || message.runId !== undefined || message.flowId !== undefined) return relayFailure("invalid_request", "That request names an unknown purpose.");
      const page = fluxIQPurposeAddress((await deps.readSettings()).coreApiUrl, message.purpose);
      if (!page) return relayFailure("invalid_request", "The FluxIQ address in settings is not a web address.");
      await deps.openTab(page);
      return { ok: true, url: page };
    }
    if (message.conversationId !== undefined || (message.projectId !== undefined && message.flowId === undefined && message.runId === undefined)) {
      // A conversation opens only with its project, which finds it (`/chats/<conversationId>?project=<projectId>`).
      const conversationId = typeof message.conversationId === "string" ? message.conversationId.trim() : "";
      const projectId = typeof message.projectId === "string" ? message.projectId.trim() : "";
      if (!conversationId || !projectId || conversationId.length > 2048 || projectId.length > 2048 || message.flowId !== undefined || message.runId !== undefined) {
        return relayFailure("invalid_request", "That request needs both the conversation and its project.");
      }
      const chat = fluxIQWebPageAddress((await deps.readSettings()).coreApiUrl, { kind: "chat", projectId, conversationId });
      if (!chat) return relayFailure("invalid_request", "The FluxIQ address in settings is not a web address.");
      await deps.openTab(chat);
      return { ok: true, url: chat };
    }
    if (message.runId !== undefined) {
      if (typeof message.runId !== "string" || !message.runId.trim() || message.runId.length > 2048) return relayFailure("invalid_request", "A valid runId is required.");
      const projectId = await deps.relay.projectId();
      if (!projectId) return relayFailure("no_project");
      const result = await deps.relay.call("get-flow-run-detail", { projectId, runId: message.runId.trim(), compact: true });
      if (!result.ok) return result;
      const payload = result.payload as { runDetail?: { flowId?: string; summary?: { flowId?: string } } };
      const flowId = payload.runDetail?.flowId ?? payload.runDetail?.summary?.flowId;
      if (!flowId) return relayFailure("invalid_request", "This run's owning automation could not be identified.");
      automation = { projectId, flowId };
    } else if (message.flowId !== undefined) {
      if (typeof message.flowId !== "string" || !message.flowId.trim() || message.flowId.length > 2048) {
        return relayFailure("invalid_request", "That request is missing a valid flowId.");
      }
      const projectId = await deps.relay.projectId();
      if (typeof projectId !== "string" || !projectId.trim()) {
        return relayFailure("no_project");
      }
      automation = { projectId: projectId.trim(), flowId: message.flowId.trim() };
    }
    const url = fluxIQWebAddress((await deps.readSettings()).coreApiUrl, automation);
    if (!url) return relayFailure("invalid_request", "The FluxIQ address in settings is not a web address.");
    await deps.openTab(url);
    return { ok: true, url };
  }
  if (message.type === ACTIVITY_MESSAGES.read) return { ok: true, state: await deps.activity.read() };
  if (message.type === ACTIVITY_MESSAGES.setOverlay) {
    if (!isActivityOverlayPreference(message.overlay)) return relayFailure("invalid_request", "The overlay must be expanded, collapsed or hidden.");
    return { ok: true, state: await deps.activity.setOverlay(message.overlay) };
  }
  if (PROJECT_MESSAGES.includes(message.type ?? "")) return relayProjects(message, deps.projects);
  if (message.type === RUNTIME_MESSAGES.panelFluxNodeRun) return relayFluxNodeRun(message as Partial<PanelFluxNodeRunRequest>, { client: deps.fluxNode, projectId: deps.relay.projectId, ...(deps.clientSessionId === undefined ? {} : { clientSessionId: deps.clientSessionId }) });
  if (message.type === RUNTIME_MESSAGES.panelStopRun) return stopRun(message as Partial<PanelStopRunRequest>, await deps.fluxNode());
  if (message.type === RUNTIME_MESSAGES.panelTakeOverRun) return takeOverRun(message as Partial<PanelTakeOverRunRequest>, await deps.fluxNode());
  if (message.type === RUNTIME_MESSAGES.panelHandBackRun) return handBackRun(message as Partial<PanelHandBackRunRequest>, await deps.fluxNode());
  if (HUMANNESS_MESSAGES.includes(message.type ?? "")) return relayHumanness(message, deps.relay);
  if (message.type === RUNTIME_MESSAGES.panelConversationSend && message.kind !== "open" && deps.activity.sending) {
    return deps.activity.sending(() => relayConversation(message, deps.relay));
  }
  return relayConversation(message, deps.relay);
}
