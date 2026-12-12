// The extension's connection to FluxIQ. It holds the session and settings, and
// it owns the order its collaborators run in; the work itself lives in
// ./connection, one responsibility per object:
//
//   ActivePage           where the browser is: the active tab and whether its
//                        page can be recorded or driven.
//   ActiveRecording      the recording in progress, and every transition into
//                        and out of one, the start handshake with FluxIQ included.
//   RecordedEventIntake  the one funnel every recorded event passes through,
//                        navigation included.
//   ServerCommandChannel what FluxIQ sends, the runtime command it runs, and the
//                        result that goes back.
//   TabRecorder          which tab switches and closes a recording keeps as actions.
//   ActivityRelay        what FluxIQ is doing now (`server.activity`), fanned out
//                        to the panel pages and the automation tab's overlay.
//
// Beneath those sit the WebSocket session and its reconnection lifecycle, the
// activity log, the runtime command status, navigation and pointer-click
// filtering, project context, evidence capture, and Core's HTTP API.
//
// Every public method here is the dispatch point for code inside the object: a
// collaborator that needs one calls it back through a port, never at the
// collaborator that implements it, so a stub or override on the public method is
// still honoured. The delegations return the collaborator's promise rather than
// awaiting it, so moving a method here added no asynchronous step to its caller.

import type {
  ActivityEntry,
  CoreRecordingsPage,
  PanelRelayResponse,
  ExtensionStatus,
  FluxIQSession,
  FluxIQSettings,
  RecordingEventPayload,
  RecordingLogPage
} from "../shared/protocol";
import type { ActivityDisplay, ActivityOverlayPreference, ExtensionActivityState } from "../shared/activity/index";
import { activeTab, observedTabFrames, allTabs, ensureContentScript, sendToTab } from "./tabs";
import { configureOwnPages, tabReads } from "./tab-gate";
import { ownPageAddresses } from "../shared/own-pages";
import { captureActionBoundary } from "./action-evidence";
import { DEFAULT_CORE_API_URL } from "../shared/constants";
import { ActivityRelay, OverlayTarget, overlayPreferenceStorage } from "./activity/index";
import { modelAccessChangedFor } from "./model-access/index";
import { chromeProjectChoiceStorage, conversationChangedFor, panelChangesFor, ProjectFocus, resyncChange } from "./projects/index";
import { RecordedStepIndex } from "./recorded-steps";
import type { AutomationStudioRecordingCapturePolicy } from "fluxiq/components/automation";
import { allowedCapture, CapturePolicySource, effectiveSettings } from "./capture-policy/index";
import { reportSavedStateRepair, writeSession } from "./storage";
// Written as ".../index" because this file and its collaborators' directory are
// siblings of the same name: "./connection" would resolve back to this file.
import {
  ActivePage,
  ActiveRecording,
  ActivityLog,
  callCoreProgram,
  captureMergedEnvironmentView,
  compactObject,
  ContentAttachment,
  EventSequence,
  extensionOutbox,
  fetchCoreRecordings,
  GatewaySession,
  hasPendingEnvironmentViewCapture,
  NavigationRecorder,
  PanelProjectAccess,
  PointerClickFilter,
  ProjectContext,
  RecordedEventIntake,
  RecordingEvidenceReporter,
  RuntimeStatusTracker,
  ScriptedNavigationIntent,
  ServerCommandChannel,
  SessionWrites,
  StateAssetStore,
  TabRecorder,
  waitForPendingEnvironmentViewCaptures,
  type CoreApiCredentials,
  type TabSnapshotTransport
} from "./connection/index";
import { inFlightRecordArea } from "./connection/in-flight/index";
import { chromePairingEndedStorage } from "./connection/pairing-ended/index";
import { TracePageCapturer } from "./trace-capture/index";

type StatusListener = (status: ExtensionStatus) => void;
type ActivityDisplayListener = (display: ActivityDisplay | null) => void;

export class FluxIQConnection {
  private lastError: string | undefined;
  private readonly listeners = new Set<StatusListener>();
  private readonly activityDisplayListeners = new Set<ActivityDisplayListener>();

