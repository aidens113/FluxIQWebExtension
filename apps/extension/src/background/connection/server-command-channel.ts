// What FluxIQ sends the extension, and what the extension sends back: server
// messages, the commands they carry, the runtime action each command runs, and
// the result that returns down the same channel.
//
// Command and result are one job, not two. Dispatching a command opens a
// runtime status the result closes, and a succeeded action becomes a recorded
// event as well as a reply -- so the methods that start a command and the
// methods that report its outcome only make sense beside each other.

import { clientGatewayMayActUnrecorded, clientGatewayReadDeclaration, type ClientGatewayCommandReconciliation, type ClientGatewayHostLeaseLedger, type ClientGatewayReconcileQuestion } from "@fluxiq/client-gateway-websocket";
import type { ClientGatewayTraceResultMetadata } from "fluxiq/client-gateway";
import type { ClientGatewayActionProgress } from "@fluxiq/contracts/client-gateway";
import {
  createWebAutomationRecordingEvent,
  gatewayActionResultFromBrowserResult,
  webAutomationRecordNotKeptActionResult,
  webAutomationActionResultPayload,
  webAutomationActionVisualTargetFromElement,
  WEB_AUTOMATION_DOMAIN_ID
} from "@fluxiq-web-extension/domain/client";
import type {
  ActivityEntry,
  BrowserActionCommand,
  BrowserActionResult,
  ClientGatewayActionResult,
  ClientGatewayServerMessage,
  DomSnapshot,
  FluxIQSession,
  FluxIQSettings,
  JsonObject,
  RecordingEventPayload,
  RuntimeCommandStatus,
  ServerCommandPayload
} from "../../shared/protocol";
import { DEFAULT_CORE_API_URL } from "../../shared/constants";
import { observedTabFrames, sendToTab } from "../tabs";
import { activateTab, refuseOwnPageTab } from "../tab-gate";
import type { SnapshotCaptureOptions } from "../../shared/snapshot-capture-options";
import { currentAutomationTabId, ExtensionRuntimeCommandRouter } from "../../runtime";
import { TracedCommands, withTraceMetadata, type TraceCapture } from "../trace-capture/index";
import { projectAccessEnded, projectFocusRefusal, type ProjectAccessEnded, type ProjectFocusRefusal } from "../projects/index";
import type { ActivePage } from "./active-page";
import type { ActiveRecording } from "./active-recording/index";
import type { ContentAttachment } from "./content-attachment";
import { captureMergedTabSnapshot, prepareMergedTabSnapshot, type DomSnapshotPayload, type TabSnapshotTransport } from "./dom-snapshot";
import { captureMergedEnvironmentView } from "./environment-view/index";
import type { EventSequence } from "./event-sequence";
import type { GatewayMessageSender, GatewaySession } from "./gateway-session";
import { sessionHostLeaseLedger } from "./host-lease/index";
import { CommandProgressBook } from "./action-progress/index";
import { frameDocumentId, inFlightRecordArea, webCommandReconciliation } from "./in-flight/index";
import type { RecordingEvidenceReporter } from "./recording-evidence";
import { classifyRecordingStartRefusal } from "./recording-start/index";
import {
  runtimeActionLabel,
  runtimeConfirmationForActionResult,
  runtimeResultTarget,
  type RuntimeStatusTracker
} from "./runtime-status";
import { compactObject } from "./value-readers";
import { DatasetCaptureCommands } from "./dataset-capture";
import { DEV_TEST_SERVER_COMMAND_TYPE, dispatchDevTestCommand } from "../dev-test-bridge";

type SessionReadyMessage = Extract<ClientGatewayServerMessage, { type: "server.session_ready" }>;

/** The id the browser always gives a tab's main frame. */
const TOP_FRAME_ID = 0;

