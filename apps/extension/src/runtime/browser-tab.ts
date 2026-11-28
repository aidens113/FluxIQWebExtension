// `web.browser.tab`: open a tab, switch to one, or close one.
//
// A tab action runs in the background worker, not the page: only the worker has
// `chrome.tabs`. Each operation leaves the automation tab pointing where the
// Flow now is, so the content action that follows addresses the tab this action
// selected rather than the one before it.
//
// A recorded switch names its tab by the exact path of its URL, and that tab may
// still be opening when the switch runs -- a link's new tab -- so a switch by
// path waits for it. Closing the tab FluxIQ drives returns to the tab driven
// before it, which is where the person who recorded the close landed.
//
// Its failures come from the domain's closed set, which was written for the
// page path and is reused here rather than grown: a tab this module cannot find
// is `TARGET_NOT_FOUND`, a request it will not act on is `ACTION_REJECTED`, and
// an operation the browser ran and refused is `ACTION_FAILED`. Six codes named
// `web.tab.*` used to say the same things and were in no set, so nothing
// downstream could name them; what each one carried now rides in `expected` and
// `actual`, which is what tells the four in-set collapses apart.

import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { activateTab, closeTab as closeBrowserTab, isOwnPage, isOwnPageTab, openTab as openBrowserTab, ownPageRefusalFor, tabReads, withoutOwnPages } from "../background/tab-gate";
import type {
  BrowserActionCommand,
  BrowserActionResult,
  WebAutomationTabRequest
} from "../shared/protocol";
import {
  navigationUnexpectedFailure,
  workerActionFailedFailure,
  workerActionResult,
  workerBlockedFailure,
  workerTargetNotFoundFailure
} from "./action-results";
import {
  currentAutomationTabId,
  forgetAutomationTab,
  latestOpenAutomationTab,
  readTabUrl,
  setAutomationTab,
  tabIsOpen,
  waitForTabReady
} from "./automation-tab";
import { tabRequestForAction } from "./command-options";
import { fluxiqOpenedTabs } from "./fluxiq-opened-tabs";
import { compareNavigatedUrl } from "./navigation";
import { ownPageRefusedResult } from "./own-page";
import { reportedWait, type ActionProgressPort } from "../shared/action-progress";

import { unsupportedAutomationPageReason } from "./unsupported-page";

/** How long a switch by path waits for its tab to open, when the command names no timeout. */
const DEFAULT_SWITCH_WAIT_MS = 10_000;
/** How often a switch by path looks again for its tab. */
const SWITCH_POLL_MS = 100;

/** The fields of a browser tab a switch matches on, so the choice is testable without a browser. */
export type SwitchableTab = { id?: number | undefined; url?: string | undefined; openerTabId?: number | undefined };

type OpenRequest = Extract<WebAutomationTabRequest, { operation: "open" }>;
type SwitchRequest = Extract<WebAutomationTabRequest, { operation: "switch" }>;
type CloseRequest = Extract<WebAutomationTabRequest, { operation: "close" }>;

/** What the runner hands a tab action: the recording attach, the landing check, and where its waits are told (t1099). */
type TabActionOptions = {
  attachTabForRecording?: ((tabId: number) => Promise<void>) | undefined;
  verifyLanding?: ((tabId: number, requested: string, startedAt: number) => Promise<BrowserActionResult>) | undefined;
  /** Told of the wait for a tab opened or switched to, while it opens and settles. */
  progress?: ActionProgressPort | undefined;
};

export async function runBrowserTabAction(action: BrowserActionCommand, options: TabActionOptions = {}): Promise<BrowserActionResult> {
  const startedAt = Date.now();
  const request = tabRequestForAction(action);
  if (request === undefined) {
    const expected = "operation open, switch, or close";
    return workerActionResult(action, startedAt, {
      status: "failed",
      message: "A tab action needs an operation of open, switch, or close.",
      validation: { status: "failed", expected, actual: "no operation" },
      failure: workerBlockedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_REJECTED, { expected, actual: "no operation" })
    });
  }
  try {
    if (request.operation === "open") return await openTab(action, startedAt, request, options);
    if (request.operation === "switch") return await switchTab(action, startedAt, request, options.progress);
    return await closeTab(action, startedAt, request);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "The browser refused the tab operation.";
    const expected = `tab ${request.operation} to succeed`;
    return workerActionResult(action, startedAt, {
      status: "failed",
      message: detail,
      validation: { status: "failed", expected, actual: detail },
      failure: workerActionFailedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, expected, detail)
    });
  }
}