  private readonly activityLog = new ActivityLog();
  private readonly recordedSteps = new RecordedStepIndex();
  private readonly sequence = new EventSequence();
  private readonly runtimeStatus = new RuntimeStatusTracker();
  private readonly navigation = new NavigationRecorder();
  private readonly scriptedNavigation: ScriptedNavigationIntent;
  private readonly clicks = new PointerClickFilter();
  private readonly transport: TabSnapshotTransport = { sendToTab, allTabFrames: observedTabFrames };
  private readonly gateway: GatewaySession;
  private readonly projects: ProjectContext;
  private readonly focus: ProjectFocus;
  /** The panel's hold on the project: which one its calls use, and its choice. */
  readonly panelProjects: PanelProjectAccess;
  private readonly attachment: ContentAttachment;
  private readonly evidence: RecordingEvidenceReporter;
  private readonly tabRecorder: TabRecorder;
  private readonly page: ActivePage;
  private readonly recording: ActiveRecording;
  private readonly intake: RecordedEventIntake;
  private readonly commands: ServerCommandChannel;
  private readonly activity: ActivityRelay;
  private readonly capturePolicy: CapturePolicySource;
  private readonly sessionWrites = new SessionWrites(() => this.session, writeSession);

  // Construction order is dependency order: a collaborator handed to another as
  // an instance is built first. Anything reached through a closure is read when
  // it is called, never during construction, so it may be built later.
  constructor(
    private settings: FluxIQSettings,
    private session: FluxIQSession
  ) {
    const onActivity = (kind: string, label: string, detail?: string, tone?: ActivityEntry["tone"]) => this.addActivity(kind, label, detail, tone);
    const emitStatus = () => this.emitStatus();
    const setLastError = (message: string | undefined) => { this.lastError = message; };
    // Forwards exactly the arguments it was given, so an override on the public
    // method sees the same call a direct `this.handleRecordingEvent(...)` made.
    const recordEvent = (...args: Parameters<FluxIQConnection["handleRecordingEvent"]>) => this.handleRecordingEvent(...args);
    // What a recording captures is the person's settings under Core's policy
    // (`capture-policy/`): every recording message to a page carries these.
    const recordingSettings = () => this.effectiveSettings();
    // FluxIQ's own pages are this connection's panel and gateway, read per
    // decision so a settings change applies at once (`tab-gate/`).
    configureOwnPages(() => ownPageAddresses(this.settings));

    this.capturePolicy = new CapturePolicySource({
      call: (endpoint, payload) => callCoreProgram(this.coreApiCredentials(), endpoint, payload),
      projectId: () => this.projects.current() ?? this.session.projectId,
      // A policy that arrives once a recording has started reaches the page
      // being recorded now; a tab attached later is sent it anyway.
      onChange: () => {
        // The panel's settings form disables what the new policy forbids.
        this.emitStatus();
        const tabId = this.page.tabId();
        if (this.recording.state() !== "recording" || tabId === undefined) return;
        void this.attachment.setRecordingState(tabId, true).catch(/* best-effort: a page without the content script gets the policy when it attaches */ () => undefined);
      }
    });

    this.scriptedNavigation = new ScriptedNavigationIntent({
      recordingState: () => this.recording.state(),
      activeTabId: () => this.page.tabId(),
      recordNavigation: (tabId, url, timestamp) => this.intake.recordScriptedNavigation(tabId, url, timestamp)
    });

    this.gateway = new GatewaySession({
      settings: () => this.settings,
      // The hello reports what this client captures: the same effective
      // settings every recording message carries, from the one policy source.
      effectiveSettings: recordingSettings,
      session: () => this.session,
      persistSession: (session) => this.persistSession(session),
      emitStatus,
      reportError: (message) => { this.lastError = message; },
      clearError: () => { this.lastError = undefined; },
      beforeConnect: () => this.page.refresh(),
      onHostLease: () => this.projects.invalidate(),
      // How this browser's approval ended outlives the worker, so the panel still says it after a restart.
      pairingEndedStorage: chromePairingEndedStorage(),
      onPairingEnded: (ended) => {
        if (ended.state === "revoked") {
          this.lastError = "FluxIQ revoked this browser's approval. Connect to pair it again.";
          this.addActivity("pairing", "Approval revoked", "FluxIQ revoked this browser's approval, so it disconnected.", "danger");
        } else {
          this.addActivity("pairing", ended.state === "expired" ? "Approval expired" : "Approval not accepted", "FluxIQ asked to approve this browser again.", "warning");
        }
      },
      // Session storage (worker memory without it): queued page data never
      // outlives the browser session that recorded it.
      outbox: extensionOutbox(inFlightRecordArea(), { onRepaired: (fields) => reportSavedStateRepair("offline queue", fields) }),
      queueContext: () => ({
        projectId: this.projects.activeRecordingProject() ?? this.session.projectId ?? null,
        recordingId: this.recording.recordingId() ?? null
      }),
      handlers: {
        onServerMessage: (message) => void this.commands.handleMessage(message),
        onPairingRequired: (referenceCode, reason) => {
          this.lastError = reason || "Approve this client in FluxIQ.";
          this.addActivity("pairing", "Waiting for approval", referenceCode ? `Reference ${referenceCode}` : undefined, "warning");
          this.emitStatus();
        },
        onSessionReady: (message) => {
          this.activity.noteSessionReady();
          this.page.resetSentViews();
          void this.capturePolicy.refresh();
          void this.commands.handleSessionReady(message);
        },
        onCommand: (payload, messageId, sessionId) => void this.commands.handleCommand(payload, messageId, sessionId),
        onHeartbeat: () => void this.page.sendBrowserState(undefined, { reason: "heartbeat" }),
        onQueueLoss: (loss) => this.addActivity(
          "connection",
          "Some offline messages were lost",
          `${loss.count} queued ${loss.count === 1 ? "message" : "messages"} could not be kept while FluxIQ was unreachable; FluxIQ was told.`,
          "warning"
        ),
        // Any extension API call resets the MV3 idle timer (Chrome 110+), so the
        // worker outlives a person's approval; reading lastError keeps it quiet.
        keepAlive: () => chrome.runtime.getPlatformInfo(() => void chrome.runtime.lastError)
      }
    });
    // How an approval ended in an earlier worker: a revoked browser still reads as revoked.
    void this.gateway.loadPairingEnded().then((changed) => (changed ? this.emitStatus() : undefined)).catch(/* best-effort: an unreadable record leaves the status without it */ () => undefined);
    this.projects = new ProjectContext({
      settings: () => this.settings,
      session: () => this.session,
      adoptProjectId: async (projectId) => {
        await this.persistSession(compactObject({ ...this.session, projectId }));
        // The panel follows Core's project from the status, not by asking.
        this.emitStatus();
      },
      forgetProjectId: async () => {
        await this.persistSession(compactObject({ ...this.session, projectId: undefined }));
        this.emitStatus();
      },
      onProjectName: () => this.emitStatus(),
      choiceStorage: chromeProjectChoiceStorage(),
      onActivity
    });
    // Tells Core the project the person chose, so its activity reaches this browser as it happens (`projects/project-focus.ts`).
    this.focus = new ProjectFocus({
      send: (type, payload) => this.gateway.send(type, payload),
      connected: () => this.gateway.state() === "connected",
      chosenProject: () => this.projects.chosenProject(),
      onSendFailed: (error) => console.warn("FluxIQ could not be told which project this browser is working in.", error instanceof Error ? error.name : "non_error")
    });
    this.panelProjects = new PanelProjectAccess({ projects: this.projects, announceChosen: (projectId) => this.focus.chosen(projectId) });
    // The person's saved project choice for this server address; a session that became ready before it was read hears it now.
    void this.projects.loadChoice().then((changed) => (changed ? this.focus.announceHeld() : undefined)).catch(/* best-effort: an unreadable stored choice leaves this browser following Core's project */ () => undefined);
    this.attachment = new ContentAttachment({
      sendToTab,
      ensureContentScript,
      settings: recordingSettings,
      capturePolicy: () => this.capturePolicy.current(),
      isRecording: () => this.recording.state() === "recording",
      hasRecordedTab: (tabId) => this.navigation.hasRecordedTab(tabId),
      noteRecordedTab: (tabId, url, timestamp) => this.navigation.noteRecordedTab(tabId, url, timestamp)
    });
    this.evidence = new RecordingEvidenceReporter({
      send: this.gateway.send,
      recordingState: () => this.recording.state(),
      resolveProjectId: (reason) => this.projects.resolve(reason),
      onActivity,
      emitStatus,
      clientId: () => this.session.clientId,
      activeTabId: () => this.page.tabId(),
      activeTabUrl: () => this.page.url(),
      unsupportedPage: () => this.page.unsupported(),
      setUnsupportedPage: (state) => this.page.setUnsupported(state),
      transport: this.transport,
      ensureContentScript,
      attachTabForRecording: (tabId) => this.attachment.attachTabForRecording(tabId),
      activeTab,
      allTabs,
      stateAssets: new StateAssetStore({
        credentials: () => this.coreApiCredentials(),
        onActivity
      }),
      screenshotDiagnostics: () => ({
        sessionId: this.session.sessionId,
        clientId: this.session.clientId,
        projectId: this.session.projectId,
        activeRecordingProjectId: this.projects.activeRecordingProject(),
        activeTabId: this.page.tabId(),
        coreApiUrl: this.settings.coreApiUrl
      })
    });
    this.tabRecorder = new TabRecorder({
      recordingState: () => this.recording.state(),
      recordingId: () => this.recording.recordingId(),
      runtimeBusy: () => this.runtimeStatus.current().state === "running",
      sequence: this.sequence,
      recordEvent
    });
    this.page = new ActivePage({
      send: this.gateway.send,
      gatewayState: () => this.gateway.state(),
      clientId: () => this.session.clientId,
      recordingState: () => this.recording.state(),
      attachTabForRecording: (tabId) => this.attachment.attachTabForRecording(tabId),
      activeTab,
      allTabs,
      onActivity,
      emitStatus,
      updateTab: (tab) => this.handleTabUpdated(tab),
      noteTabChange: (tab, lastActive) => this.tabRecorder.noteTabUpdate(tab, lastActive),
      noteTabRemoved: (tabId, lastActive) => this.tabRecorder.noteTabRemoved(tabId, lastActive),
      captureEnvironmentView: (tabId) => captureMergedEnvironmentView(this.transport, tabId, {
        onLateView: (view) => void this.page.noteObservedEnvironmentView(tabId, view)
      }),
      isEnvironmentViewCapturePending: (tabId) => hasPendingEnvironmentViewCapture(this.transport, tabId),
      awaitPendingEnvironmentViewCapture: (tabId) => waitForPendingEnvironmentViewCaptures(this.transport, tabId),
      isActionInFlight: (tabId) => {
        const current = this.runtimeStatus.current();
        if (current.state !== "running") return false;
        return current.tabId === undefined || current.tabId === tabId;
      }
    });
    this.recording = new ActiveRecording({
      send: this.gateway.send,
      gatewayState: () => this.gateway.state(),
      session: () => this.session,
      settings: recordingSettings,
      persistSession: (session) => this.persistSession(session),
      page: this.page,
      projects: this.projects,
      evidence: this.evidence,
      attachment: this.attachment,
      navigation: this.navigation,
      scriptedNavigation: this.scriptedNavigation,
      clicks: this.clicks,
      sequence: this.sequence,
      activityLog: this.activityLog,
      allTabs,
      recordEvent,
      onActivity,
      emitStatus,
      lastError: () => this.lastError,
      setLastError
    });
    this.intake = new RecordedEventIntake({
      send: this.gateway.send,
      recording: this.recording,
      page: this.page,
      navigation: this.navigation,
      scriptedNavigation: this.scriptedNavigation,
      clicks: this.clicks,
      sequence: this.sequence,
      evidence: this.evidence,
      attachment: this.attachment,
      sendToTab,
      onActivity,
      onRecordedStep: (kind, label, detail, step) => {
        this.recordedSteps.note(this.activityLog.record(kind, label, detail), step);
        this.emitStatus();
      },
      recordEvent
    });
    this.commands = new ServerCommandChannel({
      send: this.gateway.send,
      gateway: this.gateway,
      recording: this.recording,
      page: this.page,
      transport: this.transport,
      runtimeStatus: this.runtimeStatus,
      attachment: this.attachment,
      evidence: this.evidence,
      sequence: this.sequence,
      session: () => this.session,
      settings: () => this.settings,
      persistSession: (session) => this.persistSession(session),
      captureActionBoundary,
      setLastError,
      onActivity,
      emitStatus,
      recordEvent,
      acceptActivity: (activity) => void this.activity.accept(activity).then((kept) => {
        // What Core pushed that the panel can act on: it reads again instead of on a timer.
        const change = kept ? panelChangesFor(activity, Date.now()) : undefined;
        if (change) void chrome.runtime.sendMessage(change).catch(/* best-effort: no panel is open to hear it */ () => undefined);
      }),
      acceptConversationChanged: (payload) => {
        const change = conversationChangedFor(payload, Date.now());
        if (change) void chrome.runtime.sendMessage(change).catch(/* best-effort: no panel is open to hear it */ () => undefined);
      },
      acceptModelAccessChanged: (payload) => {
        const change = modelAccessChangedFor(payload, Date.now());
        if (change) void chrome.runtime.sendMessage(change).catch(/* best-effort: no panel is open to hear it */ () => undefined);
      },
      onSessionResync: () => void chrome.runtime.sendMessage(resyncChange(Date.now())).catch(/* best-effort: no panel is open to hear it */ () => undefined),
      stopRecording: (notifyServer) => this.stopRecording(notifyServer),
      disconnect: () => this.disconnect(),
      announceProjectFocus: () => this.focus.announceHeld(),
      onProjectFocusRefused: (refusal) => this.addActivity("connection", "Project not switched for live updates", refusal.message, "warning"),
      // The person lost the project: the choice falls back as a cleared one does, and the person is told why.
      onProjectAccessEnded: async (notice) => {
        await this.projects.accessEnded(notice);
        this.addActivity("connection", "Project no longer available", notice.message, "warning");
      },
      traceCapture: new TracePageCapturer({ credentials: () => this.coreApiCredentials() })
    });
    // The page the automation drives, never an extension page or FluxIQ's
    // own web panel (`activity/overlay-target.ts` says why the active tab
    // alone named the wrong one).
    const overlayTarget = new OverlayTarget({
      drivenTabId: () => this.runtimeStatus.current().tabId,
      activeTabId: () => this.page.tabId(),
      activeTabs: async () => {
        const [focused, all] = await Promise.all([
          tabReads().query({ active: true, lastFocusedWindow: true }),
          tabReads().query({ active: true })
        ]);
        return [...focused, ...all].map((tab) => ({ id: tab.id, url: tab.url }));
      },
      tabUrl: async (tabId) => (await tabReads().get(tabId)).url,
      ownOrigins: () => [this.settings.coreApiUrl || DEFAULT_CORE_API_URL, this.settings.gatewayUrl]
    });
    this.activity = new ActivityRelay({
      readOverlay: () => overlayPreferenceStorage.read(),
      writeOverlay: (overlay) => overlayPreferenceStorage.write(overlay),
      broadcast: async (message) => {
        await chrome.runtime.sendMessage(message);
      },
      automationTabId: () => overlayTarget.resolve(),
      overlayTabIds: () => overlayTarget.resolveAll(),
      deliverToTab: async (tabId, message) => {
        await ensureContentScript(tabId);
        await sendToTab(tabId, message, 0);
      },
      live: () => this.gateway.state() === "connected",
      onDisplay: (display) => { for (const listener of this.activityDisplayListeners) listener(display); }
    });
  }

