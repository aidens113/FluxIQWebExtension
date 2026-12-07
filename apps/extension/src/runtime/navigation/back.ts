import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { goBackInTab, isOwnPage, navigateTab, OwnPageRefusal } from "../../background/tab-gate";
import { reportedWait, type ActionProgressPort } from "../../shared/action-progress";
import type { BrowserActionCommand, BrowserActionResult } from "../../shared/protocol";
import {
  navigationChallengeFailure,
  navigationUnexpectedFailure,
  workerActionFailedFailure,
  workerActionResult,
  workerBlockedFailure
} from "../action-results";
import { readTabTitle, readTabUrl, setAutomationTab, waitForTabReady } from "../automation-tab";
import { readLandedPage, type FrameSender } from "../landed-challenge";
import { checkWaitBudgetMs, clearedCheckWait, settleLandedReading, standingCheckWords } from "../landed-check-wait";
import { watchTopFrameNavigation } from "../navigation-events";
import { ownPageRefusedResult } from "../own-page";
import { landedPath } from "../quoted-path";
import { servedStatus } from "../served-status";
import { unsupportedAutomationPageReason } from "../unsupported-page";
import { priorAutomatableUrl, recordTabVisitedUrl, rewindTabTrailUrl } from "./visited-urls";

const BACK_START_GRACE_MS = 300;
const FIRST_ERROR_STATUS = 400;

export type BackActionAccess = {
  frames(tabId: number): Promise<chrome.webNavigation.GetAllFrameResultDetails[]>;
  send: FrameSender;
  progress?: ActionProgressPort | undefined;
};

function isAutomatableUrl(url: string | undefined): url is string {
  return url !== undefined && !isOwnPage(url) && unsupportedAutomationPageReason(url) === undefined;
}

async function driveToFallbackUrl(tabId: number, url: string, progress?: ActionProgressPort): Promise<string | undefined> {
  await navigateTab(tabId, url);
  await reportedWait(progress, "page_loading", "loading", () => waitForTabReady(tabId));
  return await readTabUrl(tabId);
}

