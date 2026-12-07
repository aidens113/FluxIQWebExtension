import { executeActionMessage, isWebAutomationEnvironmentActionType, WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord, webBrowserApiFailureCode } from "@fluxiq-web-extension/domain/client";
import type { BrowserActionCommand, BrowserActionResult, EnvironmentView } from "../shared/protocol";
import { allTabFrames, ensureContentScript, sendToTab, unreachableFrameReason } from "../background/tabs";
import { paceNavigation, withPagePace, withPaceNote, type OriginPace } from "../background/page-pace";
import { isOwnPage, OwnPageRefusal, ownPageRefusalFor } from "../background/tab-gate";
import { trackActionDelivery, type ActionDelivery } from "./page-delivery";
import {
  workerActionFailedFailure,
  workerActionResult,
  workerBlockedFailure
} from "./action-results";
import {
  currentAutomationTabId,
  latestOpenAutomationTab,
  noteSnapshotReadiness,
  readTabUrl,
  readyFromSnapshot,
  resolveAutomationTab,
  setAutomationTab,
  waitForTabReady
} from "./automation-tab";
import { keptLooks, type LookReuseAccess } from "./look-reuse";
import { tabNavigationEpochs } from "./navigation-events";
import { runBrowserDownloadAction } from "./browser-download";
import { runBrowserTabAction } from "./browser-tab";
import { NAVIGATION_END_TIMEOUT_MS, pressJudgedByLanding, sendClickCheckingLanding } from "./click-landing";
import { watchActMark } from "./act-mark";
import { closesOpenedTabs, frameIdForAction, frameUrlPathForAction, opensNewTab, tabIdForAction, tabRequestForAction } from "./command-options";
import { fluxiqOpenedTabs } from "./fluxiq-opened-tabs";
import { waitForFrameChoice } from "./frame-address";
import { listKeyContinuation } from "./list-continuation";
import { sendNextPageAcrossDocuments } from "./next-page-continuation";
import { readLandedPage } from "./landed-challenge";
import { checkWaitBudgetMs, type LandedTabAccess } from "./landed-check-wait";
import { lookAcrossFrames, prepareFrameSnapshots, type MergeFrameSnapshots } from "./look-across-frames";
import { judgeLookCheck } from "./look-check";
import { metNavigatingPage } from "./navigating-page";
import { attachSettledNavigationView, backTargetTab, finalizeNavigationView, navigationAddress, navigationTargetTab, recordTabVisitedUrl, runBackAction, verifyNavigationLanding } from "./navigation";
import { unsupportedAutomationPageReason } from "./unsupported-page";
import { ownPageRefusedResult } from "./own-page";
import { parsedUrl } from "../shared/parsed-url";
import { reportedWait, type ActionProgressPort } from "../shared/action-progress";
import type { ContentDatasetCaptureContext } from "../shared/dataset-capture";

export type BrowserActionRunRequest = {
  /** Private writer authorization delivered beside the action to its addressed document only. */
  datasetCapture?: ContentDatasetCaptureContext;
  action: BrowserActionCommand;
  activeTabId?: number;
  unsupportedPageReason?: string;
  /** The origins of FluxIQ's own pages, which a navigation never takes over (`navigation/target.ts`). */
  ownOrigins?: readonly string[];
  /**
   * The page-load pace a navigation and a paginated list read consult before
   * each page they load (`background/page-pace/`). Absent, nothing is paced:
   * the connection's commands carry the worker's one pace
   * (`command-router.ts`), and a caller that sends none -- a unit test, the
   * extraction preview -- loads as it always did.
   */
  pace?: OriginPace | undefined;
  attachTabForRecording(tabId: number): Promise<void>;
  /**
   * Every frame of the tab merged around the top frame's snapshot, which a look
   * that names no frame answers with (`look-across-frames.ts`). Absent, the
   * look is the top frame's alone.
   */
  mergeFrameSnapshots?: MergeFrameSnapshots;
  /**
   * Told the tab and frame the action is about to be sent to, and awaited
   * before it is: the in-flight record then names where a command the worker
   * loses was going (`background/connection/in-flight/`, plan B3).
   */
  noteDispatch?(tabId: number, frameId: number): Promise<void>;
  /**
   * The command came under a host lease (automation-project-agents plan). The
   * lease grants the automation tab, so a command that names no tab runs there,
   * not on the tab in front, which may be a person's own; with no automation
   * tab open yet it runs where an unleased command would. A named tab still wins.
   */
  leased?: boolean;
  /**
   * Where the command's waits are told (t1099, `client.action_progress`): the
   * page loading, a new tab settling, the site's pace. Absent, they run untold.
   */
  progress?: ActionProgressPort | undefined;
  /** Captures a fresh merged `EnvironmentView` across frames for `web-automation.*` worker and child-frame actions. */
  captureEnvironmentView?: ((tabId: number) => Promise<EnvironmentView | undefined>) | undefined;
  /** Waits for an unhydrated SPA navigation shell to finish rendering (`navigation/settle-view.ts`). */
  waitForSpaHydration?: ((tabId: number, withinMs: number) => Promise<boolean>) | undefined;
  /** Called when an action result ships an unsettled (`settled: false`) or missing `EnvironmentView` so the worker can push a settled follow-up. */
  onUnsettledView?: ((tabId: number, view?: EnvironmentView) => void) | undefined;
};

