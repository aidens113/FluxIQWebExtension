// Where the browser currently is: the active tab, the URL it is showing, and
// whether that page can be recorded or driven at all. Everything that needs to
// know which page an event or an action belongs to reads it from here, and the
// two paths that change it -- a tab the browser updated, and a tab the server
// asked for -- live beside the state they change.
//
// It owns no recording state. Whether a tab is attached for recording, and
// whether a tab change is a recorded action, are the caller's decisions, reached
// through the deps below.

import {
  createWebAutomationEnvironmentViewUpdate,
  createWebAutomationStateFromTabs,
  createWebAutomationStateUpdate,
  WEB_AUTOMATION_INPUT_IDS
} from "@fluxiq-web-extension/domain/client";
import { forgetTabVisitedUrls, recordTabVisitedUrl, withTabVisitedContext } from "../../runtime/navigation";
import { forgetTabEnvironmentTargets, rememberTabEnvironmentTargets } from "../../runtime/requested-state";
import type {
  ActivityEntry,
  ConnectionState,
  EnvironmentView,
  JsonObject,
  RecordingState,
  TabDescriptor,
  UnsupportedPageState
} from "../../shared/protocol";
import { activateTab, isOwnPageTab } from "../tab-gate";
import { browserStateFromTabs, describeActiveTabLike, unsupportedPageForUrl } from "./browser-state";
import type { GatewayMessageSender } from "./gateway-session";
import { eventSourceId } from "./recording-manifest";
import type { KnownActiveTab } from "./tab-recorder";
import { compactObject } from "./value-readers";

export type ActivePageDeps = {
  readonly send: GatewayMessageSender;
  readonly gatewayState: () => ConnectionState;
  readonly clientId: () => string;
  readonly recordingState: () => RecordingState;
  readonly attachTabForRecording: (tabId: number) => Promise<void>;
  readonly activeTab: () => Promise<TabDescriptor | undefined>;
  readonly allTabs: () => Promise<TabDescriptor[]>;
  readonly onActivity: (kind: string, label: string, detail?: string, tone?: ActivityEntry["tone"]) => void;
  readonly emitStatus: () => void;
  // Re-entry through the facade. Selecting a tab finishes on the same public
  // update path a browser-driven tab change takes, so a caller that has
  // replaced that path still sees the selection.
  readonly updateTab: (tab: chrome.tabs.Tab) => Promise<void>;
  // The tab recorder. Each is told the page this object had in front before the
  // change, which is where a recording that has not yet seen a tab event is.
  readonly noteTabChange: (tab: chrome.tabs.Tab, lastActive: KnownActiveTab | undefined) => Promise<void>;
  readonly noteTabRemoved: (tabId: number, lastActive: KnownActiveTab | undefined) => Promise<void>;
  /** Captures and merges the active tab's `EnvironmentView` across frames for `web-automation.view` state updates. */
  readonly captureEnvironmentView?: (tabId: number) => Promise<EnvironmentView | undefined>;
  /** Returns whether a content-script `captureEnvironmentView` IPC on `tabId` is still waiting to reply. */
  readonly isEnvironmentViewCapturePending?: (tabId: number) => boolean;
  /** Waits until any in-flight content-script `captureEnvironmentView` IPC on `tabId` has replied before clearing `inFlight`. */
  readonly awaitPendingEnvironmentViewCapture?: (tabId: number) => Promise<void>;
  /** Override follow-up check backoff (ms) when watching for a settled view after returning `settled: false`. */
  readonly settledViewPollMs?: number;
  /** Override quiet stability window (ms) before promoting a quiet painted DOM as settled. */
  readonly settledViewQuietMs?: number;
};

type SettledViewWatch = {
  timer: ReturnType<typeof setTimeout> | undefined;
  followUpUsed: boolean;
  pendingCompleteHint: boolean;
  rescheduledForCapture: boolean;
};

