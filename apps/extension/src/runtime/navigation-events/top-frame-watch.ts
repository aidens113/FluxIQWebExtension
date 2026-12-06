import { reportedWait, type ActionProgressPort } from "../../shared/action-progress";

const TOP_FRAME_ID = 0;

/** A top-frame commit: where the tab landed, and the document that landed there. */
export type TopFrameCommit = { url: string; documentId: string | undefined };

export type TopFrameNavigationWatch = {
  startedAt: number;
  /** Whether the browser has reported a cross-document top-frame navigation of the tab since the watch began. */
  started(): boolean;
  /** Whether an SPA `history.pushState` / `replaceState` moved the top frame off `fromUrl` since the watch began. */
  historyMoved(fromUrl?: string): boolean;
  /**
   * The top frame's cross-document commit, or undefined when none started within
   * `startWindowMs` or the navigation ended without one.
   */
  landing(startWindowMs: number, progress?: ActionProgressPort): Promise<TopFrameCommit | undefined>;
  stop(): void;
};

/** Watches `tabId`'s top frame for cross-document navigations and same-document history transitions. */
export function watchTopFrameNavigation(tabId: number, endTimeoutMs: number): TopFrameNavigationWatch {
  const startedAt = Date.now();
  let started = false;
  let inFlight = 0;
  let commit: TopFrameCommit | undefined;
  let historyCommit: TopFrameCommit | undefined;
  let wake: (() => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const isOurTopFrame = (details: { tabId: number; frameId: number }): boolean =>
    details.tabId === tabId && details.frameId === TOP_FRAME_ID;
  const onBeforeNavigate = (details: chrome.webNavigation.WebNavigationParentedCallbackDetails): void => {
    if (!isOurTopFrame(details)) return;
    started = true;
    inFlight += 1;
    wake?.();
  };
  const onCommitted = (details: chrome.webNavigation.WebNavigationTransitionCallbackDetails): void => {
    if (!isOurTopFrame(details) || commit !== undefined) return;
    started = true;
    commit = { url: details.url, documentId: details.documentId };
    wake?.();
  };
  const onErrorOccurred = (details: chrome.webNavigation.WebNavigationFramedErrorCallbackDetails): void => {
    if (!isOurTopFrame(details)) return;
    inFlight = Math.max(0, inFlight - 1);
    wake?.();
  };
  const onHistoryStateUpdated = (details: chrome.webNavigation.WebNavigationTransitionCallbackDetails): void => {
    if (!isOurTopFrame(details)) return;
    historyCommit = { url: details.url, documentId: details.documentId };
    wake?.();
  };
  chrome.webNavigation.onBeforeNavigate.addListener(onBeforeNavigate);
  chrome.webNavigation.onCommitted.addListener(onCommitted);
  chrome.webNavigation.onErrorOccurred.addListener(onErrorOccurred);
  chrome.webNavigation.onHistoryStateUpdated?.addListener(onHistoryStateUpdated);

  function until(holds: () => boolean, timeoutMs: number): Promise<void> {
    if (holds()) return Promise.resolve();
    return new Promise((resolve) => {
      const finish = (): void => {
        clearTimeout(timer);
        timer = undefined;
        wake = undefined;
        resolve();
      };
      timer = setTimeout(finish, timeoutMs);
      wake = () => {
        if (holds()) finish();
      };
    });
  }

  return {
    startedAt,
    started: () => started,
    historyMoved: (fromUrl) => {
      if (historyCommit === undefined) return false;
      return fromUrl === undefined || withoutFragment(historyCommit.url) !== withoutFragment(fromUrl);
    },
    async landing(startWindowMs, progress) {
      await until(() => started || historyCommit !== undefined, startWindowMs);
      if (!started) return undefined;
      await reportedWait(progress, "page_loading", "navigation", () => until(() => commit !== undefined || inFlight === 0, endTimeoutMs));
      return commit;
    },
    stop() {
      clearTimeout(timer);
      chrome.webNavigation.onBeforeNavigate.removeListener(onBeforeNavigate);
      chrome.webNavigation.onCommitted.removeListener(onCommitted);
      chrome.webNavigation.onErrorOccurred.removeListener(onErrorOccurred);
      chrome.webNavigation.onHistoryStateUpdated?.removeListener(onHistoryStateUpdated);
    }
  };
}

function withoutFragment(url: string): string {
  const hash = url.indexOf("#");
  return hash === -1 ? url : url.slice(0, hash);
}