export type ServerCommandChannelDeps = {
  readonly send: GatewayMessageSender;
  readonly gateway: GatewaySession;
  readonly recording: ActiveRecording;
  readonly page: ActivePage;
  readonly runtimeStatus: RuntimeStatusTracker;
  readonly attachment: ContentAttachment;
  readonly evidence: RecordingEvidenceReporter;
  readonly sequence: EventSequence;
  readonly session: () => FluxIQSession;
  readonly settings: () => FluxIQSettings;
  readonly persistSession: (session: FluxIQSession) => Promise<void>;
  readonly captureActionBoundary: (phase: "before" | "after", value: BrowserActionCommand | BrowserActionResult) => Promise<void>;
  readonly setLastError: (message: string | undefined) => void;
  readonly onActivity: (kind: string, label: string, detail?: string, tone?: ActivityEntry["tone"]) => void;
  readonly emitStatus: () => void;
  /** Takes a `server.activity` payload: what FluxIQ is doing now, for the panel and the overlay. */
  readonly acceptActivity: (activity: unknown) => void;
  /** Takes a `server.conversation_changed` payload: a chat changed, so the panel reads it again. */
  readonly acceptConversationChanged?: (payload: unknown) => void;
  /** Takes a `server.model_access_changed` payload: the person's model key state changed, so the panel shows it. */
  readonly acceptModelAccessChanged?: (payload: unknown) => void;
  /** The session is ready (again): Core replays nothing, so the panel reads everything again. */
  readonly onSessionResync?: () => void;
  // Re-entry through the facade for the three public paths a command can take.
  readonly recordEvent: (payload: RecordingEventPayload, tabId?: number, frameId?: number) => Promise<void>;
  readonly stopRecording: (notifyServer: boolean) => Promise<void>;
  readonly disconnect: () => void;
  /**
   * The in-flight record and the answer to a repeated command id (plan B3).
   * Absent, the channel keeps its own in the browser's session storage.
   */
  readonly reconciliation?: ClientGatewayCommandReconciliation;
  /**
   * The highest host lease seen per resource, which a leased command is judged
   * against (automation-project-agents plan). Absent, the channel keeps its own
   * in the browser's session storage.
   */
  readonly hostLeases?: ClientGatewayHostLeaseLedger;
  /**
   * The page capture a traced command's result references (traces and offline
   * trials, P2; `background/trace-capture/`). Absent, a traced command answers
   * as an untraced one.
   */
  readonly traceCapture?: TraceCapture;
  /**
   * Tells Core, once a session is ready, the project the person chose
   * (`projects/project-focus.ts`): a new session starts at its pairing's project.
   * Absent, nothing is sent.
   */
  readonly announceProjectFocus?: () => Promise<void>;
  /** Hears Core refuse a project focus. It is about the project, not the connection, which stays up. */
  readonly onProjectFocusRefused?: (refusal: ProjectFocusRefusal) => void;
  /** Hears Core say the person lost the session's project (`projects/access-ended.ts`); the connection stays up. */
  readonly onProjectAccessEnded?: (notice: ProjectAccessEnded) => Promise<void> | void;
  /** Shared tab snapshot transport so background frame-capture tracking (`WeakMap`) shares keys with `ActivePage`. */
  readonly transport?: TabSnapshotTransport | undefined;
};

export class ServerCommandChannel {
  private readonly reconciliation: ClientGatewayCommandReconciliation;
  private readonly hostLeases: ClientGatewayHostLeaseLedger;
  private readonly transport: TabSnapshotTransport;
  /** The session this channel holds: the one the latest server message came on, until its socket closes. Commands are tagged with it. */
  private heldSession: string | undefined;
  /** The commands Core asked to trace, noted off the raw message before the command runs. */
  private readonly traced = new TracedCommands();
  /** The running commands whose waits are told to Core, until each one's result is sent (t1099, `action-progress/`). */
  private readonly progress = new CommandProgressBook({ send: (progress) => this.sendProgress(progress) });
  private readonly captures = new DatasetCaptureCommands({ sessionId: () => this.deps.session().sessionId, send: (request) => this.deps.gateway.sendLive("client.dataset_capture", request) });

  constructor(private readonly deps: ServerCommandChannelDeps) {
    this.reconciliation = deps.reconciliation ?? ownReconciliation(deps);
    this.hostLeases = deps.hostLeases ?? sessionHostLeaseLedger();
    this.transport = deps.transport ?? { sendToTab, allTabFrames: observedTabFrames };
    deps.gateway.on?.("close", () => {
      this.captures.disconnect();
      // A close of a socket this connect already replaced arrives while the new one is connected; it ends nothing.
      if (deps.gateway.state() !== "connected") {
        this.sessionClosed();
        this.traced.connectionClosed();
      }
    });
  }

