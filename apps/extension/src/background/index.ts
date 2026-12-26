import { BUILD_IDENTITY_MESSAGE } from "../shared/build-identity";
import { RUNTIME_MESSAGES } from "../shared/constants";
import { browserDescriptor } from "../shared/browser";
import type { ConnectRequest, ExtensionStatus, RecordingEventPayload } from "../shared/protocol";
import { joinsPendingConnect } from "./connect/pending";
import { FluxIQConnection } from "./connection";
import { describeTab } from "./tabs";
import { currentOwnPageAddresses, isOwnPage, isOwnPageTab, PageWorldScriptRegistry, tabReads } from "./tab-gate";
import { OWN_PAGE_ADDRESSES_MESSAGE } from "../shared/own-pages";
import { clearSession, discardPersistentQueue, forgetDeliveryStorage, onSavedStateRepaired, readOrCreateClientId, readSession, readSettings, writeClientId, writeSession, writeSettings } from "./storage";
import { acceptActionEvidencePort } from "./action-evidence";
import { handleScriptedNavigationControl } from "./scripted-navigation-control";
import { clearExtractionTab, handleExtractionControl } from "./extraction";
import { isControlPage, refusedOutsideControlPage } from "./control-page";
import { handleExtensionInstalled } from "./extension-installed";
import { AutoConnect, handlePanelControl, panelControlDeps, sessionDisconnectMemory, ToolbarIndicator } from "./panel";
import { callCoreProgram } from "./connection/index";
import { deliverPendingForget, forgetWithoutSocket, type ForgetDeliveryDeps } from "./forget-delivery/index";
import { keepOverlayPlacement, recallOverlayPlacement } from "./overlay-placement";
import { requestsChoice } from "./capture-policy/index";
import { readBuildIdentity, handleReportProblem, localProblemLogStore, ProblemLog, ProblemNoticer, type ReportProblemDeps } from "./diagnostics";
import { browserReconnectAlarms, RECONNECT_ALARM_NAME, ReconnectWatchdog } from "./reconnect-watchdog";
import { handleAutomationRelay, type AutomationRelayDeps } from "./automation-relay";
import { isDedicatedRuntimeMessage } from "./dedicated-runtime-message";
import { createBackgroundDevTestBridge, registerDevTestCommandHandler } from "./dev-test-bridge";
import { attachManagedPolicyChangeListener, ManagedPolicyBootstrap, readManagedPageWorldPolicy, readManagedPolicy } from "./managed-policy/index";

const devTestBridge = typeof __FLUXIQ_DEV_TEST_BRIDGE__ !== "undefined" && __FLUXIQ_DEV_TEST_BRIDGE__
  ? createBackgroundDevTestBridge()
  : undefined;
if (typeof __FLUXIQ_DEV_TEST_BRIDGE__ !== "undefined" && __FLUXIQ_DEV_TEST_BRIDGE__ && devTestBridge) {
  registerDevTestCommandHandler((message, sendLive) => devTestBridge.handleServerCommand(message, sendLive));
}