const DEFAULT_SETTLED_VIEW_POLL_MS = 2_000;
const DEFAULT_SETTLED_VIEW_QUIET_MS = 500;
const PASSIVE_LOADING_SUMMARY = /^(?:loading|interactive|pending-navigation)$/iu;

export class ActivePage {
  private currentTabId: number | undefined;
  private currentUrl: string | undefined;
  private currentUnsupported: UnsupportedPageState | undefined;
  private lastAutomationTab: TabDescriptor | undefined;
  private readonly settledViewWatches = new Map<number, SettledViewWatch>();
  private readonly pendingViewCaptures = new Map<number, Promise<void>>();
  private readonly unsettledTabs = new Set<number>();

  constructor(private readonly deps: ActivePageDeps) {}

  tabId(): number | undefined {
    return this.currentTabId;
  }

  url(): string | undefined {
    return this.currentUrl;
  }

  unsupported(): UnsupportedPageState | undefined {
    return this.currentUnsupported;
  }

  setUnsupported(state: UnsupportedPageState | undefined): void {
    this.currentUnsupported = state;
  }

  setTabId(tabId: number): void {
    this.currentTabId = tabId;
  }

  // A finished runtime action reports the tab and URL it ended on, which is
  // more current than the last tab event the browser sent.
  noteActionResult(tabId: number | undefined, url: string | undefined): void {
    if (tabId !== undefined) this.currentTabId = tabId;
    if (url) this.currentUrl = url;
    if (tabId !== undefined && !unsupportedPageForUrl(url)) {
      recordTabVisitedUrl(tabId, url);
      this.lastAutomationTab = { tabId, ...(url ? { url } : {}) };
    }
  }

  /**
   * Schedules a single non-overlapping follow-up `web-automation.view` capture & push
   * when an action returns an unsettled view (`settled: false`), resolving once
   * `tabs.onUpdated` reports `status === "complete"` or after the follow-up backoff.
   */
  noteUnsettledView(tabId: number): void {
    if (this.deps.gatewayState() !== "connected") return;
    this.unsettledTabs.add(tabId);
    if (this.deps.captureEnvironmentView === undefined) return;
    if (this.lastAutomationTab === undefined) this.lastAutomationTab = { tabId };
    const existing = this.settledViewWatches.get(tabId);
    if (existing) {
      this.scheduleSettledViewPoll(tabId, existing);
      return;
    }
    const watch: SettledViewWatch = {
      timer: undefined,
      followUpUsed: false,
      pendingCompleteHint: false,
      rescheduledForCapture: false
    };
    this.settledViewWatches.set(tabId, watch);
    this.scheduleSettledViewPoll(tabId, watch);
  }

  /**
   * Pushes `client.state_update` when a late settled `EnvironmentView` arrives on
   * a previously unsettled tab (e.g. a timed-out capture or late probe reply),
   * or ensures unsettled tracking is armed without emitting a 0-node stub.
   */
  async noteObservedEnvironmentView(tabId: number, view: EnvironmentView): Promise<void> {
    if (this.deps.gatewayState() !== "connected") return;
    if (unsupportedPageForUrl(view.context?.url)) return;
    const wasUnsettled = this.unsettledTabs.has(tabId) || this.settledViewWatches.has(tabId);
    const promotedQuiet = !view.settled && isQuietPaintedViewCandidate(view);
    const observed = promotedQuiet ? asSettledView(view) : view;
    if (!observed.settled) {
      this.unsettledTabs.add(tabId);
      if (!this.settledViewWatches.has(tabId)) this.noteUnsettledView(tabId);
      return;
    }
    if (!wasUnsettled && !promotedQuiet) return;
    this.clearSettledViewWatch(tabId);
    this.unsettledTabs.delete(tabId);
    if (this.lastAutomationTab === undefined || this.lastAutomationTab.tabId === tabId) {
      this.lastAutomationTab = { tabId, ...(observed.context?.url ? { url: observed.context.url } : {}) };
    }
    const enriched = this.enrichObservedView(tabId, observed);
    await this.deps.send("client.state_update", createWebAutomationEnvironmentViewUpdate(enriched));
  }