  async handleMessage(message: ClientGatewayServerMessage): Promise<void> {
    if (message.type === "server.dataset_capture_ack") {
      this.captures.acknowledged(message.payload);
      return;
    }
    if (typeof __FLUXIQ_DEV_TEST_BRIDGE__ !== "undefined" && __FLUXIQ_DEV_TEST_BRIDGE__ && (message as { type?: string }).type === DEV_TEST_SERVER_COMMAND_TYPE) {
      await dispatchDevTestCommand(
        message as unknown as { id?: string; type?: string; payload?: { requestId?: unknown; command?: unknown; payload?: unknown } },
        (type, payload) => (this.deps.gateway.sendLive as (frameType: string, framePayload: unknown) => Promise<void>)(type, payload)
      );
      return;
    }
    this.deps.gateway.noteMessageReceived();
    // Synchronously, before the socket dispatches the command itself: the
    // action mapping drops `metadata`, where Core asks for a trace.
    this.traced.note(message);
    // The session a message came on is this browser's: a command sent on it would have been seen here.
    if (typeof message.sessionId === "string") await this.holdSession(message.sessionId);

    if (message.type === "server.ping") {
      this.deps.gateway.noteMessageReceived();
      this.deps.emitStatus();
      return;
    }

    if (message.type === "server.error") {
      // A refused project focus leaves the session ready on its earlier project:
      // neither the connection's error nor a failure.
      const focusRefusal = projectFocusRefusal(message.payload);
      if (focusRefusal) {
        this.deps.onProjectFocusRefused?.(focusRefusal);
        return;
      }
      this.deps.setLastError(message.payload.message);
      // A refused recording start is scoped to the recording, not to the
      // connection: the socket is healthy and marking it failed would tear
      // down a session that is working.
      const refusal = classifyRecordingStartRefusal(message.payload);
      if (refusal) {
        this.deps.recording.noteStartRefusal(refusal);
        return;
      }
      this.deps.gateway.markFailed();
      return;
    }

    // The person lost the session's project: its activity stopped and Core
    // moved the session. About the project, never the connection.
    if (message.type === "server.project_access_ended") {
      const notice = projectAccessEnded(message.payload);
      if (notice) await this.deps.onProjectAccessEnded?.(notice);
      return;
    }

    // Activity is a status display, not a command: it opens no runtime status
    // and is never answered.
    if (message.type === "server.activity") {
      this.deps.acceptActivity(message.payload);
      return;
    }

    // A chat changed, wherever it was changed: a signal for the panel, no command, never answered.
    if (message.type === "server.conversation_changed") {
      this.deps.acceptConversationChanged?.(message.payload);
      return;
    }

    if (message.type === "server.model_access_changed") {
      this.deps.acceptModelAccessChanged?.(message.payload);
      return;
    }

    // Core asking what became of a command whose answer never reached it (Core
    // C8): answered from what this browser kept, never by running anything.
    if (message.type === "server.reconcile_command") {
      const { commandId, ...question } = message.payload;
      await this.answerReconcile(commandId, question);
      return;
    }

    // Core saying these commands are settled for good: exactly these are forgotten, and nothing else is ever let go.
    if (message.type === "server.retire_commands") {
      const ids = Array.isArray(message.payload?.commandIds) ? message.payload.commandIds.filter((id): id is string => typeof id === "string") : [];
      await this.reconciliation.retire(ids).catch((error: unknown) => this.inFlightRecordFailed(error));
      return;
    }

    // Core declaring every earlier command it may still ask about, as a session became ready: the rest is forgotten.
    // A payload that cannot be read is ignored, so nothing Core may ask about is let go.
    if (message.type === "server.outstanding_commands") {
      const declaration = clientGatewayReadDeclaration(message.payload);
      // A declaration is for the session it names; one that came on another session's envelope changes nothing.
      if (declaration !== undefined && declaration.sessionId === message.sessionId) await this.reconciliation.declared(declaration).catch((error: unknown) => this.inFlightRecordFailed(error));
      return;
    }

    if (message.type === "server.set_active_tab") {
      await this.handleCommand({ ...message.payload, command: "set_active_tab" }, message.id, message.sessionId);
      return;
    }
    if (message.type === "server.disconnect") {
      this.captures.disconnect();
      this.deps.disconnect();
    }
  }