  status(): ExtensionStatus {
    const gateway = this.gateway.statusFields();
    const status: ExtensionStatus = {
      connectionState: gateway.connectionState,
      recordingState: this.recording.state(),
      gatewayUrl: this.settings.gatewayUrl,
      settings: this.settings,
      captureAllowed: allowedCapture(this.capturePolicy.current()),
      clientId: this.session.clientId,
      paired: this.isPaired(),
      queueSize: gateway.queueSize,
      eventCount: this.recording.eventCount(),
      recentActivities: this.activityLog.recentEntries(),
      runtime: { ...this.runtimeStatus.current() }
    };
    const lastActivityAt = this.activityLog.lastActivityAt();
    const activeTabId = this.page.tabId();
    const activeTabUrl = this.page.url();
    const recordingStartedAt = this.recording.startedAt();
    const unsupportedPage = this.page.unsupported();
    const recordingBlock = this.recording.block();
    if (this.session.sessionId) status.sessionId = this.session.sessionId;
    const projectId = this.projects.held() ?? this.session.projectId;
    if (projectId !== undefined) status.projectId = projectId;
    status.projectChosenBy = this.projects.chosenBy();
    const projectName = this.projects.currentName();
    if (projectName !== undefined) status.projectName = projectName;
    if (activeTabId !== undefined) status.activeTabId = activeTabId;
    if (activeTabUrl) status.activeTabUrl = activeTabUrl;
    if (gateway.pairingReferenceCode) status.pairingReferenceCode = gateway.pairingReferenceCode;
    const pairingEnded = this.gateway.pairingEnded();
    if (pairingEnded) status.pairingEnded = { ...pairingEnded };
    if (recordingStartedAt !== undefined) status.recordingStartedAt = recordingStartedAt;
    if (lastActivityAt !== undefined) status.lastActivityAt = lastActivityAt;
    if (unsupportedPage) status.unsupportedPage = unsupportedPage;
    if (recordingBlock) status.recordingBlock = recordingBlock;
    if (this.lastError) status.lastError = this.lastError;
    if (gateway.lastMessageAt !== undefined) status.lastMessageAt = gateway.lastMessageAt;
    // An enrolment that ended without a session is an error until the next connect, whatever closed the socket after it.
    const enrolmentFailure = this.gateway.enrolmentFailure();
    if (enrolmentFailure) {
      status.connectionState = "error";
      status.lastError = enrolmentFailure.message;
      if (enrolmentFailure.code !== undefined) status.enrolmentRefusalCode = enrolmentFailure.code;
    }
    return status;
  }