let connection: FluxIQConnection | undefined;
// One connection is built at a time. Without this, two events that wake the
// worker together (start-up and a tab update) each built one, and the first --
// possibly already reconnecting -- was orphaned with its socket.
let connectionBuilding: Promise<FluxIQConnection> | undefined;
const toolbar = new ToolbarIndicator();
const disconnectMemory = sessionDisconnectMemory();
// Reconnects a paired browser when the worker starts (browser start, extension
// reload or update, a worker Chrome stopped and an event restarted) and on
// panel open. It reaches the connection through `getConnection`, so a reset
// session's replacement is the one connected.
const autoConnect = new AutoConnect(async () => {
  await (await getConnection()).connect();
}, disconnectMemory);
// Recent failures, for "Report Problem". The pairing token and code are withheld
// from every entry as it is written (`diagnostics/problem/log.ts`).
const problemLog = new ProblemLog(localProblemLogStore(), () => [connection?.coreApiCredentials().token, connection?.status().pairingReferenceCode]);
const problemNoticer = new ProblemNoticer((input) => problemLog.note(input));
const reconnectWatchdog = new ReconnectWatchdog(browserReconnectAlarms());
const triggerManagedPolicySync = (): void => {
  void syncManagedPolicyChange().catch(noteMessageFailure);
};
const managedPolicy = new ManagedPolicyBootstrap({
  readManaged: () => readManagedPolicy(undefined, { onLateSettle: triggerManagedPolicySync }),
  readSettings,
  writeSettings,
  writeClientId,
  noteAutoConnect: () => autoConnect.noteConnectedByPerson()
});
const pageWorldScripts = new PageWorldScriptRegistry({
  readDisablePageWorldHooks: async () => {
    const reading = await readManagedPageWorldPolicy(undefined, { onLateSettle: triggerManagedPolicySync });
    return reading.status === "ready" && reading.disablePageWorldHooks === true;
  }
});
const startupPageWorldSync = pageWorldScripts.sync().catch(noteMessageFailure);
let startupManagedEnrolment = false;
onSavedStateRepaired((message) => void problemLog.note({ source: "saved-state", message }));
// The offline queue older builds kept in local storage, page data and all, is
// removed at every start; the queue now lives in session storage.
void discardPersistentQueue().catch(noteMessageFailure);
// Nothing the worker's pages read needs a content script to reach this storage, and the credential is in it.
void chrome.storage.local.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" })?.catch(noteMessageFailure);
void deliverPendingForget(forgetDeliveryDeps()).catch(noteMessageFailure);

function getConnection(): Promise<FluxIQConnection> {
  if (connection) return Promise.resolve(connection);
  connectionBuilding ??= buildConnection().finally(() => { connectionBuilding = undefined; });
  return connectionBuilding;
}

async function buildConnection(): Promise<FluxIQConnection> {
  startupManagedEnrolment = false;
  const [, preparedManaged] = await Promise.all([startupPageWorldSync, managedPolicy.prepareStartup()]);
  const settings = await readSettings();
  const clientId = await readOrCreateClientId();
  const storedSession = await readSession();
  const session = storedSession ?? { clientId };
  if (session.clientId !== clientId) session.clientId = clientId;
  if (preparedManaged && session.token !== undefined) {
    // Drop any previous credential before building `FluxIQConnection` so `paired` is false while enrolment starts.
    delete session.token;
  }
  await writeSession(session);
  const built = new FluxIQConnection(settings, session);
  connection = built;
  let watched: string | undefined;
  built.onActivityDisplay((display) => toolbar.activity(display));
  built.subscribe((status) => {
    toolbar.update(status);
    problemNoticer.observe(status);
    // Only a change in what the watchdog reads is worth a storage read.
    const key = `${status.connectionState}:${status.paired}:${built.currentSettings().autoReconnect}`;
    if (key !== watched) {
      watched = key;
      void syncReconnectWatchdog(built);
    }
  });
  if (preparedManaged) {
    startupManagedEnrolment = true;
    void managedPolicy.commitPreparedStartup(preparedManaged, {
      connectWithTicket: async (ticket) => {
        await built.connect({ enrolmentTicket: ticket });
        void syncReconnectWatchdog(built);
      }
    }).catch(noteMessageFailure);
  }
  return built;
}

// Writes no saved state: the start-up below creates the client id, and
// settings read with defaults (`extension-installed.ts` says why).
chrome.runtime.onInstalled.addListener(() => {
  void pageWorldScripts.sync().catch(noteMessageFailure);
  void handleExtensionInstalled({ enableSidePanel: enableSidePanelFirst }).catch(noteMessageFailure);
});

chrome.runtime.onStartup.addListener(() => {
  // The reconnect itself is the worker's start-up below: a browser start always
  // starts the worker, and so do an extension reload and a stopped worker woken
  // by any event, none of which `onStartup` sees.
  void pageWorldScripts.sync().catch(noteMessageFailure);
  void enableSidePanelFirst();
});

attachManagedPolicyChangeListener(() => {
  void syncManagedPolicyChange().catch(noteMessageFailure);
});

void enableSidePanelFirst();
void getConnection().then((manager) => {
  const enrolledAtStartup = startupManagedEnrolment;
  startupManagedEnrolment = false;
  return enrolledAtStartup ? false : reconnectIfPaired(manager);
}).catch(noteMessageFailure);