  async handleSessionReady(message: SessionReadyMessage): Promise<void> {
    await this.holdSession(message.payload.sessionId);
    await this.deps.persistSession(compactObject({
      ...this.deps.session(),
      sessionId: message.payload.sessionId,
      token: message.payload.token,
      ...(message.payload.projectId !== undefined ? { projectId: message.payload.projectId } : {}),
      serverUrl: this.deps.settings().gatewayUrl,
      connectedAt: Date.now()
    }));
    // A ready session answers every earlier error, the "Approve this client in
    // FluxIQ" a pairing left behind included.
    this.deps.setLastError(undefined);
    this.deps.gateway.markSessionReady();
    // Nothing is replayed after a reconnect: the chat reads everything again.
    this.deps.onSessionResync?.();
    this.deps.onActivity("connection", "Connected to FluxIQ", "Client session ready", "success");
    // Before anything else is sent, so Core's activity for the chosen project reaches this session from the start.
    await this.deps.announceProjectFocus?.();
    await this.deps.page.sendBrowserState();
    await this.deps.gateway.flushQueue();
    // A command an earlier worker lost while it was in flight is reported now,
    // as interrupted with its effect unknown, never left to read as a timeout (plan B3).
    await this.reconciliation.reportLeftovers().catch((error: unknown) => this.inFlightRecordFailed(error));
  }

  /**
   * `envelopeSession` is the session of the message the command arrived on,
   * taken then and kept with the command: the session held later may be a
   * newer one. Absent, the session held on entry stands in.
   */
  async handleCommand(payload: ServerCommandPayload, messageId: string, envelopeSession?: string): Promise<void> {
    const commandSession = envelopeSession ?? this.heldSession;
    const commandId = payload.command === "execute_action" ? payload.action.commandId : payload.command === "evaluate_facts" ? payload.check.commandId : undefined;
    // What was noted to trace this command is kept until it is over, whatever became of it.
    const began = commandId !== undefined && this.traced.begin(commandId);
    try {
      await this.carryOut(payload, messageId, commandSession);
    } finally {
      if (began) this.traced.end(commandId);
    }
  }