  dispose(): void {
    for (const tabId of [...this.settledViewWatches.keys()]) {
      this.clearSettledViewWatch(tabId);
    }
    this.unsettledTabs.clear();
  }

  async refresh(): Promise<void> {
    const tab = await this.deps.activeTab();
    this.currentTabId = tab?.tabId;
    this.currentUrl = tab?.url;
    this.currentUnsupported = unsupportedPageForUrl(tab?.url);
    if (tab !== undefined && !isOwnPageTab(tab) && !unsupportedPageForUrl(tab.url)) {
      this.lastAutomationTab = tab;
    }
    this.deps.emitStatus();
  }

  // FluxIQ's own pages are never reported (`../tab-gate/`): with the panel in
  // front, Core hears of no active tab rather than of the panel's address.
  // When an own panel tab has Chrome focus, keep capturing `web-automation.view`
  // from the live automation tab so page-load `complete` and heartbeats still settle Core.
  async sendBrowserState(completedTabId?: number): Promise<number | undefined> {
    const active = await this.deps.activeTab();
    const tabs = await this.deps.allTabs();
    const reported = active === undefined || isOwnPageTab(active) ? undefined : active;
    if (reported !== undefined && !unsupportedPageForUrl(reported.url)) {
      this.lastAutomationTab = reported;
    }
    await this.deps.send("client.state_update", browserStateFromTabs(reported, tabs, this.deps.recordingState()));
    const viewTarget = this.viewTargetTab(active, reported, tabs);
    if (viewTarget !== undefined && this.deps.captureEnvironmentView !== undefined) {
      if (this.pendingViewCaptures.has(viewTarget.tabId) || this.deps.isEnvironmentViewCapturePending?.(viewTarget.tabId)) {
        const activeWatch = this.settledViewWatches.get(viewTarget.tabId);
        if (completedTabId === viewTarget.tabId && activeWatch) activeWatch.pendingCompleteHint = true;
        return undefined;
      }
      const view = await this.runExclusiveViewCapture(viewTarget.tabId);
      if (view === undefined) {
        this.noteUnsettledView(viewTarget.tabId);
        return undefined;
      }
      const promoted = !view.settled && completedTabId === viewTarget.tabId && isQuietPaintedViewCandidate(view)
        ? asSettledView(view)
        : view;
      if (promoted.settled) {
        this.clearSettledViewWatch(viewTarget.tabId);
        this.unsettledTabs.delete(viewTarget.tabId);
      } else {
        this.noteUnsettledView(viewTarget.tabId);
        if (promoted.nodes.length === 0) return viewTarget.tabId;
      }
      const enriched = this.enrichObservedView(viewTarget.tabId, promoted);
      await this.deps.send("client.state_update", createWebAutomationEnvironmentViewUpdate(enriched));
      return viewTarget.tabId;
    }
    return undefined;
  }