// A browser alarm (`reconnect-watchdog.ts`) and the network coming back both
// mean "try now": a live worker retries at once instead of waiting out its
// backoff, and a worker the alarm just started reconnects on start-up above.
// Registered at the top level, as a Manifest V3 worker must for an event to wake it.
(globalThis as { chrome?: { alarms?: typeof chrome.alarms } }).chrome?.alarms?.onAlarm?.addListener((alarm) => {
  if (alarm.name === RECONNECT_ALARM_NAME) wakeConnection();
});
(globalThis as { addEventListener?: (type: string, listener: () => void) => void }).addEventListener?.("online", () => wakeConnection());

function wakeConnection(): void {
  void getConnection()
    .then((manager) => (manager.retryConnection() ? true : reconnectIfPaired(manager)))
    .catch(noteMessageFailure);
}

async function syncManagedPolicyChange(): Promise<void> {
  await pageWorldScripts.sync();
  await getConnection();
  await managedPolicy.sync({
    currentClientId: async () => (await getConnection()).status().clientId,
    applySettings: async (nextSettings) => {
      (await getConnection()).updateSettings(nextSettings);
    },
    rebuildForClientId: async () => {
      const existing = connection;
      if (existing) existing.disconnect();
      connection = undefined;
      const rebuilt = await getConnection();
      return {
        connectWithTicket: async (ticket) => {
          await rebuilt.connect({ enrolmentTicket: ticket });
          void syncReconnectWatchdog(rebuilt);
        }
      };
    },
    connectWithTicket: async (ticket) => {
      const manager = await getConnection();
      await manager.connect({ enrolmentTicket: ticket });
      void syncReconnectWatchdog(manager);
    }
  });
}

chrome.runtime.onConnect.addListener((port) => {
  acceptActionEvidencePort(port);
  if (typeof __FLUXIQ_DEV_TEST_BRIDGE__ !== "undefined" && __FLUXIQ_DEV_TEST_BRIDGE__ && devTestBridge) {
    devTestBridge.handleConnect(port);
  }
});

const ACTIVE_TAB_UPDATE_COALESCE_MS = 150;
const LOADING_TAB_UPDATE_COALESCE_MS = 350;
const pendingTabUpdates = new Map<number, { timer: ReturnType<typeof setTimeout>; tab: chrome.tabs.Tab }>();

function clearPendingTabUpdate(tabId: number): void {
  const pending = pendingTabUpdates.get(tabId);
  if (!pending) return;
  clearTimeout(pending.timer);
  pendingTabUpdates.delete(tabId);
}

function scheduleActiveTabUpdate(tabId: number, tab: chrome.tabs.Tab): void {
  clearPendingTabUpdate(tabId);
  const delayMs = tab.status === "loading" ? LOADING_TAB_UPDATE_COALESCE_MS : ACTIVE_TAB_UPDATE_COALESCE_MS;
  const entry = {
    tab,
    timer: setTimeout(() => {
      if (pendingTabUpdates.get(tabId) === entry) pendingTabUpdates.delete(tabId);
      void getConnection().then((manager) => manager.handleTabUpdated(entry.tab)).catch(noteMessageFailure);
    }, delayMs)
  };
  if (typeof entry.timer === "object" && entry.timer !== null && "unref" in entry.timer) {
    (entry.timer as { unref: () => void }).unref();
  }
  pendingTabUpdates.set(tabId, entry);
}

tabReads().onActivated.addListener(({ tabId }) => {
  clearPendingTabUpdate(tabId);
  void tabReads().get(tabId, (tab) => {
    void getConnection().then((manager) => manager.handleTabUpdated(tab)).catch(noteMessageFailure);
  });
});

tabReads().onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url && !changeInfo.title && !changeInfo.status) return;
  if (!tab.active) {
    // Non-active background tabs never trigger EnvironmentView captures; only forward
    // completion or URL updates needed for recording tab tracking / settled-view watches.
    if (changeInfo.status !== "complete" && !changeInfo.url) return;
    void getConnection().then((manager) => manager.handleTabUpdated(tab)).catch(noteMessageFailure);
    return;
  }
  scheduleActiveTabUpdate(tabId, tab);
});