  /** `handleCommand`'s work, for the session its command came on. */
  private async carryOut(payload: ServerCommandPayload, messageId: string, commandSession: string | undefined): Promise<void> {
    if (payload.command === "ping") {
      this.deps.gateway.noteMessageReceived();
      this.deps.emitStatus();
      return;
    }
    if (payload.command === "disconnect") {
      this.captures.disconnect();
      this.deps.disconnect();
      return;
    }
    if (payload.command === "start_recording") {
      await this.deps.recording.beginAccepted(payload.recordingId, payload.projectId);
      return;
    }
    if (payload.command === "stop_recording") {
      await this.deps.stopRecording(false);
      return;
    }
    if (payload.command === "set_active_tab") {
      const tabId = Number(payload.tabId);
      // FluxIQ's own page is refused before the page names it, so it never
      // becomes the tab later commands run on (`../tab-gate/`).
      await refuseOwnPageTab(tabId);
      this.deps.page.setTabId(tabId);
      await activateTab(tabId);
      this.deps.emitStatus();
      return;
    }
    if (payload.command === "capture_snapshot") {
      this.startStatus({
        commandId: messageId,
        actionType: "web.dom.capture_snapshot",
        label: "Capture snapshot",
        target: this.deps.page.url()
      });
      await this.runtimeRouter().captureSnapshot();
      this.finishStatus({
        commandId: messageId,
        actionType: "web.dom.capture_snapshot",
        status: "succeeded",
        // Capturing evidence has no post-condition of its own to check.
        validation: { status: "none", reason: "evidence-only" },
        message: "Snapshot command dispatched.",
        startedAt: this.deps.runtimeStatus.current().startedAt ?? Date.now(),
        finishedAt: Date.now()
      });
      return;
    }
    if (payload.command === "evaluate_facts") {
      // A fact check is a read of the page as it stands, not a step: no
      // runtime status opens, no evidence boundary is captured, nothing is
      // recorded, and its answer goes straight back as the gateway result.
      // A check under a lease that moved is refused like any leased command.
      const refusal = await this.leaseRefusal(payload.check.commandId, payload.lease);
      if (refusal !== undefined) {
        // A refused check read nothing, so nothing is traced for it.
        await this.deps.send("client.action_result", refusal);
        return;
      }
      await this.runtimeRouter().evaluateFacts(payload.check);
      return;
    }
    if (payload.command === "execute_action") {
      const commandId = payload.action.commandId;
      // A command id this worker already has an answer for -- still running,
      // just answered, queued, or lost by an earlier worker -- is answered with
      // it and never acted on twice (`in-flight/web-reconciliation.ts`).
      if (await this.reconciliation.answerRepeat(commandId) !== undefined) return;
      // A command under a lease that moved is answered with the refusal alone
      // -- no runtime status, no recorded event -- and settled, so a repeat of
      // its id gets the refusal and Core asking about it never hears `not_seen`.
      const refusal = await this.leaseRefusal(commandId, payload.lease);
      if (refusal !== undefined) {
        try {
          await this.deps.send("client.action_result", refusal);
          await this.reconciliation.settled(refusal).catch((error: unknown) => this.inFlightRecordFailed(error));
        } finally {
          this.reconciliation.release(commandId);
        }
        return;
      }
      // The record names the command, whether its act can last (as the
      // command said it; its options are never kept) and the tab it is meant for.
      const tabId = this.deps.page.tabId();
      try {
        await this.reconciliation.begin(
          { commandId, actionType: payload.action.actionType, lasting: payload.lasting, sessionId: commandSession },
          tabId === undefined ? undefined : { tabId }
        );
      } catch (error) {
        this.inFlightRecordFailed(error);
        // A lasting act whose record could not be kept is not carried out: a lost answer could later read as never received and the act be made twice.
        if (!clientGatewayMayActUnrecorded(error)) {
          await this.refuseUnrecorded(commandId);
          return;
        }
      }
      // What the command waits on is told to Core while it runs, and never after its result (t1099).
      const progress = this.progress.begin(commandId);
      try {
        if (payload.datasetCapture !== undefined) this.captures.begin(commandId, payload.datasetCapture);
        this.applyStart(this.deps.runtimeStatus.startAction(payload.action));
        await this.deps.captureActionBoundary("before", payload.action);
        // The evidence observer brings the target page forward. Re-read Chrome's
        // authoritative active tab after that asynchronous boundary so a delayed
        // tabs.onActivated callback cannot leave runtime dispatch on a stale tab.
        await this.deps.page.refresh();
        // A leased command that names no tab runs on the automation tab, the
        // resource its lease grants, never on whichever tab is in front.
        const datasetCapture = this.captures.context(commandId);
        await this.runtimeRouter().executeAction(payload.action, { leased: payload.lease !== undefined, progress, ...(datasetCapture ? { datasetCapture } : {}) });
      } finally {
        this.captures.end(commandId);
        this.progress.end(commandId);
        this.reconciliation.release(commandId);
      }
    }
  }

  /**
   * One `client.action_progress`, on the live socket only: a wait told after the
   * socket is back is long over, so nothing is queued for it, and a send that
   * fails is the wait untold, never the command's failure.
   */
  private sendProgress(progress: ClientGatewayActionProgress): void {
    try {
      if (this.deps.gateway.state() !== "connected") return;
      void this.deps.send("client.action_progress", progress).catch(/* best-effort: an untold wait costs the command nothing */ () => undefined);
    } catch {
      /* best-effort: an untold wait costs the command nothing */
    }
  }