export type BrowserActionRunResult = {
  result: BrowserActionResult;
  tabId?: number;
  frameId?: number;
};

/** The id the browser always gives a tab's main frame; every child frame has a positive one. */
const TOP_FRAME_ID = 0;

/** How a landing's robot check is read and waited out: the runner's own sender and settling wait. */
const LANDED_TAB_ACCESS: LandedTabAccess = { send: sendToTab, settle: waitForTabReady };

/** How a kept look is vouched for: every frame's change mark, and the tab's navigation epoch (`look-reuse/`). */
const LOOK_REUSE_ACCESS: LookReuseAccess = { frames: allTabFrames, send: (tabId, message, frameId) => sendToTab(tabId, message, frameId), epoch: (tabId) => tabNavigationEpochs.of(tabId) };

export async function runBrowserActionCommand(request: BrowserActionRunRequest): Promise<BrowserActionRunResult> {
  listKeyContinuation.noteBefore(tabIdForAction(request.action) ?? currentAutomationTabId(), request.action);
  const runResult = await executeBrowserActionCommand(request);
  const continuedResult = listKeyContinuation.applyAfter(runResult.tabId, request.action, runResult.result);
  const normalized = continuedResult === runResult.result ? runResult : { ...runResult, result: continuedResult };
  if (normalized.tabId !== undefined && shouldArmUnsettledView(request.action, normalized.result)) {
    request.onUnsettledView?.(normalized.tabId, normalized.result.view);
  }
  return normalized;
}

export function shouldArmUnsettledView(action: BrowserActionCommand, result: BrowserActionResult): boolean {
  if (result.view !== undefined) return result.view.settled === false;
  if (!isWebAutomationEnvironmentActionType(action.actionType)) return false;
  return action.actionType !== "web-automation.read" && action.actionType !== "web-automation.read_list";
}