tabReads().onRemoved.addListener((tabId) => {
  clearPendingTabUpdate(tabId);
  clearExtractionTab(tabId);
  void getConnection().then((manager) => manager.handleTabRemoved(tabId)).catch(noteMessageFailure);
});

chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId !== 0) return;
  // The proposal's selectors were written against the document that just went
  // away, so the pick session goes with it rather than confirming against a
  // page it never saw.
  clearExtractionTab(details.tabId);
  // FluxIQ's own pages never enter the navigation feed (`tab-gate/`).
  if (isOwnPage(details.url)) return;
  void getConnection().then((manager) => manager.handleNavigationCommitted(details));
});

chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  if (details.frameId !== 0 || isOwnPage(details.url)) return;
  void getConnection().then((manager) => manager.handleHistoryStateUpdated(details));
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (isDedicatedRuntimeMessage(message)) return false;
  void handleRuntimeMessage(message, sender)
    .then(sendResponse)
    .catch((error: unknown) => {
      noteMessageFailure(error);
      sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unknown extension error." });
    });
  return true;
});

async function handleRuntimeMessage(message: unknown, sender: chrome.runtime.MessageSender): Promise<unknown> {
  const typed = message as { type?: string; [key: string]: unknown };
  if (typed.type === BUILD_IDENTITY_MESSAGE) return readBuildIdentity({ tabId: typed.tabId }, sender);
  if (sender.id === chrome.runtime.id && typed.type === RUNTIME_MESSAGES.overlayPlacementRecall) return await recallOverlayPlacement();
  if (sender.id === chrome.runtime.id && typed.type === RUNTIME_MESSAGES.overlayPlacementKeep) return await keepOverlayPlacement(typed.placement);
  const manager = await getConnection();
  // A content script asking where FluxIQ's own pages are, so the document a
  // command reaches can refuse it by its own origin (`content/own-document/`).
  // Answered after the connection exists, which is what configures them.
  if (sender.id === chrome.runtime.id && typed.type === OWN_PAGE_ADDRESSES_MESSAGE) return { ok: true, addresses: currentOwnPageAddresses() };

  const scriptedNavigation = await handleScriptedNavigationControl(typed, sender, manager);
  if (scriptedNavigation.handled) return scriptedNavigation.response;

  const extraction = await handleExtractionControl(typed, sender, manager);
  if (extraction.handled) return extraction.response;

  const report = await handleReportProblem(typed, sender, reportProblemDeps(manager));
  if (report.handled) return report.response;

  const automationRelay = await handleAutomationRelay(typed, sender, automationRelayDeps(manager));
  if (automationRelay.handled) return automationRelay.response;

  const panel = await handlePanelControl(typed, sender, panelControlDeps(manager, () => statusWithQueue(manager)));
  if (panel.handled) return panel.response;

  if (typeof __FLUXIQ_DEV_TEST_BRIDGE__ !== "undefined" && __FLUXIQ_DEV_TEST_BRIDGE__ && devTestBridge) {
    const devTest = await devTestBridge.handleRuntimeMessage(typed, sender, {
      readSettings,
      writeSettings,
      updateSettings: (nextSettings) => manager.updateSettings(nextSettings),
      noteConnectedByPerson: () => autoConnect.noteConnectedByPerson(),
      connect: (options) => manager.connect(options),
      syncReconnectWatchdog: () => syncReconnectWatchdog(manager),
      status: () => manager.status()
    });
    if (devTest.handled) return devTest.response;
  }

  if (typed.type === RUNTIME_MESSAGES.getStatus) {
    // A panel asking for status is a panel that just opened: the moment a
    // paired browser reconnects by itself. Not awaited, so the panel sees the
    // status now and the connection's progress as it is pushed.
    if (isControlPage(sender)) void reconnectIfPaired(manager);
    return { ok: true, status: await statusWithQueue(manager) };
  }

  if (refusedOutsideControlPage(typed.type, sender)) return { ok: false, code: "forbidden" };

  if (typed.type === RUNTIME_MESSAGES.connect) {
    const request = typed as ConnectRequest;
    // A managed host's ticket stays in this worker's memory; only the settings are saved.
    const enrolmentTicket = enrolmentTicketOf(request.enrolment);
    await deliverPendingForget(forgetDeliveryDeps()).catch(noteMessageFailure);
    await autoConnect.noteConnectedByPerson();
    const stored = await readSettings();
    const requested = request.settings ?? {};
    // The direct-requests choice changes only where the policy Core gave this
    // connection allows it (Core's default until it has given one).
    const settings = { ...stored, ...requested, requestsEnabled: requestsChoice(stored.requestsEnabled, requested.requestsEnabled, manager.currentCapturePolicy()) };
    // A second request for the connection already under way joins it, so the approval code it shows stands (t968, `connect/pending/`).
    const joins = joinsPendingConnect(manager.status().connectionState, stored, requested, enrolmentTicket);
    await writeSettings(settings);
    manager.updateSettings(await readSettings());
    if (!joins) await manager.connect(enrolmentTicket === undefined ? {} : { enrolmentTicket });
    void syncReconnectWatchdog(manager);
    return { ok: true, status: manager.status() };
  }

  if (typed.type === RUNTIME_MESSAGES.disconnect) {
    await autoConnect.noteDisconnectedByPerson();
    manager.disconnect();
    void syncReconnectWatchdog(manager);
    return { ok: true, status: manager.status() };
  }

  if (typed.type === RUNTIME_MESSAGES.resetSession) {
    await autoConnect.noteDisconnectedByPerson();
    const stored = await readSession();
    const settings = await readSettings();
    const told = await manager.forgetPairing() || (stored?.token ? await forgetWithoutSocket(forgetDeliveryDeps(), { token: stored.token, coreApiUrl: settings.coreApiUrl }) : true);
    manager.disconnect();
    await clearSession();
    connection = undefined;
    const next = await getConnection();
    return { ok: true, status: await statusWithQueue(next), forgetReachedCore: told };
  }

  if (typed.type === RUNTIME_MESSAGES.dismissRecordingLock) {
    manager.dismissRecordingBlock();
    return { ok: true, status: manager.status() };
  }

  if (typed.type === RUNTIME_MESSAGES.getRecordingLog) {
    return {
      ok: true,
      log: manager.recordingLogPage(Number(typed.page), Number(typed.pageSize))
    };
  }

  if (typed.type === RUNTIME_MESSAGES.listRecordings) {
    return {
      ok: true,
      recordings: await manager.listCoreRecordings(Number(typed.page), Number(typed.pageSize))
    };
  }

  if (typed.type === RUNTIME_MESSAGES.startRecording) {
    await manager.startRecording(typeof typed.description === "string" ? typed.description : undefined);
    return { ok: true, status: manager.status() };
  }

  if (typed.type === RUNTIME_MESSAGES.stopRecording) {
    await manager.stopRecording();
    return { ok: true, status: manager.status() };
  }

  // A content script in FluxIQ's own page is heard from and dropped: nothing it
  // says -- its address, title, snapshot or a recorded event -- leaves the
  // browser (`tab-gate/`).
  if ((typed.type === RUNTIME_MESSAGES.contentReady || typed.type === RUNTIME_MESSAGES.contentEvent) && fromOwnPage(sender)) {
    return { ok: true };
  }

  if (typed.type === RUNTIME_MESSAGES.contentReady) {
    const tabId = sender.tab?.id;
    await manager.handleContentReady(typed.payload as RecordingEventPayload, tabId, sender.frameId);
    return { ok: true };
  }

  if (typed.type === "fluxiq.test.setActiveTab") {
    const tabId = typed.tabId;
    if (typeof tabId !== "number" || !Number.isSafeInteger(tabId) || tabId < 0) {
      throw new Error("A valid automation tab ID is required.");
    }
    await manager.selectAutomationTab(tabId);
    return { ok: true, status: manager.status() };
  }

  if (typed.type === RUNTIME_MESSAGES.contentEvent) {
    const tabId = sender.tab?.id;
    await manager.handleRecordingEvent(typed.payload as RecordingEventPayload, tabId, sender.frameId);
    return { ok: true };
  }

  if (typed.type === "fluxiq.describeTab" && sender.tab) {
    return { ok: true, tab: describeTab(sender.tab) };
  }

  return { ok: false, error: "Unknown FluxIQ extension message." };
}