  /** Answers a command that was not carried out because its record could not be kept: a retryable failure that did nothing. */
  private async refuseUnrecorded(commandId: string): Promise<void> {
    const refusal = webAutomationRecordNotKeptActionResult(commandId, Date.now());
    try {
      await this.deps.send("client.action_result", refusal);
      await this.reconciliation.settled(refusal).catch((error: unknown) => this.inFlightRecordFailed(error));
    } finally {
      this.reconciliation.release(commandId);
    }
  }

  /** The refusal a command's host lease earns (`host-lease/`), or `undefined` when it may run. */
  private async leaseRefusal(commandId: string, lease: unknown): Promise<ClientGatewayActionResult | undefined> {
    const { refusal, fault } = await this.hostLeases.verdict(commandId, lease);
    if (fault !== undefined) this.deps.onActivity("runtime", "Could not keep the browser's host lease", fault instanceof Error ? fault.message : String(fault), "warning");
    return refusal;
  }

  private async answerReconcile(commandId: string, question: ClientGatewayReconcileQuestion): Promise<void> {
    const answer = await this.reconciliation.reconcile(commandId, question).catch((error: unknown) => {
      this.inFlightRecordFailed(error);
      // A browser that cannot read what it kept cannot say; `unknown` never lets Core act again.
      return { commandId, state: "unknown" as const };
    });
    await this.deps.send("client.reconcile_result", answer);
  }

  /** Names the tab, and the document its frame holds when the browser says, that a command is being sent to, just before it is. */
  private async noteDispatch(commandId: string, tabId: number, frameId: number): Promise<void> {
    const documentId = await frameDocumentId(tabId, frameId);
    this.captures.dispatched(commandId, { tabId, frameId, ...(documentId !== undefined ? { documentId } : {}) });
    await this.reconciliation.placed(commandId, documentId === undefined ? { tabId } : { tabId, documentId }).catch((error: unknown) => this.inFlightRecordFailed(error));
  }

  /**
   * The session now held, recorded in the reconciliation's storage before any
   * command on it is begun. The session this replaces has ended. The record is
   * started at once, so messages after this one find it already under way; a
   * failed write is reported and tried again by the next message, and until it
   * lands nothing on the session is vouched for.
   */
  private async holdSession(sessionId: string): Promise<void> {
    if (this.heldSession !== undefined && this.heldSession !== sessionId) this.reconciliation.sessionEnded(this.heldSession);
    this.heldSession = sessionId;
    await this.reconciliation.sessionReady(sessionId).catch((error: unknown) => this.inFlightRecordFailed(error));
  }

  /** The socket the held session ran on closed: the session is over, and its record stays until a declaration lets it go. */
  private sessionClosed(): void {
    if (this.heldSession === undefined) return;
    this.reconciliation.sessionEnded(this.heldSession);
    this.heldSession = undefined;
  }

  /**
   * The in-flight record could not be written or read. The command still runs
   * -- refusing it over its own bookkeeping would fail a step that can work --
   * but a person reading the activity log can see the reconciliation is off.
   */
  private inFlightRecordFailed(error: unknown): void {
    this.deps.onActivity("runtime", "Could not keep the record of an action in flight", error instanceof Error ? error.message : String(error), "warning");
  }