  async handleTabUpdate(tab: chrome.tabs.Tab): Promise<void> {
    const lastActive = this.knownActiveTab();
    const becameActive = Boolean(tab.active && tab.id !== undefined && this.currentTabId !== tab.id);
    if (tab.active && tab.id !== undefined) {
      this.currentTabId = tab.id;
      this.currentUrl = tab.url;
      this.currentUnsupported = unsupportedPageForUrl(tab.url);
      this.deps.emitStatus();
    }
    if (!tab.id) return;
    // The panel's own tab is tracked above -- an action aimed at it is then
    // refused out loud -- but never recorded, attached or reported.
    if (isOwnPageTab(tab)) return;
    if (tab.active || this.lastAutomationTab === undefined || this.lastAutomationTab.tabId === tab.id) {
      this.lastAutomationTab = unsupportedPageForUrl(tab.url) ? undefined : describeActiveTabLike(tab);
    }
    if (!unsupportedPageForUrl(tab.url)) recordTabVisitedUrl(tab.id, tab.url);
    // After the state above, so the evidence captured beside a recorded switch
    // reads the page switched to; before attaching, so the switch is sent ahead
    // of anything that page records.
    await this.deps.noteTabChange(tab, lastActive).catch(() => undefined);
    if (tab.active && this.deps.recordingState() === "recording" && !this.currentUnsupported) {
      await this.deps.attachTabForRecording(tab.id).catch(() => undefined);
      if (becameActive) this.deps.onActivity("tab", "Recording active tab", tab.url ?? `Tab ${tab.id}`);
    }
    if (this.deps.gatewayState() === "connected") {
      await this.deps.send("client.state_update", createWebAutomationStateUpdate({
        activeContextId: String(tab.id),
        contexts: [compactObject({ contextId: String(tab.id), url: tab.url, title: tab.title, status: tab.status }) as JsonObject],
        recording: this.deps.recordingState() === "recording",
        state: createWebAutomationStateFromTabs(describeActiveTabLike(tab), [describeActiveTabLike(tab)], {
          timestamp: Date.now(),
          sourceId: eventSourceId(this.deps.clientId()),
          recording: this.deps.recordingState() === "recording",
          permissions: ["activeTab", "scripting", "storage", "tabs"]
        }) as unknown as JsonObject,
        metadata: { reason: "tab-updated", inputId: WEB_AUTOMATION_INPUT_IDS.browserState }
      }));
      const completedTabId = tab.status === "complete" && this.settledViewWatches.has(tab.id) ? tab.id : undefined;
      const capturedTabId = await this.sendBrowserState(completedTabId);
      if (completedTabId !== undefined && capturedTabId !== completedTabId && this.settledViewWatches.has(completedTabId)) {
        await this.checkSettledView(completedTabId, true);
      }
    }
  }

  handleTabRemoved(tabId: number): Promise<void> {
    this.clearSettledViewWatch(tabId);
    this.unsettledTabs.delete(tabId);
    forgetTabVisitedUrls(tabId);
    forgetTabEnvironmentTargets(tabId);
    if (this.lastAutomationTab?.tabId === tabId) this.lastAutomationTab = undefined;
    return this.deps.noteTabRemoved(tabId, this.knownActiveTab()).catch(() => undefined);
  }

  async select(tabId: number): Promise<void> {
    const tab = await activateTab(tabId);
    if (tab.id !== tabId || unsupportedPageForUrl(tab.url)) {
      throw new Error("The requested automation tab is unavailable or unsupported.");
    }
    await this.deps.updateTab({ ...tab, active: true });
  }

  private viewTargetTab(
    active: TabDescriptor | undefined,
    reported: TabDescriptor | undefined,
    tabs: readonly TabDescriptor[]
  ): TabDescriptor | undefined {
    if (reported !== undefined) {
      return unsupportedPageForUrl(reported.url) ? undefined : reported;
    }
    if (active !== undefined && !isOwnPageTab(active) && !isOwnExtensionPage(active.url)) return undefined;
    const trackedId = this.lastAutomationTab?.tabId;
    if (trackedId !== undefined) {
      const match = tabs.find((tab) => tab.tabId === trackedId && !isOwnPageTab(tab));
      if (match !== undefined) return unsupportedPageForUrl(match.url) ? undefined : match;
      if (this.lastAutomationTab && !unsupportedPageForUrl(this.lastAutomationTab.url)) return this.lastAutomationTab;
    }
    return tabs.find((tab) => !isOwnPageTab(tab) && !unsupportedPageForUrl(tab.url));
  }

  private clearSettledViewWatch(tabId: number): void {
    const watch = this.settledViewWatches.get(tabId);
    if (!watch) return;
    if (watch.timer !== undefined) clearTimeout(watch.timer);
    watch.timer = undefined;
    this.settledViewWatches.delete(tabId);
  }