async function executeBrowserActionCommand(request: BrowserActionRunRequest): Promise<BrowserActionRunResult> {
  let action = request.action;

  // Tab and download act on the browser, not on a document. They run before any
  // tab is resolved -- so opening a tab does not first create an automation tab
  // to open it from -- and the page guard, which is about the document an
  // action needs, does not apply to them.
  if (action.actionType === "web.browser.tab" || action.actionType === "web-automation.tab") {
    // Opening, closing or switching tabs is no read: no kept look stands past it.
    keptLooks.forget(undefined);
    let result = await runBrowserTabAction(action, { attachTabForRecording: request.attachTabForRecording, progress: request.progress, verifyLanding: (tabId, url, startedAt) => verifyNavigationLanding(action, startedAt, tabId, url, { opened: true, reloaded: false }, { frames: allTabFrames, send: sendToTab }, request.pace) });
    const selected = currentAutomationTabId();
    const operation = tabRequestForAction(action);
    const attachedForLanding = operation?.operation === "open" && operation.url !== undefined;
    if (result.status === "succeeded" && selected !== undefined && !attachedForLanding) await request.attachTabForRecording(selected);
    if (action.actionType === "web-automation.tab" && result.status === "succeeded") result = await attachEnvironmentView(result, selected, request);
    return withTarget(result, selected, undefined);
  }
  if (action.actionType === "web.browser.download" || action.actionType === "web-automation.download") {
    keptLooks.forget(undefined);
    if (action.actionType === "web-automation.download") return await runEnvironmentDownloadAction(action, request);
    return withTarget(await runBrowserDownloadAction(action), currentAutomationTabId(), undefined);
  }

  const startedAt = Date.now();
  const isNavigateType = action.actionType === "web.browser.navigate" || action.actionType === "web-automation.navigate";
  if (isNavigateType && !hasNavigationValue(action.url)) {
    return withTarget(navigateWithoutValueFailure(action, startedAt), currentAutomationTabId(), undefined);
  }
  // Resolved before the pace, the tab request and the landing check, so all
  // three see the address the tab is actually driven to.
  if (isNavigateType && typeof action.url === "string") {
    const address = navigationAddress(action.url, { pages: await navigationBasePages(action, request), ownOrigins: request.ownOrigins ?? [], extensionUrl: extensionBaseUrl() });
    if ("refused" in address) return withTarget(navigationAddressFailure(action, startedAt, address.refused), currentAutomationTabId(), undefined);
    // FluxIQ's own pages are never driven to (`background/tab-gate/`).
    if (isOwnPage(address.url)) return withTarget(ownPageRefusedResult(action, startedAt, `a page FluxIQ may automate at "${address.url}"`), currentAutomationTabId(), undefined);
    action = { ...action, url: address.url };
  }
  const isNavigation = isNavigateType && Boolean(action.url);
  // Booked and waited out before the tab is driven, since driving it is the load.
  const navigationPace = isNavigation && action.url && request.pace ? await paceNavigation(request.pace, action.url, undefined, request.progress) : undefined;
  // The resolution drives the tab when the action is a navigation, and reports
  // what that drive did: the only evidence there is that the navigation was
  // any work at all.
  // A dry run's reset first closes the tabs FluxIQ opened, and drives the tab
  // they were opened from when one of them was in front (`fluxiq-opened-tabs.ts`).
  const runOn = isNavigation && closesOpenedTabs(action) ? await afterClosingOpenedTabs(request) : request;
  const drivenBefore = currentAutomationTabId();
  const tabRequest = await tabRequestFor(action, runOn, isNavigation);
  // The tab the action would run in is checked before anything reaches it --
  // before it is fronted, driven or sent to -- whether the command named it, a
  // lease granted it or it is simply the page in front. FluxIQ's own page is
  // refused out loud, never swapped for another tab (`background/tab-gate/`).
  const named = tabRequest?.requestedTabId === undefined ? undefined : await ownPageRefusalFor(tabRequest.requestedTabId);
  if (named !== undefined) return withTarget(ownPageRefusedResult(action, startedAt, "a tab FluxIQ may automate", named), undefined, undefined);
  let resolved: Awaited<ReturnType<typeof resolveAutomationTab>>;
  try {
    resolved = await resolveAutomationTab(tabRequest);
  } catch (error) {
    if (error instanceof OwnPageRefusal) return withTarget(ownPageRefusedResult(action, startedAt, "a tab FluxIQ may automate", error), undefined, undefined);
    throw error;
  }
  const { tabId, drive } = resolved;
  const reached = await ownPageRefusalFor(tabId);
  if (reached !== undefined) return withTarget(ownPageRefusedResult(action, startedAt, "a tab FluxIQ may automate", reached), undefined, undefined);
  // Anything but a read sent to the tab ends its kept look: the look after an act is always a fresh capture (`look-reuse/`).
  keptLooks.forget(tabId, action);
  // A Flow's new-tab navigate opened this tab, so it is FluxIQ's to close.
  if (tabRequest?.forceNew === true && drive?.opened === true) fluxiqOpenedTabs.note(tabId, drivenBefore);
  const frameId = frameIdForAction(action);

  if (action.actionType === "web-automation.back") {
    setAutomationTab(tabId);
    await request.attachTabForRecording(tabId);
    let backResult = await runBackAction(action, startedAt, tabId, { frames: allTabFrames, send: sendToTab, progress: request.progress }, NAVIGATION_END_TIMEOUT_MS);
    if (backResult.status === "succeeded") {
      await ensureContentScript(tabId).catch(/* best-effort: content script may already exist on the landed page */ () => undefined);
      backResult = await attachSettledNavigationView(backResult, tabId, request, checkWaitBudgetMs(action, startedAt));
    }
    return withTarget(backResult, tabId, TOP_FRAME_ID);
  }

  const unsupportedReason = await unsupportedPageReasonFor(action, request, tabId, isNavigation);
  if (unsupportedReason !== undefined && isMutatingAction(action.actionType)) {
    return withTarget(unsupportedPageFailure(action, startedAt, unsupportedReason), tabId, frameId);
  }

  if (isNavigation && action.url) {
    setAutomationTab(tabId);
    await request.attachTabForRecording(tabId);
    let result = await verifyNavigationLanding(action, startedAt, tabId, action.url, drive, { frames: allTabFrames, send: sendToTab }, request.pace);
    if (navigationPace) result = withPaceNote(result, navigationPace);
    if (result.url) recordTabVisitedUrl(tabId, result.url);
    if (action.actionType === "web-automation.navigate") {
      if (result.failure?.category === "user_intervention_required") result = { ...result, personNeeded: true };
      if (result.status === "succeeded") {
        result = await attachSettledNavigationView(result, tabId, request, checkWaitBudgetMs(action, startedAt));
      }
    }
    return withTarget(result, tabId, frameId);
  }

  // Ready at once while the last look's document stands and nothing has navigated the tab since (task speed S3).
  // Wait actions (`wait_for_text`, `wait_for_selector`) intentionally inspect loading/rendering pages and must not stall on `waitForTabReady`.
  if (!isWaitAction(action.actionType) && !await readyFromSnapshot(tabId)) await reportedWait(request.progress, "page_loading", "loading", () => waitForTabReady(tabId));
  await request.attachTabForRecording(tabId);
  const addressed = frameId !== undefined || frameUrlPathForAction(action) !== undefined;
  // A whole-tab look a build or a Flow takes (`checkWaitMs`, `domain/src/actions/check-wait.ts`)
  // meets a robot check as an action does (`look-check/`): one that clears by itself is waited
  // out, and one still standing is the person's. Judged before a kept look can answer for the
  // page, since a look taken without the allowance keeps a check page as a page.
  const lookCheck = action.actionType === "web.dom.capture_snapshot" && action.checkWaitMs !== undefined && !addressed
    ? await judgeLookCheck(action, tabId, startedAt, LANDED_TAB_ACCESS)
    : undefined;
  if (lookCheck?.kind === "check_standing") return withTarget(lookCheck.result, tabId, TOP_FRAME_ID);
  const runOnPage = async (): Promise<BrowserActionRunResult> => {
    // A throw is reported by the command router as the browser worded it; one
    // whose action never reached the page also says nothing was done
    // (`page-delivery.ts`), so Core may make it again.
    const frameMerge = await prepareFrameSnapshots(action, tabId, addressed, startedAt, request.mergeFrameSnapshots);
    const epochBefore = tabNavigationEpochs.of(tabId);
    const documentBefore = tabNavigationEpochs.documentOf(tabId);
    const delivery = trackActionDelivery(sendToTab);
    let inFrame: BrowserActionRunResult;
    try {
      inFrame = await runActionInFrame(action, startedAt, tabId, frameId, request.pace, delivery, request.noteDispatch, request.progress, request.datasetCapture);
    } catch (error) {
      // The document the command reached refused it as FluxIQ's own page
      // (`content/own-document/`): nothing was done there, and it is said as the refusal it is.
      if (error instanceof OwnPageRefusal) return withTarget(ownPageRefusedResult(action, startedAt, "a tab FluxIQ may automate", error), undefined, undefined);
      if (delivery.mayHaveReachedPage()) throw error;
      return withTarget(undeliveredActionFailure(action, error), tabId, frameId);
    }
    const lookedUp = await lookAcrossFrames(action, inFrame, addressed, startedAt, frameMerge);
    const resolvedTabId = lookedUp.tabId ?? tabId;
    const navigated = lookedUp.result.status === "succeeded" && (
      tabNavigationEpochs.documentOf(resolvedTabId) !== documentBefore
      || tabNavigationEpochs.of(resolvedTabId) !== epochBefore
      || lookedUp.result.navigation?.began === true
    );
    if (needsMergedEnvironmentView(action, lookedUp, navigated)) {
      if (navigated) {
        if (lookedUp.result.url) recordTabVisitedUrl(resolvedTabId, lookedUp.result.url);
        await reportedWait(request.progress, "page_loading", "loading", () => waitForTabReady(resolvedTabId));
        await ensureContentScript(resolvedTabId).catch(/* best-effort: content script may already exist on the landed page */ () => undefined);
      }
      const merged = await attachEnvironmentView(lookedUp.result, resolvedTabId, request, true);
      return { ...lookedUp, result: merged };
    }
    return lookedUp.result.view
      ? { ...lookedUp, result: { ...lookedUp.result, view: finalizeNavigationView(resolvedTabId, lookedUp.result.view) } }
      : lookedUp;
  };
  // A whole-tab look the page has not moved since the last one is that look (task speed S4, `look-reuse/`).
  let taken: BrowserActionRunResult | undefined;
  const looked = await keptLooks.look(tabId, action, addressed, LOOK_REUSE_ACCESS, async () => (taken = await runOnPage()).result);
  const answered = taken !== undefined && !looked.reused ? taken : withTarget(looked.result, tabId, TOP_FRAME_ID);
  // The wait is this look's alone, so it goes on the result after the look is kept, never into it.
  const run = lookCheck?.kind === "check_cleared" && answered.result.status === "succeeded" ? { ...answered, result: { ...answered.result, checkWait: lookCheck.checkWait } } : answered;
  if (action.actionType === "web.dom.capture_snapshot" && run.result.status === "succeeded" && isSettledSnapshot(run.result)) {
    await noteSnapshotReadiness(tabId, run.result.snapshot?.url ?? await readTabUrl(tabId));
  }
  return run;
}