/**
 * The tab a switch selects: the one with that id; else the most recently opened
 * tab whose URL path is exactly `urlPath`; else the first whose URL contains the
 * pattern. Nothing matches an absent id, path and pattern -- switching to "any
 * tab" would pick an arbitrary one.
 *
 * A path matches exactly because a list page's path is often the start of its
 * detail page's, and a substring would take either. Among tabs at one path the
 * newest wins, which is the one a link has just opened: the browser numbers tabs
 * in the order it creates them.
 *
 * FluxIQ's own pages are never a match (`background/tab-gate/`): the panel is
 * often open beside the run, and a pattern or an id the model chose must not
 * switch the run onto it.
 */
export function selectTabForSwitch<T extends SwitchableTab>(
  tabs: readonly T[],
  request: SwitchMatch
): T | undefined {
  return matchTabForSwitch(withoutOwnPages(tabs), request);
}

/** What a switch names its tab by. */
type SwitchMatch = { tabId?: number | undefined; urlPattern?: string | undefined; urlPath?: string | undefined };

function matchTabForSwitch<T extends SwitchableTab>(tabs: readonly T[], request: SwitchMatch): T | undefined {
  if (request.tabId !== undefined) return tabs.find((tab) => tab.id === request.tabId);
  if (request.urlPath !== undefined) return newestTabAtPath(tabs, request.urlPath);
  const pattern = request.urlPattern?.toLowerCase();
  if (pattern === undefined || pattern === "") return undefined;
  return tabs.find((tab) => (tab.url ?? "").toLowerCase().includes(pattern));
}

function newestTabAtPath<T extends SwitchableTab>(tabs: readonly T[], urlPath: string): T | undefined {
  let newest: T | undefined;
  for (const tab of tabs) {
    if (tab.id === undefined || urlPath === "" || pagePath(tab.url) !== urlPath) continue;
    if (newest === undefined || tab.id > (newest.id ?? Number.NEGATIVE_INFINITY)) newest = tab;
  }
  return newest;
}

// The path of a page FluxIQ can drive. A browser or extension page has none a
// recording could have named.
function pagePath(url: string | undefined): string | undefined {
  if (!url || unsupportedAutomationPageReason(url) !== undefined) return undefined;
  try {
    return new URL(url).pathname;
  } catch {
    return undefined;
  }
}

/**
 * The tab the Flow was on before a switch, which a later close returns to: the
 * page in front, or, when the target is already in front because the browser
 * fronted the tab a link opened, the tab that opened it.
 */
function tabBeforeSwitch(front: SwitchableTab | undefined, target: SwitchableTab): number | undefined {
  if (front?.id !== undefined && front.id !== target.id && pagePath(front.url) !== undefined && !isOwnPageTab(front)) return front.id;
  return target.openerTabId !== undefined && target.openerTabId !== target.id ? target.openerTabId : undefined;
}

// Looks for the switch's tab until it opens. Only a switch by path waits: an id
// names a tab that exists or never will, and a recording never replays a pattern.
// A request that only FluxIQ's own page answers is refused at once, not waited on.
async function findTabForSwitch(request: SwitchRequest, timeoutMs: number | undefined): Promise<chrome.tabs.Tab | "own_page" | undefined> {
  const deadline = Date.now() + (request.urlPath === undefined ? 0 : timeoutMs ?? DEFAULT_SWITCH_WAIT_MS);
  for (;;) {
    const tabs = await tabReads().query({});
    const match = selectTabForSwitch(tabs, request);
    if (match === undefined && matchTabForSwitch(tabs, request) !== undefined) return "own_page";
    if (match !== undefined || Date.now() >= deadline) return match;
    await new Promise((resolve) => setTimeout(resolve, SWITCH_POLL_MS));
  }
}

async function openTab(action: BrowserActionCommand, startedAt: number, request: OpenRequest, options: TabActionOptions): Promise<BrowserActionResult> {
  if (request.url !== undefined && isOwnPage(request.url)) return ownPageRefusedResult(action, startedAt, "a new tab at a page FluxIQ may automate");
  const created = await openBrowserTab({ url: request.url, active: request.active ?? true });
  const tabId = created.id;
  if (tabId === undefined) {
    return workerActionResult(action, startedAt, {
      status: "failed",
      message: "The browser opened a tab without an id.",
      validation: { status: "failed", expected: "a new tab", actual: "a tab with no id" },
      failure: workerActionFailedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, "a new tab", "a tab with no id")
    });
  }
  // A Flow's own tab-open is FluxIQ's tab, so a dry run's reset closes it
  // (`fluxiq-opened-tabs.ts`); the tab driven before it is where it came from.
  fluxiqOpenedTabs.note(tabId, currentAutomationTabId());
  setAutomationTab(tabId);
  if (request.url !== undefined) await reportedWait(options.progress, "page_loading", "new_tab", () => waitForTabReady(tabId));
  const landed = await readTabUrl(tabId);
  if (request.url === undefined) {
    return workerActionResult(action, startedAt, {
      status: "succeeded",
      message: `Opened tab ${tabId}.`,
      validation: { status: "passed", expected: "a new tab", actual: `tab ${tabId} at ${landed ?? "about:blank"}` },
      ...(landed !== undefined ? { url: landed } : {})
    });
  }
  await options.attachTabForRecording?.(tabId);
  if (options.verifyLanding) return await options.verifyLanding(tabId, request.url, startedAt);
  const comparison = compareNavigatedUrl(request.url, landed, false);
  return workerActionResult(action, startedAt, {
    status: comparison.matched ? "succeeded" : "failed",
    message: comparison.matched ? "Tab opened; landing verification is unknown because no evidence reader was supplied." : "Tab opened on an unexpected destination.",
    validation: comparison.matched ? { status: "none", reason: "not-yet-validated" } : { status: "failed", expected: comparison.expected, actual: comparison.actual },
    ...(!comparison.matched ? { failure: navigationUnexpectedFailure(comparison.expected, comparison.actual) } : {}),
    ...(landed !== undefined ? { url: landed } : {})
  });
}