/** Whether a runtime message came from a content script running in FluxIQ's own page, by its tab or its own document's address. */
function fromOwnPage(sender: chrome.runtime.MessageSender): boolean {
  return (sender.tab !== undefined && isOwnPageTab(sender.tab)) || isOwnPage(sender.url);
}

// Never awaited by its callers, so a failure to read the Disconnect memory is
// reported here rather than left as an unhandled rejection in the worker. One
// attempt at a time: start-up, a panel opening and an alarm can all ask at once,
// and two connects in flight would close each other's socket.
let reconnecting: Promise<boolean> | undefined;
function reconnectIfPaired(manager: FluxIQConnection): Promise<boolean> {
  if (reconnecting) return reconnecting;
  const status = manager.status();
  reconnecting = autoConnect.maybeConnect({
    paired: status.paired,
    autoReconnect: manager.currentSettings().autoReconnect,
    connectionState: status.connectionState
  }).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.warn("FluxIQ automatic reconnection was skipped", message);
    void problemLog.note({ source: "reconnect", message: `Automatic reconnection was skipped: ${message}` });
    return false;
  }).finally(() => { reconnecting = undefined; });
  return reconnecting;
}

// The alarm follows the person's Disconnect as well as the connection, so it is
// read from the same session memory `AutoConnect` keeps.
async function syncReconnectWatchdog(manager: FluxIQConnection): Promise<void> {
  const status = manager.status();
  const disconnectedByPerson = await disconnectMemory.read().catch(() => false);
  reconnectWatchdog.sync({
    paired: status.paired,
    autoReconnect: manager.currentSettings().autoReconnect,
    disconnectedByPerson,
    connectionState: status.connectionState
  });
}