  private scheduleSettledViewPoll(tabId: number, watch: SettledViewWatch): void {
    if (this.settledViewWatches.get(tabId) !== watch || (watch.followUpUsed && !watch.pendingCompleteHint) || watch.timer !== undefined) return;
    const pollMs = Math.max(1, this.deps.settledViewPollMs ?? DEFAULT_SETTLED_VIEW_POLL_MS);
    const quietMs = this.deps.settledViewQuietMs !== undefined
      ? Math.max(0, this.deps.settledViewQuietMs)
      : Math.min(DEFAULT_SETTLED_VIEW_QUIET_MS, pollMs);
    const delayMs = Math.max(pollMs, quietMs);
    watch.timer = setTimeout(() => {
      watch.timer = undefined;
      const completeHint = watch.pendingCompleteHint;
      watch.pendingCompleteHint = false;
      void this.checkSettledView(tabId, completeHint);
    }, delayMs);
    if (typeof watch.timer === "object" && watch.timer !== null && "unref" in watch.timer) {
      (watch.timer as { unref: () => void }).unref();
    }
  }

  private rescheduleSkippedSettledView(tabId: number, watch: SettledViewWatch, tabCompleteHint: boolean): void {
    if (tabCompleteHint) watch.pendingCompleteHint = true;
    const activeCapture = this.pendingViewCaptures.get(tabId);
    const waitForCapture = activeCapture
      ?? (this.deps.isEnvironmentViewCapturePending?.(tabId) && this.deps.awaitPendingEnvironmentViewCapture
        ? this.deps.awaitPendingEnvironmentViewCapture(tabId)
        : undefined);
    if (waitForCapture) {
      if (watch.rescheduledForCapture) return;
      watch.rescheduledForCapture = true;
      void waitForCapture
        .catch(() => undefined)
        .finally(() => {
          watch.rescheduledForCapture = false;
          if (this.settledViewWatches.get(tabId) !== watch) return;
          if (this.pendingViewCaptures.has(tabId) || this.deps.isEnvironmentViewCapturePending?.(tabId)) {
            this.scheduleSettledViewPoll(tabId, watch);
            return;
          }
          const retryCompleteHint = watch.pendingCompleteHint;
          watch.pendingCompleteHint = false;
          void this.checkSettledView(tabId, retryCompleteHint);
        });
      return;
    }
    this.scheduleSettledViewPoll(tabId, watch);
  }

  private runExclusiveViewCapture(tabId: number): Promise<EnvironmentView | undefined> {
    const capture = this.deps.captureEnvironmentView;
    if (!capture) return Promise.resolve(undefined);
    let capturedView: EnvironmentView | undefined;
    const flight = (async () => {
      try {
        capturedView = await capture(tabId);
      } finally {
        await this.deps.awaitPendingEnvironmentViewCapture?.(tabId).catch(/* best-effort: release settled-view wait once capture finishes */ () => undefined);
      }
    })().finally(() => {
      if (this.pendingViewCaptures.get(tabId) === flight) this.pendingViewCaptures.delete(tabId);
    });
    this.pendingViewCaptures.set(tabId, flight);
    return flight.then(() => capturedView);
  }