  /** Calls `listener` whenever the work's display may have changed (the toolbar's "!" while FluxIQ waits on the person). */
  onActivityDisplay(listener: ActivityDisplayListener): () => void {
    this.activityDisplayListeners.add(listener);
    return () => this.activityDisplayListeners.delete(listener);
  }

  subscribe(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener(this.status());
    return () => this.listeners.delete(listener);
  }

  updateSettings(settings: FluxIQSettings): void {
    const addressChanged = settings.coreApiUrl !== this.settings.coreApiUrl;
    this.settings = settings;
    // Each server address keeps its own project choice.
    if (addressChanged) void this.projects.loadChoice().catch(/* best-effort: an unreadable stored choice leaves this browser following Core's project */ () => undefined);
  }

  recordingLogPage(page: number, pageSize: number): RecordingLogPage {
    return this.activityLog.page(page, pageSize);
  }

  async listCoreRecordings(page: number, pageSize: number): Promise<CoreRecordingsPage> {
    return await fetchCoreRecordings(this.coreApiCredentials(), page, pageSize);
  }

  /**
   * Connects to FluxIQ. With `enrolmentTicket`, a managed host's one-time
   * ticket, the browser is enrolled instead of paired: the ticket is held in
   * this worker's memory until the hello takes it, never stored or reported.
   */
  async connect(options: { enrolmentTicket?: string | undefined } = {}): Promise<void> {
    await this.gateway.prepareConnect(options.enrolmentTicket);
    await this.gateway.connect();
  }