/**
 * The failed result for an action that threw before or while it ran.
 *
 * **The code is read off the browser's own message where the browser named a
 * cause**, and only falls back to ACTION_FAILED where it named none. Every
 * worker-side throw used to land on ACTION_FAILED, which the code table declares
 * retryable, so a fault no retry can clear got a full ladder: on 2026-09-25 a
 * manifest-permission refusal was retried at 250 ms and 1000 ms and then ended
 * the run (`domain/src/runtime/failure/browser-api.ts` carries the measurement
 * and the phrases, and says why reading this one message is acceptable when this
 * repository otherwise decides nothing from prose).
 */
export function browserActionFailure(action: BrowserActionCommand, message: string): BrowserActionResult {
  const expected = "the action to run";
  const code = webBrowserApiFailureCode(message) ?? "web.action.failed";
  return workerActionResult(action, Date.now(), {
    status: "failed",
    message,
    validation: { status: "failed", expected, actual: message },
    failure: workerActionFailedFailure(code, expected, message)
  });
}

/**
 * The failed result for an action whose command never reached the page: the
 * browser refused every send before delivery, or none was made. It is
 * `browserActionFailure`'s record plus the one fact only this side knows, that
 * the act did not happen (`effect: "unacted"`), which the domain carries to
 * Core for every action (`domain/src/runtime/adapter.ts`). Without it a press
 * met by "Receiving end does not exist" -- a page whose content script was not
 * in yet -- ended uncertain and was never made again (t359's report).
 */
function undeliveredActionFailure(action: BrowserActionCommand, error: unknown): BrowserActionResult {
  const result = browserActionFailure(action, error instanceof Error ? error.message : "Runtime action failed.");
  return result.failure === undefined ? result : { ...result, failure: { ...result.failure, effect: "unacted" } };
}

/**
 * Which tab the action runs in. A navigation that asked for a new tab gets one
 * and one that named a tab drives it; otherwise it drives the page every other
 * action runs on, when that is a page it may take over (`navigation/target.ts`),
 * and only failing that the automation tab, or a new one. Before Phase 1.2 step
 * 4 it always opened a new tab, abandoning the page the Flow had reached; until
 * P17 it preferred the automation tab even over the page in front, so the first
 * navigation of a run opened a tab no later action or observation looked at.
 */