// The enrolment ticket a connect message carries, when it carries a usable one.
// Anything else is no ticket: the connect is then an ordinary one.
function enrolmentTicketOf(enrolment: unknown): string | undefined {
  const ticket = typeof enrolment === "object" && enrolment !== null ? (enrolment as { ticket?: unknown }).ticket : undefined;
  return typeof ticket === "string" && ticket ? ticket : undefined;
}

function forgetDeliveryDeps(): ForgetDeliveryDeps {
  return { ...forgetDeliveryStorage, fetch: (input, init) => fetch(input, init), now: () => Date.now() };
}

function noteMessageFailure(error: unknown): void {
  void problemLog.note({ source: "message", message: error instanceof Error ? error.message : "Unknown extension error." });
}

function automationRelayDeps(manager: FluxIQConnection): AutomationRelayDeps {
  return {
    isControlPage,
    // Credentials are read per call, so a token FluxIQ rotated on reconnect is the one sent.
    call: (endpoint, payload, programId) => callCoreProgram(manager.coreApiCredentials(), endpoint, payload, programId),
    projectId: () => manager.projectId(),
    lastStoppedRecordingId: () => manager.lastStoppedRecordingId(),
    removeRecordedStep: (activityId) => manager.removeRecordedStep(activityId)
  };
}

function reportProblemDeps(manager: FluxIQConnection): ReportProblemDeps {
  return {
    isControlPage,
    status: () => statusWithQueue(manager),
    settings: () => manager.currentSettings(),
    browser: browserDescriptor,
    problems: problemLog,
    // Credentials are read per call, so a token FluxIQ rotated on reconnect is the one sent.
    call: (endpoint, payload) => callCoreProgram(manager.coreApiCredentials(), endpoint, payload),
    projectId: () => manager.projectId(),
    token: () => manager.coreApiCredentials().token,
    now: Date.now
  };
}

// A restarted worker's gateway starts at a queue size of zero while session
// storage still holds what an earlier worker queued; the gateway reads it.
async function statusWithQueue(manager: FluxIQConnection): Promise<ExtensionStatus> {
  await manager.refreshQueueSize();
  return manager.status();
}

async function enableSidePanelFirst(): Promise<void> {
  const sidePanel = chrome.sidePanel as typeof chrome.sidePanel | undefined;
  if (!sidePanel?.setPanelBehavior) return;
  await sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
}