  /** The offline queue's size, read from the stored queue a restarted worker inherits (`GatewaySession.refreshQueueSize`). */
  refreshQueueSize(): Promise<number> {
    return this.gateway.refreshQueueSize();
  }

  /** Retries a dropped connection now instead of when its backoff ends (`GatewaySession.retryNow`). */
  retryConnection(): boolean {
    return this.gateway.retryNow();
  }

  /**
   * The person pressed Forget: Core is told, so this browser's trust and what its
   * credential kept end there and then. Best effort, because the credential is
   * dropped here either way, and with it nothing can open what Core still holds.
   */
  async forgetPairing(): Promise<boolean> {
    // Forgetting starts over: a revoked or refused approval is no longer this browser's to report.
    await this.gateway.forgetPairingEnded().catch(/* best-effort: the next connect clears it as well */ () => undefined);
    // Only over a live socket: `send` would otherwise queue it for a later connection, whose credential is about to be gone.
    if (this.gateway.state() !== "connected") return false;
    try {
      await this.gateway.send("client.forget_pairing", {});
      return true;
    } catch (error) {
      console.warn("FluxIQ could not tell Core this pairing was forgotten.", error instanceof Error ? error.name : "non_error");
      return false;
    }
  }

  disconnect(): void {
    this.scriptedNavigation.cancelAll("cancelled");
    this.gateway.stopReconnecting();
    this.recording.cancelStart();
    this.gateway.closeClient();
    if (this.recording.state() === "recording") this.addActivity("connection", "Disconnected during recording", "Events will queue until reconnect.", "warning");
    this.gateway.markDisconnected();
  }