async function tabRequestFor(
  action: BrowserActionCommand,
  request: BrowserActionRunRequest,
  isNavigation: boolean
): Promise<Parameters<typeof resolveAutomationTab>[0]> {
  // A tab driven or opened for the action tells its wait to settle (t1099).
  const tabRequest: Parameters<typeof resolveAutomationTab>[0] = { active: true, progress: request.progress };
  const namedTabId = tabIdForAction(action);
  if (isNavigation && action.url) {
    tabRequest.initialUrl = action.url;
    // Asked only before a tab already at the URL would be reloaded: a robot
    // check there is waited out or handed over, never reloaded.
    tabRequest.holdsRobotCheck = async (tabId) => (await readLandedPage(tabId, sendToTab)).kind === "robot_check";
    if (opensNewTab(action)) tabRequest.forceNew = true;
    else if (namedTabId !== undefined) tabRequest.requestedTabId = namedTabId;
    else {
      const target = await leasedTab(request) ?? await navigationTargetTab(request.activeTabId, request.ownOrigins ?? []);
      if (target !== undefined) tabRequest.requestedTabId = target;
    }
    return tabRequest;
  }
  const target = namedTabId
    ?? await leasedTab(request)
    ?? (action.actionType === "web-automation.back"
      ? await backTargetTab(request.activeTabId, request.ownOrigins ?? [], latestOpenAutomationTab)
      : request.activeTabId);
  if (target !== undefined) tabRequest.requestedTabId = target;
  return tabRequest;
}

/** The automation tab a leased command runs on, when one is open; nothing for an unleased command. */
async function leasedTab(request: BrowserActionRunRequest): Promise<number | undefined> {
  return request.leased === true ? await latestOpenAutomationTab() : undefined;
}

/**
 * The request a reset runs on once the tabs FluxIQ opened are closed. The
 * command router read the tab in front before the action ran, and that was
 * usually the last click's item tab, now closed: the reset then drives the tab
 * that tab was opened from, else the tab driven before it. A tab in front that
 * was not closed -- a person's own -- is driven as before.
 */
async function afterClosingOpenedTabs(request: BrowserActionRunRequest): Promise<BrowserActionRunRequest> {
  const { closed, returnTo } = await fluxiqOpenedTabs.closeAll();
  if (request.activeTabId === undefined || !closed.includes(request.activeTabId)) return request;
  const instead = returnTo ?? await latestOpenAutomationTab();
  const runOn: BrowserActionRunRequest = { ...request };
  if (instead === undefined) delete runOn.activeTabId;
  else runOn.activeTabId = instead;
  return runOn;
}

/**
 * A navigation is judged by where it is going; every other action by the page
 * it would run on, read from the tab itself rather than from the connection's
 * last observation, so a stale or missing observation cannot let an action
 * through to a page that can never answer it.
 */
async function unsupportedPageReasonFor(
  action: BrowserActionCommand,
  request: BrowserActionRunRequest,
  tabId: number,
  isNavigation: boolean
): Promise<string | undefined> {
  if (isNavigation) return unsupportedAutomationPageReason(action.url);
  const ownReason = unsupportedAutomationPageReason(await readTabUrl(tabId));
  // The connection's reason is about the tab in front; a leased command that
  // runs on another tab is judged by that tab alone.
  if (request.leased === true && tabId !== request.activeTabId) return ownReason;
  return ownReason ?? request.unsupportedPageReason;
}

/** Where the tab ended up and what putting it there did: everything the navigate's post-condition is judged on. */
/**
 * The page cannot be automated at all -- a `chrome://` page, an extension page,
 * a web store. `ACTION_REJECTED` is the set's member for a refusal, and the
 * page itself is what is refused: `UNSUPPORTED_TYPE` names an action type the
 * client will not run, which is not this. The reason travels in `actual`, where
 * the code `web.page.unsupported` used to carry it and no consumer could name
 * it, because it was in no set.
 */
/** Whether a navigate has somewhere to go: a `url` that is text with something in it. */
function hasNavigationValue(url: unknown): boolean {
  return typeof url === "string" && url.trim() !== "";
}

/**
 * A navigate that arrived with no `url` value, answered here and never sent
 * to the page (t640).
 *
 * It used to fall through: with no url it was not a navigation, so it was sent
 * to the content script, which has no navigate verb and answered
 * `web.action.unsupported_type` -- said in a trial as "A permission or policy
 * refused the step" (`run-mv9q50ui`, RC3). The domain's navigate node refuses
 * the same step before dispatch (`domain/src/output-nodes/native-runtime.ts`);
 * this is the same record for a command that reaches the runner another way:
 * INVALID_PARAMETER with `actual` led by the closed words `no value: url`,
 * which the domain reads into the reason `parameter_has_no_value`
 * (`domain/src/runtime/llm-evidence/action-failure/refusal.ts`). No value and
 * no page is quoted. Chrome/Edge and Firefox share this path.
 */
function navigateWithoutValueFailure(action: BrowserActionCommand, startedAt: number): BrowserActionResult {
  const expected = "url to hold where to go when the step runs";
  const actual = "no value: url had no value when the step ran; the value it reads was empty, so nothing was sent to the browser";
  return workerActionResult(action, startedAt, {
    status: "failed",
    message: "The navigate step had no value for its url when it ran, so nothing was sent to the browser.",
    validation: { status: "failed", expected, actual },
    failure: workerBlockedFailure(WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, { expected, actual })
  });
}

/**
 * The pages a relative navigation address may be resolved against, most
 * specific first: the tab the action names, the leased automation tab, the tab
 * in front, then the tab last driven (`navigation/address.ts` takes the first
 * web page). Read only for an address that does not parse on its own, so an
 * absolute navigation reads no tab it did not read before.
 */