async function switchTab(action: BrowserActionCommand, startedAt: number, request: SwitchRequest, progress: ActionProgressPort | undefined): Promise<BrowserActionResult> {
  const expected = request.tabId !== undefined
    ? `tab ${request.tabId} active`
    : request.urlPath !== undefined
      ? `a tab at path "${request.urlPath}" active`
      : `a tab whose URL contains "${request.urlPattern ?? ""}" active`;
  // A tab still opening, waited for and then let settle, is told as the new tab loading (t1099).
  const found = await reportedWait(progress, "page_loading", "new_tab", () => findTabForSwitch(request, action.timeoutMs));
  if (found === "own_page") return ownPageRefusedResult(action, startedAt, expected);
  const match = found;
  const tabId = match?.id;
  if (match === undefined || tabId === undefined) {
    const actual = "no open tab matched";
    return workerActionResult(action, startedAt, {
      status: "failed",
      message: "No open tab matched the switch request.",
      validation: { status: "failed", expected, actual },
      failure: workerTargetNotFoundFailure(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, expected, actual)
    });
  }
  const [front] = await tabReads().query({ active: true, currentWindow: true });
  const before = tabBeforeSwitch(front, match);
  await activateTab(tabId);
  if (before !== undefined) setAutomationTab(before);
  setAutomationTab(tabId);
  if (match.status !== "complete") await reportedWait(progress, "page_loading", "new_tab", () => waitForTabReady(tabId));
  const landed = await readTabUrl(tabId);
  return workerActionResult(action, startedAt, {
    status: "succeeded",
    message: `Switched to tab ${tabId}.`,
    validation: { status: "passed", expected, actual: `tab ${tabId} at ${landed ?? "(unknown)"}` },
    ...(landed !== undefined ? { url: landed } : {})
  });
}

async function closeTab(action: BrowserActionCommand, startedAt: number, request: CloseRequest): Promise<BrowserActionResult> {
  const tabId = request.tabId ?? currentAutomationTabId();
  if (tabId === undefined) {
    const expected = "a tab to close";
    return workerActionResult(action, startedAt, {
      status: "failed",
      message: "No tab was named and FluxIQ is not driving one.",
      validation: { status: "failed", expected, actual: "no tab named and none open" },
      failure: workerBlockedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_REJECTED, { expected, actual: "no tab named and none open" })
    });
  }
  const refusal = await ownPageRefusalFor(tabId);
  if (refusal !== undefined) return ownPageRefusedResult(action, startedAt, `tab ${tabId} closed`, refusal);
  const closingAutomationTab = tabId === currentAutomationTabId();
  await closeBrowserTab(tabId);
  forgetAutomationTab(tabId);
  fluxiqOpenedTabs.forget(tabId);
  const expected = `tab ${tabId} closed`;
  if (await tabIsOpen(tabId)) {
    const actual = `tab ${tabId} is still open`;
    return workerActionResult(action, startedAt, {
      status: "failed",
      message: `Tab ${tabId} is still open.`,
      validation: { status: "failed", expected, actual },
      failure: workerActionFailedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, expected, actual)
    });
  }
  // The actions after a close run in the tab in front, so FluxIQ fronts the tab
  // it drove before rather than leaving the choice to the browser.
  const returnedTo = closingAutomationTab ? await latestOpenAutomationTab() : undefined;
  if (returnedTo !== undefined) await activateTab(returnedTo);
  const landed = returnedTo === undefined ? undefined : await readTabUrl(returnedTo);
  return workerActionResult(action, startedAt, {
    status: "succeeded",
    message: returnedTo === undefined ? `Closed tab ${tabId}.` : `Closed tab ${tabId} and returned to tab ${returnedTo}.`,
    validation: { status: "passed", expected, actual: returnedTo === undefined ? expected : `${expected}; tab ${returnedTo} active` },
    ...(landed !== undefined ? { url: landed } : {})
  });
}