  /**
   * Removes one recorded step by the activity id the panel's log showed it
   * under: from the offline queue when it was never sent, otherwise from Core's
   * recording (`remove-recording-entry`). A step Core has not received yet --
   * sent but not arrived -- is not reported removed, so the panel can say "try
   * again" rather than show a step gone that FluxIQ still has.
   */
  async removeRecordedStep(activityId: string): Promise<PanelRelayResponse<{ removedFrom: "queue" | "fluxiq"; removedCount: number }>> {
    const step = this.recordedSteps.lookup(activityId);
    if (!step) return { ok: false, code: "invalid_request", error: "That step can no longer be removed from here." };
    const dequeued = await this.gateway.removeQueuedRecordingEvent(step.eventId);
    if (dequeued > 0) {
      this.forgetRecordedStep(activityId);
      return { ok: true, payload: { removedFrom: "queue", removedCount: dequeued } };
    }
    const projectId = this.projects.activeRecordingProject() ?? this.session.projectId;
    if (!projectId) return { ok: false, code: "no_project", error: "Make a project in the FluxIQ panel, or send a message and FluxIQ makes one before recording." };
    const reply = await callCoreProgram(this.coreApiCredentials(), "remove-recording-entry", { projectId, recordingId: step.recordingId, eventId: step.eventId });
    if (!reply.ok) return reply;
    const removedCount = Number((reply.payload as { removedCount?: unknown } | null)?.removedCount ?? 0);
    if (!(removedCount > 0)) return { ok: false, code: "failed", error: "FluxIQ has not received that step yet. Try again in a moment." };
    this.forgetRecordedStep(activityId);
    return { ok: true, payload: { removedFrom: "fluxiq", removedCount } };
  }