async function navigationBasePages(action: BrowserActionCommand, request: BrowserActionRunRequest): Promise<Array<string | undefined>> {
  if (typeof action.url !== "string" || parsedUrl(action.url.trim()) !== undefined) return [];
  const tabIds = [tabIdForAction(action), await leasedTab(request), request.activeTabId, currentAutomationTabId()];
  const pages: Array<string | undefined> = [];
  for (const tabId of new Set(tabIds)) {
    if (tabId !== undefined) pages.push(await readTabUrl(tabId));
  }
  return pages;
}

/** The extension's own base address; undefined where the runtime cannot say (a unit test's stub). */
function extensionBaseUrl(): string | undefined {
  const getURL = (globalThis as { chrome?: { runtime?: { getURL?: (path: string) => string } } }).chrome?.runtime?.getURL;
  return typeof getURL === "function" ? getURL("") : undefined;
}

/**
 * A navigate whose address cannot be driven to: relative with no web page to
 * resolve it against, or the extension's own address (F7). INVALID_PARAMETER,
 * like a navigate with no url, and answered before anything is sent: left to the
 * browser, a relative address lands on a missing extension file whose refusal
 * read as a permission (`web.browser.permission_denied`), which it never was.
 */
function navigationAddressFailure(action: BrowserActionCommand, startedAt: number, actual: string): BrowserActionResult {
  const expected = "url to be a web address, or a path on the web page the Flow is on";
  return workerActionResult(action, startedAt, {
    status: "failed",
    message: `The navigate step's url could not be driven to: ${actual}.`,
    validation: { status: "failed", expected, actual },
    failure: workerBlockedFailure(WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, { expected, actual })
  });
}

function unsupportedPageFailure(action: BrowserActionCommand, startedAt: number, reason: string): BrowserActionResult {
  const expected = "a page the extension can automate";
  return workerActionResult(action, startedAt, {
    status: "failed",
    message: reason,
    validation: { status: "failed", expected, actual: reason },
    failure: workerBlockedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_REJECTED, { expected, actual: reason })
  });
}

/**
 * Delivers the action to the frame it is addressed to, or reports why that
 * frame could not be reached.
 *
 * The address travels twice, because the two carriers answer different
 * questions. `chrome.tabs.sendMessage`'s `frameId` option is what makes the
 * message arrive at one frame instead of every frame in the tab. The `frameId`
 * in the message body is what lets the receiving frame confirm it is the
 * addressee (`content/message-handler.ts`), which matters because the runtime
 * is not the only sender: `packages/test-runner` broadcasts `executeAction` to
 * a whole tab, and there the option does not exist. `topFrameOnly` stays for
 * the same reason -- it is the older half of that contract, and those senders
 * still send it.
 *
 * An action that names no frame runs in the top frame, which is the frame a
 * Flow means when it says nothing. The look is the exception to what it
 * *reports*: it runs in the top frame and then takes in every frame of the tab
 * (`look-across-frames.ts`). A click is also judged by where its tab
 * landed: a robot check that does not clear by itself, or a page the server
 * refused, fails it, and a page refused for coming too fast is told to the
 * pace and the tab taken back to where the click was pressed
 * (`click-landing.ts`).
 *
 * A child frame is checked twice before anything is sent: that the tab still
 * has it, and that something in it is listening. The second check is not
 * redundant. `attachTabForRecording` has already run `ensureContentScript` for
 * the top frame, and an extension reload or update leaves every other
 * already-loaded frame without a script while the frames themselves survive --
 * so a frame that exists can still answer nothing, and a command sent to it is
 * neither refused nor answered. Core does stop waiting -- on a Flow action once
 * its node's timeout and Core's answer margin have passed, and on a command sent
 * with no timeout after the gateway's default -- but it can then say only that
 * the client never answered, while the command still hangs here, which is worse
 * than any failure these checks can report.
 *
 * Before either check, a child frame the action also names by its document's
 * path is found by that path (`frame-address.ts`), and the recorded id only
 * breaks a tie: Chrome renumbers a frame when it navigates, and a Flow reloads
 * its start page before it runs. A path no child frame is at yet is waited for,
 * within the command's timeout, since a reloaded page creates its frames after
 * it settles. The frame found is the one checked, addressed and reported. An
 * action with no path lists no frames here and runs as before.
 */
