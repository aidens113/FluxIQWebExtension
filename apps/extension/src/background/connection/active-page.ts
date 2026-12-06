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
};

export class ActivePage {
  private currentTabId: number | undefined;
  private currentUrl: string | undefined;
  private currentUnsupported: UnsupportedPageState | undefined;
  private lastAutomationTab: TabDescriptor | undefined;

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
      this.lastAutomationTab = { tabId, ...(url ? { url } : {}) };
    }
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
  async sendBrowserState(): Promise<void> {
    const active = await this.deps.activeTab();
    const tabs = await this.deps.allTabs();
    const reported = active === undefined || isOwnPageTab(active) ? undefined : active;
    if (reported !== undefined && !unsupportedPageForUrl(reported.url)) {
      this.lastAutomationTab = reported;
    }
    await this.deps.send("client.state_update", browserStateFromTabs(reported, tabs, this.deps.recordingState()));
    const viewTarget = this.viewTargetTab(active, reported, tabs);
    if (viewTarget !== undefined && this.deps.captureEnvironmentView !== undefined) {
      const view = await this.deps.captureEnvironmentView(viewTarget.tabId);
      if (view !== undefined) {
        await this.deps.send("client.state_update", createWebAutomationEnvironmentViewUpdate(view));
      }
    }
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
      await this.sendBrowserState();
    }
  }

  handleTabRemoved(tabId: number): Promise<void> {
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
    if (active === undefined || (!isOwnPageTab(active) && !isOwnExtensionPage(active.url))) return undefined;
    const trackedId = this.lastAutomationTab?.tabId;
    if (trackedId !== undefined) {
      const match = tabs.find((tab) => tab.tabId === trackedId && !isOwnPageTab(tab));
      if (match !== undefined) return unsupportedPageForUrl(match.url) ? undefined : match;
      if (this.lastAutomationTab && !unsupportedPageForUrl(this.lastAutomationTab.url)) return this.lastAutomationTab;
    }
    return tabs.find((tab) => !isOwnPageTab(tab) && !unsupportedPageForUrl(tab.url));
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