  /** The recording this browser stopped last, for turning it into an automation. */
  lastStoppedRecordingId(): string | undefined {
    return this.recording.lastStoppedRecordingId();
  }

  private forgetRecordedStep(activityId: string): void {
    this.recordedSteps.forget(activityId);
    this.activityLog.remove(activityId);
    this.emitStatus();
  }

  startRecording(description?: string): Promise<void> {
    // Asked again at every start, without holding the start up: the policy
    // that answers in time is in the first recording message, and one that
    // answers later is sent to the recorded page when it lands.
    void this.capturePolicy.refresh();
    return this.recording.start(description);
  }

  stopRecording(notifyServer = true): Promise<void> {
    return this.recording.stop(notifyServer);
  }

  dismissRecordingBlock(): void {
    this.recording.dismissBlock();
  }

  handleRecordingEvent(payload: RecordingEventPayload, tabId?: number, frameId?: number, admittedNavigation = false): Promise<void> {
    return this.intake.accept(payload, tabId, frameId, admittedNavigation);
  }

  handleContentReady(payload: RecordingEventPayload, tabId?: number, frameId?: number): Promise<void> {
    void this.activity.noteContentReady(tabId, frameId);
    return this.intake.acceptContentReady(payload, tabId, frameId);
  }

  /** What FluxIQ is doing now, with the stored overlay preference. */
  activityState(): Promise<ExtensionActivityState> {
    return this.activity.read();
  }