async function runActionInFrame(
  action: BrowserActionCommand,
  startedAt: number,
  tabId: number,
  recordedFrameId: number | undefined,
  pace: OriginPace | undefined,
  delivery: ActionDelivery,
  noteDispatch: BrowserActionRunRequest["noteDispatch"],
  progress: ActionProgressPort | undefined,
  datasetCapture: ContentDatasetCaptureContext | undefined
): Promise<BrowserActionRunResult> {
  const choice = await waitForFrameChoice(
    { listFrames: () => allTabFrames(tabId), now: () => Date.now(), sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) },
    { recordedFrameId, urlPath: frameUrlPathForAction(action), timeoutMs: action.timeoutMs, startedAt }
  );
  if ("refused" in choice) {
    return withTarget(workerActionResult(action, startedAt, choice.refused), tabId, recordedFrameId);
  }
  const frameId = choice.frameId;
  const targetFrameId = frameId ?? TOP_FRAME_ID;
  if (targetFrameId !== TOP_FRAME_ID) {
    const absent = await absentFrameReason(tabId, targetFrameId);
    if (absent !== undefined) {
      return withTarget(missingFrameFailure(action, startedAt, targetFrameId, absent), tabId, targetFrameId);
    }
    const unreachable = await unreachableFrameReason(tabId, targetFrameId);
    if (unreachable !== undefined) {
      return withTarget(unreachableFrameFailure(action, startedAt, targetFrameId, unreachable), tabId, targetFrameId);
    }
  }
  // A press judged by its landing carries a token its page sends back just before it acts, so a reply lost to a
  // page that went by itself is not taken for the press (t968, `act-mark/`).
  const mark = pressJudgedByLanding(action, targetFrameId) ? watchActMark(tabId, targetFrameId) : undefined;
  const message: Record<string, unknown> = mark ? { ...executeActionMessage(action, frameId), actMark: mark.token } : executeActionMessage(action, frameId);
  if (datasetCapture !== undefined) message.datasetCapture = datasetCapture;
  const send = () => sendAction(action, tabId, message, targetFrameId, pace, delivery, progress);
  // The last moment before the page can act: the in-flight record names where it went.
  await noteDispatch?.(tabId, targetFrameId);
  const drivenBefore = currentAutomationTabId();
  // A check or a choice in the top frame whose reply is lost to its own
  // navigation is judged by the state it asked for, read on the new document.
  let result: BrowserActionResult;
  try {
    result = await sendClickCheckingLanding(action, tabId, send, { send: LANDED_TAB_ACCESS.send, settle: LANDED_TAB_ACCESS.settle, progress }, pace, targetFrameId, mark);
  } finally {
    mark?.stop();
  }
  // A click that opened its page in a tab of its own made that tab the one the
  // run drives (`click-landing.ts`), and the result names it, top frame.
  const drivenAfter = currentAutomationTabId();
  if (drivenAfter !== undefined && drivenAfter !== drivenBefore && drivenAfter !== tabId) return withTarget(result, drivenAfter, undefined);
  return withTarget(result, tabId, targetFrameId);
}

/**
 * The actions sent once more when their first send met a navigating page:
 * those that only read it, so a second send cannot act twice.
 *
 * `web.dom.capture_snapshot` is here beside the assert because it is the look
 * the domain takes straight after every action it runs for a Flow build. A
 * click whose page saves and then reloads -- bigbox's "Set as my store"
 * (`run-muncqlr0-3348202b`) -- can take the old document away while that look
 * is in it, and a failed look is read by the domain as a page it could not
 * read rather than as the page the click produced.
 */
const RESENT_ACROSS_NAVIGATION: ReadonlySet<string> = new Set([
  "web.dom.assert",
  "web.dom.capture_snapshot",
  "web.dom.wait_for_text",
  "web-automation.read",
  "web-automation.read_list",
  "web-automation.wait_for_text"
]);

/**
 * Sends the action, and a read-only one (`RESENT_ACROSS_NAVIGATION`) once more
 * when the first send met a page that was navigating: `waitForTabReady` wants
 * only a second of URL stability, so a navigation a click started late can
 * take the old document away under the assert or the look, which the router
 * would report as a false `web.action.failed`. Only a read is re-sent: a click
 * or a type may already have acted before the channel closed, and sending it
 * again would act twice. A second refusal is reported as the first would be.
 *
 * A read extracts the current page without checkpoint transport. Next page
 * alone can load another document, which is asked, from the mark the page
 * left before pressing, whether the list arrived. With a pace, that movement
 * is booked on it first, and the result says what the pace held.
 */
async function sendAction(
  action: BrowserActionCommand,
  tabId: number,
  message: Record<string, unknown>,
  frameId: number,
  pace: OriginPace | undefined,
  delivery: ActionDelivery,
  progress?: ActionProgressPort
): Promise<BrowserActionResult> {
  if (action.actionType === "web.dom.next_page" || action.actionType === "web-automation.next_page") {
    const send = () => sendNextPageAcrossDocuments(action, tabId, message, frameId, { send: delivery.send, makeReady: ensureContentScript }, progress);
    if (pace === undefined) return await send();
    const { value, tally } = await withPagePace(pace, tabId, frameId, send, progress);
    return withPaceNote(value, tally);
  }
  try {
    return await delivery.send<BrowserActionResult>(tabId, message, frameId);
  } catch (error) {
    if (!RESENT_ACROSS_NAVIGATION.has(action.actionType) || !metNavigatingPage(error)) throw error;
    // The page the read met navigating, settling before the read is sent again: told as the next page loading (t1099).
    await reportedWait(progress, "page_loading", "navigation", () => waitForTabReady(tabId));
    return await delivery.send<BrowserActionResult>(tabId, message, frameId);
  }
}

/**
 * Which frames the tab does have, when it does not have the one the action
 * names; undefined when the frame is there, or when the browser will not say.
 *
 * A frame id belongs to a tab and is reassigned every time that frame
 * navigates, so an id recorded during capture can name nothing by the time a
 * Flow replays it. Without this check the send rejects with Chrome's "Could not
 * establish connection", which the command router turns into a generic
 * `web.action.failed` naming no frame at all.
 *
 * `allTabFrames` answers `[]` when `webNavigation` cannot enumerate the tab. An
 * empty list is "unknown", not "no frames", so the action is sent anyway and
 * judged by its own outcome -- the same rule `unsupportedPageReasonFor` follows
 * for a tab whose URL cannot be read.
 */