  private runtimeRouter(): ExtensionRuntimeCommandRouter {
    return new ExtensionRuntimeCommandRouter({
      activeTabId: () => this.deps.page.tabId(),
      unsupportedPageReason: () => this.deps.page.unsupported()?.reason,
      // The panel is served from Core's own origin, and a run is usually started
      // from it: a navigation must never take that page over.
      ownOrigins: () => [this.deps.settings().coreApiUrl || DEFAULT_CORE_API_URL],
      attachTabForRecording: (tabId) => this.deps.attachment.attachTabForRecording(tabId),
      captureActiveSnapshot: (label) => this.deps.evidence.captureActiveSnapshot(label),
      sendActionResult: (result, tabId, frameId) => this.sendActionResult(result, tabId, frameId),
      sendGatewayResult: (result) => this.sendGatewayResult(result),
      noteDispatch: async (commandId, tabId, frameId) => {
        await this.noteDispatch(commandId, tabId, frameId);
      },
      captureEnvironmentView: (tabId) => captureMergedEnvironmentView(this.transport, tabId, {
        onLateView: (view) => void this.deps.page.noteObservedEnvironmentView?.(tabId, view)
      }),
      onUnsettledView: (tabId) => this.deps.page.noteUnsettledView(tabId),
      // The look takes in every frame (t200), merged exactly as a recorded
      // event's snapshot is, around the top frame's own capture.
      // A search's look asks every child frame for its hidden elements too.
      mergeFrameSnapshots: Object.assign(async (tabId: number, topSnapshot: DomSnapshot, waitMs: number | undefined, capture: SnapshotCaptureOptions) =>
        await captureMergedTabSnapshot(
          this.transport,
          tabId,
          topSnapshot as DomSnapshotPayload,
          TOP_FRAME_ID,
          { ...(waitMs === undefined ? {} : { waitMs }), ...(capture.includeHidden === true ? { includeHidden: true } : {}) }
        ) as DomSnapshot | undefined, {
          prepare: async (tabId: number, waitMs: number | undefined) => {
            // The original top capture is sent only after this read settles.
            const compose = await prepareMergedTabSnapshot(this.transport, tabId, waitMs);
            return async (_tabId: number, topSnapshot: DomSnapshot, remainingWaitMs: number | undefined, capture: SnapshotCaptureOptions) =>
              await compose(topSnapshot as DomSnapshotPayload, TOP_FRAME_ID, {
                ...(remainingWaitMs === undefined ? {} : { waitMs: remainingWaitMs }),
                ...(capture.includeHidden === true ? { includeHidden: true } : {})
              }) as DomSnapshot | undefined;
          }
        })
    });
  }

  private async sendActionResult(result: BrowserActionResult, tabId?: number, frameId?: number): Promise<void> {
    // The result ends every wait it had, so nothing more is told for it (t1099).
    this.progress.end(result.commandId);
    this.finishStatus({
      ...result,
      ...(tabId !== undefined ? { tabId } : {}),
      ...(frameId !== undefined ? { frameId } : {})
    });
    await this.deps.captureActionBoundary("after", result);
    // The page as this command left it, uploaded and referenced from the
    // gateway result only: never on `result`, which the recorded event below
    // carries raw into recording evidence.
    const trace = await this.traceFor(result.commandId, () => tabId ?? this.deps.page.tabId());
    const visualTarget = result.visualTarget ?? (result.element
      ? webAutomationActionVisualTargetFromElement(result.element as never)
      : undefined);
    const mapped = gatewayActionResultFromBrowserResult(result, { tabId, frameId });
    const gatewayResult = trace === undefined ? mapped : withTraceMetadata(mapped, trace);
    await this.deps.send("client.action_result", gatewayResult);
    if (tabId !== undefined && result.view !== undefined) {
      await this.deps.page.noteObservedEnvironmentView?.(tabId, result.view);
    }
    // Sent or queued: the record is cleared, and a repeat of this id is answered with this result.
    await this.reconciliation.settled(gatewayResult as ClientGatewayActionResult).catch((error: unknown) => this.inFlightRecordFailed(error));
    await this.sendRuntimeConfirmation(result, tabId, frameId);
    await this.deps.recordEvent(compactObject({
      kind: "action.result",
      sequence: this.deps.sequence.next(),
      url: result.url ?? this.deps.page.url() ?? "",
      title: result.title ?? "",
      eventTimestampMs: result.finishedAt,
      element: result.element,
      visualTarget,
      snapshot: result.snapshot,
      actionResult: result
    }), tabId, frameId);
  }

  /**
   * A fact check's answer (plan B1), with the page it read referenced when
   * Core traced it: the automation tab, or the active one before any action
   * has driven a tab, as `runtime/command-router.ts` reads.
   */
  private async sendGatewayResult(result: ClientGatewayActionResult): Promise<void> {
    const trace = await this.traceFor(result.commandId, () => currentAutomationTabId() ?? this.deps.page.tabId());
    await this.deps.send("client.action_result", trace === undefined ? result : withTraceMetadata(result, trace));
  }