  private async checkSettledView(tabId: number, tabCompleteHint: boolean): Promise<void> {
    const watch = this.settledViewWatches.get(tabId);
    if (!watch) return;
    if (this.pendingViewCaptures.has(tabId) || this.deps.isEnvironmentViewCapturePending?.(tabId)) {
      this.rescheduleSkippedSettledView(tabId, watch, tabCompleteHint);
      return;
    }
    if (this.deps.gatewayState() !== "connected" || this.deps.captureEnvironmentView === undefined) {
      this.clearSettledViewWatch(tabId);
      return;
    }
    if (watch.timer !== undefined) {
      clearTimeout(watch.timer);
      watch.timer = undefined;
    }
    try {
      const tabs = await this.deps.allTabs();
      if (this.settledViewWatches.get(tabId) !== watch) return;
      const tabMatch = tabs.find((tab) => tab.tabId === tabId);
      if (tabs.length > 0 && !tabMatch && this.lastAutomationTab?.tabId !== tabId) {
        this.clearSettledViewWatch(tabId);
        return;
      }
      if (tabMatch && (isOwnPageTab(tabMatch) || unsupportedPageForUrl(tabMatch.url))) {
        this.clearSettledViewWatch(tabId);
        return;
      }
      if (this.pendingViewCaptures.has(tabId) || this.deps.isEnvironmentViewCapturePending?.(tabId)) {
        this.rescheduleSkippedSettledView(tabId, watch, tabCompleteHint);
        return;
      }
      if (!tabCompleteHint) watch.followUpUsed = true;
      const view = await this.runExclusiveViewCapture(tabId);
      if (this.settledViewWatches.get(tabId) !== watch) return;
      if (view !== undefined && unsupportedPageForUrl(view.context?.url)) {
        this.clearSettledViewWatch(tabId);
        return;
      }
      const tabComplete = tabCompleteHint || watch.pendingCompleteHint || tabMatch?.status === "complete";
      if (view !== undefined) {
        if (view.settled) {
          this.clearSettledViewWatch(tabId);
          this.unsettledTabs.delete(tabId);
          await this.deps.send("client.state_update", createWebAutomationEnvironmentViewUpdate(this.enrichObservedView(tabId, view)));
          return;
        }
        if (isQuietPaintedViewCandidate(view) && (tabComplete || watch.followUpUsed)) {
          this.clearSettledViewWatch(tabId);
          this.unsettledTabs.delete(tabId);
          await this.deps.send("client.state_update", createWebAutomationEnvironmentViewUpdate(this.enrichObservedView(tabId, asSettledView(view))));
          return;
        }
      }
      if (tabComplete) {
        this.clearSettledViewWatch(tabId);
      }
    } finally {
      if (
        this.settledViewWatches.get(tabId) === watch
        && watch.pendingCompleteHint
        && !this.pendingViewCaptures.has(tabId)
        && !this.deps.isEnvironmentViewCapturePending?.(tabId)
      ) {
        watch.pendingCompleteHint = false;
        void this.checkSettledView(tabId, true);
      }
    }
  }

  private enrichObservedView(tabId: number, view: EnvironmentView): EnvironmentView {
    rememberTabEnvironmentTargets(tabId, view);
    return withTabVisitedContext(tabId, view) ?? view;
  }

  // The page in front, when it is one a recording can be in.
  private knownActiveTab(): KnownActiveTab | undefined {
    return this.currentTabId === undefined || this.currentUnsupported ? undefined : { tabId: this.currentTabId, url: this.currentUrl };
  }
}

function isOwnExtensionPage(url: string | undefined): boolean {
  const getURL = (globalThis as { chrome?: { runtime?: { getURL?: (path: string) => string } } }).chrome?.runtime?.getURL;
  const base = typeof getURL === "function" ? getURL("") : undefined;
  return typeof base === "string" && base.length > 0 && typeof url === "string" && url.startsWith(base);
}

function isQuietPaintedViewCandidate(view: EnvironmentView): boolean {
  if (view.nodes.length === 0) return false;
  const loading = view.context?.loading?.trim();
  return loading === undefined || loading === "" || PASSIVE_LOADING_SUMMARY.test(loading);
}

function asSettledView(view: EnvironmentView): EnvironmentView {
  if (!view.context || !("loading" in view.context)) return { ...view, settled: true };
  const { loading: _loading, ...restContext } = view.context;
  return {
    ...view,
    settled: true,
    ...(Object.keys(restContext).length > 0 ? { context: restContext } : {})
  };
}