  setActivityOverlay(overlay: ActivityOverlayPreference): Promise<ExtensionActivityState> {
    return this.activity.setOverlay(overlay);
  }

  /** Runs one send of the person's message under the starting status (`activity/send-start.ts`). */
  activitySending<T>(send: () => Promise<T>): Promise<T> {
    return this.activity.sending(send);
  }

  handleTabUpdated(tab: chrome.tabs.Tab): Promise<void> {
    return this.page.handleTabUpdate(tab);
  }

  handleTabRemoved(tabId: number): Promise<void> {
    this.scriptedNavigation.cancelTab(tabId);
    return this.page.handleTabRemoved(tabId);
  }

  armScriptedNavigation(url: unknown) {
    return this.scriptedNavigation.arm(url);
  }

  awaitScriptedNavigation(intentId: unknown) {
    return this.scriptedNavigation.await(intentId);
  }

  cancelScriptedNavigation(intentId: unknown): boolean {
    return this.scriptedNavigation.cancel(intentId);
  }

  selectAutomationTab(tabId: number): Promise<void> {
    return this.page.select(tabId);
  }

  handleNavigationCommitted(details: chrome.webNavigation.WebNavigationTransitionCallbackDetails): void {
    this.intake.noteNavigationCommitted(details);
  }

  handleHistoryStateUpdated(details: chrome.webNavigation.WebNavigationFramedCallbackDetails): void {
    this.intake.noteHistoryStateUpdated(details);
  }

  private async persistSession(session: FluxIQSession): Promise<void> {
    this.session = session;
    await this.sessionWrites.save();
  }

  /**
   * The address and pairing token every call to Core's HTTP API is made with,
   * the panel's relays included (`background/panel/`). The token stays inside
   * the background worker: nothing here puts it in a status or a reply.
   */
  coreApiCredentials(): CoreApiCredentials {
    return { coreApiUrl: this.settings.coreApiUrl, token: this.session.token };
  }

  /** A pairing token is stored: FluxIQ approved this browser at some point. */
  isPaired(): boolean {
    return Boolean(this.session.token);
  }

  /** The project this browser's session belongs to, as FluxIQ last said. */
  projectId(): string | null | undefined {
    return this.projects.held() ?? this.session.projectId;
  }

  /**
   * The project as a recording resolves it: the one known, or else the one
   * Core's snapshot names, which is then remembered. Undefined when Core names
   * none, or cannot be asked.
   */
  resolveProjectId(reason: string): Promise<string | undefined> {
    return this.projects.resolve(reason);
  }

  currentSettings(): FluxIQSettings {
    return this.settings;
  }

  /** Core's recording-capture policy as last read, or Core's default when none was: what saved settings are clamped by. */
  currentCapturePolicy(): AutomationStudioRecordingCapturePolicy {
    return this.capturePolicy.current();
  }

  /** The settings under Core's recording-capture policy, which is what a recording uses; `currentSettings` stays the person's own. */
  effectiveSettings(): FluxIQSettings {
    return effectiveSettings(this.settings, this.capturePolicy.current());
  }

  private emitStatus(): void {
    const status = this.status();
    for (const listener of this.listeners) listener(status);
    void chrome.runtime.sendMessage({ type: "fluxiq.statusChanged", status }).catch(() => undefined);
  }

  private addActivity(kind: string, label: string, detail?: string, tone: ActivityEntry["tone"] = "neutral"): void {
    this.activityLog.record(kind, label, detail, tone);
    this.emitStatus();
  }
}