  /** The trace references for a command Core asked to trace, or `undefined` -- and no work at all -- for any other. */
  private async traceFor(commandId: string, tabId: () => number | undefined): Promise<ClientGatewayTraceResultMetadata | undefined> {
    const request = this.traced.take(commandId);
    if (request === undefined || this.deps.traceCapture === undefined) return undefined;
    try {
      return await this.deps.traceCapture.capture(tabId(), request.scope);
    } catch (error) {
      // The capture answers its own failures as counts; one that throws all
      // the same still never costs the command its result.
      this.deps.onActivity("runtime", "Could not capture the page for the trace", error instanceof Error ? error.name : typeof error, "warning");
      return { artifacts: [], unavailable: 1 };
    }
  }

  // A succeeded runtime action is also something the recording must contain:
  // it is replayed as the recorded event a user would have produced. An action
  // that did not succeed gets no confirmation, which
  // `runtimeConfirmationForActionResult` decides. A tab confirmation's input
  // depends on the command's operation, which the result does not carry, so the
  // tracker hands back the request the action started with.
  private async sendRuntimeConfirmation(result: BrowserActionResult, tabId?: number, frameId?: number): Promise<void> {
    const confirmation = runtimeConfirmationForActionResult(result, this.deps.runtimeStatus.tabRequestFor(result.commandId));
    if (!confirmation) return;
    const event = createWebAutomationRecordingEvent({
      kind: confirmation.kind,
      sequence: this.deps.sequence.next(),
      url: result.url ?? this.deps.page.url() ?? "",
      title: result.title ?? "",
      eventTimestampMs: result.finishedAt,
      element: result.element as unknown as JsonObject | undefined,
      visualTarget: result.visualTarget as unknown as JsonObject | undefined,
      snapshot: result.snapshot as unknown as JsonObject,
      inputValue: confirmation.inputValue,
      key: confirmation.key,
      scroll: confirmation.scroll,
      tab: confirmation.tab,
      actionResult: webAutomationActionResultPayload(result as never),
      metadata: {
        domainId: WEB_AUTOMATION_DOMAIN_ID,
        inputId: confirmation.inputId,
        runtimeConfirmation: true
      }
    }, {
      ...(tabId !== undefined ? { tabId } : {}),
      ...(frameId !== undefined ? { frameId } : {})
    });
    await this.deps.send("client.recording_event", event);
  }

  private startStatus(status: Omit<RuntimeCommandStatus, "state">): void {
    this.applyStart(this.deps.runtimeStatus.start(status));
  }

  private applyStart(next: RuntimeCommandStatus): void {
    this.deps.setLastError(undefined);
    this.deps.onActivity("runtime", `Runtime started: ${next.label ?? next.actionType ?? "Command"}`, next.target, "warning");
    this.deps.emitStatus();
  }

  private finishStatus(result: BrowserActionResult & { tabId?: number; frameId?: number }): void {
    const failed = result.status !== "succeeded";
    const label = runtimeActionLabel(result.actionType);
    this.deps.runtimeStatus.finish(result);
    this.deps.page.noteActionResult(result.tabId, result.url);
    if (failed) this.deps.setLastError(result.message ?? `${label} failed.`);
    this.deps.onActivity(
      "runtime",
      failed ? `Runtime failed: ${label}` : `Runtime succeeded: ${label}`,
      result.message ?? runtimeResultTarget(result),
      failed ? "danger" : "success"
    );
    this.deps.emitStatus();
  }
}

/** The channel's own reconciliation, over the browser's session storage: records, received ids, and the offline queue. */
function ownReconciliation(deps: ServerCommandChannelDeps): ClientGatewayCommandReconciliation {
  return webCommandReconciliation({
    area: inFlightRecordArea(),
    queuedResult: async (commandId) => await deps.gateway.queuedActionResult(commandId),
    send: async (result) => await deps.send("client.action_result", result),
    // Through the outbox, after every result queued before it, so it never overtakes one still being flushed.
    // A failed send surfaces in the retirement or declaration that asked for it, which reports it.
    acknowledge: async (ack) => await deps.gateway.sendAfterQueued("client.commands_forgotten", ack)
  });
}