/** Executes `web-automation.back` in browser history, settles the landed document, and verifies landing health. */
export async function runBackAction(
  action: BrowserActionCommand,
  startedAt: number,
  tabId: number,
  access: BackActionAccess,
  navigationWaitMs: number
): Promise<BrowserActionResult> {
  setAutomationTab(tabId);
  const beforeUrl = await readTabUrl(tabId);
  const beforeAutomatable = isAutomatableUrl(beforeUrl);
  if (beforeAutomatable) recordTabVisitedUrl(tabId, beforeUrl);
  const priorUrl = priorAutomatableUrl(tabId, beforeAutomatable ? beforeUrl : undefined);
  const hasWebNav = typeof chrome !== "undefined" && chrome.webNavigation !== undefined;
  const watch = hasWebNav ? watchTopFrameNavigation(tabId, navigationWaitMs) : undefined;
  try {
    let commit: Awaited<ReturnType<NonNullable<typeof watch>["landing"]>> | undefined;
    let landedUrl: string | undefined;
    let usedFallback = false;

    if (!beforeAutomatable && priorUrl !== undefined) {
      try {
        landedUrl = await driveToFallbackUrl(tabId, priorUrl, access.progress);
        usedFallback = true;
      } catch (error) {
        if (error instanceof OwnPageRefusal) {
          return ownPageRefusedResult(action, startedAt, "a tab FluxIQ may automate", error);
        }
        const detail = error instanceof Error ? error.message.trim() : "The browser refused to navigate back.";
        const expected = "browser to navigate back in tab history";
        return workerActionResult(action, startedAt, {
          status: "failed",
          message: detail,
          validation: { status: "failed", expected, actual: detail },
          failure: workerActionFailedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, expected, detail)
        });
      }
    } else {
      let backError: unknown;
      try {
        await goBackInTab(tabId);
      } catch (error) {
        if (error instanceof OwnPageRefusal) {
          return ownPageRefusedResult(action, startedAt, "a tab FluxIQ may automate", error);
        }
        backError = error;
      }

      if (backError !== undefined) {
        if (priorUrl !== undefined) {
          landedUrl = await driveToFallbackUrl(tabId, priorUrl, access.progress);
          usedFallback = true;
        } else {
          const detail = backError instanceof Error ? backError.message.trim() : "The browser refused to navigate back.";
          const expected = "browser to navigate back in tab history";
          return workerActionResult(action, startedAt, {
            status: "failed",
            message: detail,
            validation: { status: "failed", expected, actual: detail },
            failure: workerActionFailedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, expected, detail)
          });
        }
      } else {
        commit = watch ? await watch.landing(BACK_START_GRACE_MS, access.progress) : undefined;
        const historyMoved = watch?.historyMoved(beforeUrl) ?? false;
        landedUrl = await readTabUrl(tabId);
        const moved = commit !== undefined || historyMoved || (beforeUrl !== undefined && landedUrl !== beforeUrl);
        if (!moved) {
          if (priorUrl !== undefined && priorUrl !== beforeUrl) {
            landedUrl = await driveToFallbackUrl(tabId, priorUrl, access.progress);
            usedFallback = true;
          } else {
            const expected = "browser to navigate back to a previous page";
            const actual = "there is no previous history entry to go back to";
            return workerActionResult(action, startedAt, {
              status: "failed",
              message: "The tab could not go back because there is no previous page in history.",
              validation: { status: "failed", expected, actual },
              failure: workerActionFailedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, expected, actual)
            });
          }
        } else {
          await reportedWait(access.progress, "page_loading", "loading", () => waitForTabReady(tabId));
          landedUrl = await readTabUrl(tabId);
        }
      }
    }

    if (!isAutomatableUrl(landedUrl)) {
      if (priorUrl !== undefined && priorUrl !== beforeUrl) {
        landedUrl = await driveToFallbackUrl(tabId, priorUrl, access.progress);
        usedFallback = true;
      } else if (beforeAutomatable && beforeUrl !== undefined) {
        await driveToFallbackUrl(tabId, beforeUrl, access.progress).catch(/* best-effort: restore prior automatable tab when history landed on unsupported page */ () => undefined);
        const expected = "browser to navigate back to a previous automatable page";
        const actual = "there is no previous automatable page in history";
        return workerActionResult(action, startedAt, {
          status: "failed",
          message: "The tab could not go back because the only earlier history entry was not automatable.",
          validation: { status: "failed", expected, actual },
          failure: workerActionFailedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, expected, actual),
          url: beforeUrl
        });
      }
    }

    if (isOwnPage(landedUrl)) {
      return ownPageRefusedResult(action, startedAt, "a page FluxIQ may automate");
    }
    const unsupported = unsupportedAutomationPageReason(landedUrl);
    if (unsupported !== undefined) {
      const expected = "an automatable page";
      return workerActionResult(action, startedAt, {
        status: "failed",
        message: unsupported,
        validation: { status: "failed", expected, actual: unsupported },
        failure: workerBlockedFailure(WEB_AUTOMATION_FAILURE_CODES.ACTION_REJECTED, { expected, actual: unsupported })
      });
    }

    const frames = hasWebNav ? await access.frames(tabId) : [];
    const loadFailed = (commit !== undefined || usedFallback) && frames.some((frame) => frame.frameId === 0 && frame.errorOccurred);
    const path = landedPath(landedUrl ?? "");
    if (loadFailed) {
      const expected = "previous page to load";
      const actual = `the browser could not load ${path}`;
      return workerActionResult(action, startedAt, {
        status: "failed",
        message: `Going back to ${path} failed to load.`,
        validation: { status: "failed", expected, actual },
        failure: navigationUnexpectedFailure(expected, actual),
        ...(landedUrl !== undefined ? { url: landedUrl } : {})
      });
    }

    const firstReading = await readLandedPage(tabId, access.send);
    const { reading, checkWait } = await settleLandedReading(
      firstReading,
      tabId,
      { send: access.send, settle: waitForTabReady, progress: access.progress },
      checkWaitBudgetMs(action, startedAt)
    );
    if (reading?.kind === "robot_check") {
      const expected = "previous page to load";
      const actual = `navigating back landed on a robot check at ${path}`;
      return {
        ...workerActionResult(action, startedAt, {
          status: "failed",
          message: `Navigating back landed on a robot check at ${path}, which only a person can answer.`,
          validation: { status: "failed", expected, actual },
          failure: navigationChallengeFailure(expected, standingCheckWords(`the page it landed on (${path})`, checkWait)),
          ...(landedUrl !== undefined ? { url: landedUrl } : {})
        }),
        personNeeded: true
      };
    }

    const served = await servedStatus(tabId, usedFallback ? undefined : commit?.documentId);
    if ("status" in served && served.status >= FIRST_ERROR_STATUS) {
      const expected = "previous page to load";
      const actual = `the server answered HTTP ${served.status} for ${path}`;
      return workerActionResult(action, startedAt, {
        status: "failed",
        message: `Navigating back landed on ${path}, which answered with HTTP ${served.status}.`,
        validation: { status: "failed", expected, actual },
        failure: navigationUnexpectedFailure(expected, actual),
        ...(landedUrl !== undefined ? { url: landedUrl } : {})
      });
    }

    rewindTabTrailUrl(tabId, landedUrl, beforeUrl);
    const title = await readTabTitle(tabId);
    const clearedWait = clearedCheckWait(checkWait);
    return workerActionResult(action, startedAt, {
      status: "succeeded",
      message: "Navigated back to the previous page.",
      validation: {
        status: "passed",
        expected: "browser to navigate back to the previous page",
        actual: landedUrl ?? "previous page loaded"
      },
      ...(landedUrl !== undefined ? { url: landedUrl } : {}),
      ...(title ? { title } : {}),
      ...(clearedWait ? { checkWait: clearedWait } : {})
    });
  } finally {
    watch?.stop();
  }
}