async function absentFrameReason(tabId: number, frameId: number): Promise<string | undefined> {
  const frames = await allTabFrames(tabId);
  if (frames.length === 0) return undefined;
  if (frames.some((frame) => frame.frameId === frameId)) return undefined;
  return `the tab has ${frames.map((frame) => `frame ${frame.frameId}`).join(", ")}`;
}

/**
 * The frame is part of the address the action could not resolve, so this is
 * `TARGET_NOT_FOUND` -- and retryable, because a frame the page has not
 * finished creating may still appear.
 */
function missingFrameFailure(
  action: BrowserActionCommand,
  startedAt: number,
  frameId: number,
  actual: string
): BrowserActionResult {
  const expected = `frame ${frameId} in the tab`;
  return workerActionResult(action, startedAt, {
    status: "failed",
    message: `The action is addressed to frame ${frameId}, which this tab does not have.`,
    validation: { status: "failed", expected, actual },
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, { expected, actual })
  });
}

/**
 * The frame is there and has no FluxIQ content script, so the address still
 * resolves to nothing that can act: `TARGET_NOT_FOUND`, on the same reasoning
 * as a frame the tab does not have, and retryable for the same reason -- a
 * frame still loading may be listening by the next attempt.
 *
 * Injection can also be refused outright, on a frame whose origin the manifest
 * does not cover. That is arguably `ACTION_REJECTED`, but telling the two apart
 * means matching on a browser error string, and the two call for the same thing
 * from a Flow: name the frame, and either wait or address a different one.
 */
function unreachableFrameFailure(
  action: BrowserActionCommand,
  startedAt: number,
  frameId: number,
  actual: string
): BrowserActionResult {
  const expected = `frame ${frameId} to be running the FluxIQ content script`;
  return workerActionResult(action, startedAt, {
    status: "failed",
    message: `The action is addressed to frame ${frameId}, which is not running the FluxIQ content script.`,
    validation: { status: "failed", expected, actual },
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, { expected, actual })
  });
}

function isWaitAction(actionType: string): boolean {
  return actionType === "web.dom.wait_for_text"
    || actionType === "web-automation.wait_for_text"
    || actionType === "web.dom.wait_for_selector";
}

function isSettledSnapshot(result: BrowserActionResult): boolean {
  if (result.view?.settled === false) return false;
  const loading = result.snapshot?.evidence?.loading;
  if (!loading) return true;
  return !loading.busy
    && !loading.pendingNavigation
    && (loading.documentState === undefined || loading.documentState === "complete")
    && loading.busyRegions.length === 0
    && loading.indicators.length === 0;
}

/** The actions that only observe or wait, which an unsupported page does not block. */
function isMutatingAction(actionType: string): boolean {
  return actionType !== "web.dom.extract" &&
    actionType !== "web.dom.extract_list" &&
    actionType !== "web.dom.assert" &&
    actionType !== "web.dom.capture_snapshot" &&
    actionType !== "web.dom.wait_for_selector" &&
    actionType !== "web.dom.wait_for_text" &&
    actionType !== "web-automation.read" &&
    actionType !== "web-automation.read_list" &&
    actionType !== "web-automation.wait_for_text";
}

async function runEnvironmentDownloadAction(action: BrowserActionCommand, request: BrowserActionRunRequest): Promise<BrowserActionRunResult> {
  if (!chrome.downloads) return withTarget(await runBrowserDownloadAction(action), currentAutomationTabId(), undefined);
  let tabId = currentAutomationTabId();
  if (action.target?.ref !== undefined) {
    const pressed = await runBrowserActionCommand({
      ...request,
      action: { ...action, actionType: "web-automation.click" },
      captureEnvironmentView: undefined
    });
    if (pressed.result.status !== "succeeded") {
      return withTarget({ ...pressed.result, actionType: action.actionType }, pressed.tabId, pressed.frameId);
    }
    tabId = pressed.tabId ?? tabId;
  }
  let result = await runBrowserDownloadAction(action);
  const resolvedTab = tabId ?? currentAutomationTabId();
  if (result.status === "succeeded") result = await attachEnvironmentView(result, resolvedTab, request);
  return withTarget(result, resolvedTab, undefined);
}

function needsMergedEnvironmentView(action: BrowserActionCommand, run: BrowserActionRunResult, navigated = false): boolean {
  if (!isWebAutomationEnvironmentActionType(action.actionType)) return false;
  if (action.actionType === "web-automation.read" || action.actionType === "web-automation.read_list") return false;
  if (run.result.view === undefined) return true;
  if (run.result.status !== "succeeded") return false;
  if (navigated) return true;
  return run.frameId !== undefined && run.frameId !== TOP_FRAME_ID;
}

async function attachEnvironmentView(
  result: BrowserActionResult,
  tabId: number | undefined,
  request: BrowserActionRunRequest,
  replace = false
): Promise<BrowserActionResult> {
  if (!replace && result.view !== undefined) {
    return tabId !== undefined ? { ...result, view: finalizeNavigationView(tabId, result.view) } : result;
  }
  if (tabId === undefined || request.captureEnvironmentView === undefined) return result;
  const view = await request.captureEnvironmentView(tabId);
  return view !== undefined ? { ...result, view: finalizeNavigationView(tabId, view) } : result;
}

function withTarget(result: BrowserActionResult, tabId?: number, frameId?: number): BrowserActionRunResult {
  return { result, ...(tabId !== undefined ? { tabId } : {}), ...(frameId !== undefined ? { frameId } : {}) };
}
