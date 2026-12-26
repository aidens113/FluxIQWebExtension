import { ADDRESS_SETTLE_DEADLINE_MS, askPageQuiet } from "../action-runtime/page-work";
import { PAGE_WORK_BUSY_EVENT, PAGE_WORK_WATCHED_EVENT } from "../../shared/scheduled-work-event";
import type { BrowserActionCommand } from "../types";

const TRANSITION_REPLY_MARGIN_MS = 1_500;
const ANIMATION_FRAME_WAIT_MS = 100;
const NON_CONTENT_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT"]);
const NON_CONTENT_TEXT_PARENTS = new Set(["SCRIPT", "STYLE", "NOSCRIPT"]);

export type ActionTransitionWatch = {
  /** Awaits any in-place SPA redraw started by the action; returns `false` when leaving or still transitioning. */
  settle(action: BrowserActionCommand, startedAt: number): Promise<{ settled: boolean; leaving: boolean }>;
  stop(): void;
};

type NavigateEventLike = Event & { destination?: { sameDocument?: boolean } };

/**
 * Watches same-document (`history.pushState`) and cross-document navigation
 * starts during a press or form submission so post-action views wait for SPA
 * redraws or report `settled: false` while transitioning.
 */
export function watchActionTransition(view: Window | undefined = typeof window === "undefined" ? undefined : window): ActionTransitionWatch {
  const beforeHref = currentHref(view);
  let leaving = false;
  let sameDocumentMoved = false;
  let sawDomMutation = false;
  let onLeaveWake: (() => void) | undefined;

  const observer = typeof document !== "undefined" && typeof MutationObserver === "function" && document.body
    ? new MutationObserver((records) => {
      if (records.some(isMeaningfulTransitionMutation)) {
        sawDomMutation = true;
      }
    })
    : undefined;
  observer?.observe?.(document.body, { childList: true, subtree: true, characterData: true });

  const onNavigate = (event: Event): void => {
    if ((event as NavigateEventLike).destination?.sameDocument === true) {
      sameDocumentMoved = true;
    } else {
      leaving = true;
      onLeaveWake?.();
    }
  };
  const onUnload = (): void => {
    leaving = true;
    onLeaveWake?.();
  };

  const nav = (view as (Window & { navigation?: EventTarget }) | undefined)?.navigation;
  nav?.addEventListener?.("navigate", onNavigate);
  view?.addEventListener?.("beforeunload", onUnload);
  view?.addEventListener?.("pagehide", onUnload);

  let stopped = false;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    observer?.disconnect?.();
    nav?.removeEventListener?.("navigate", onNavigate);
    view?.removeEventListener?.("beforeunload", onUnload);
    view?.removeEventListener?.("pagehide", onUnload);
    onLeaveWake = undefined;
  };

  return {
    stop,
    async settle(action, startedAt) {
      if (leaving) return { settled: false, leaving: true };
      if (!canAwaitTransition(view)) {
        const moved = sameDocumentMoved || (beforeHref !== undefined && currentHref(view) !== beforeHref);
        return { settled: !moved, leaving: false };
      }

      const movedBeforeFrames = sameDocumentMoved || (beforeHref !== undefined && currentHref(view) !== beforeHref);
      await waitFramesOrLeave(view!, () => leaving, (wake) => { onLeaveWake = wake; });
      if (leaving) return { settled: false, leaving: true };

      const moved = movedBeforeFrames || sameDocumentMoved || (beforeHref !== undefined && currentHref(view) !== beforeHref);
      const pendingWork = !moved && (isPageWorkBusy(view!) || sawDomMutation);
      if (!moved && !pendingWork) return { settled: true, leaving: false };

      const budget = transitionBudgetMs(action, startedAt);
      if (budget <= 0) return { settled: false, leaving: false };
      const quiet = askPageQuiet(Date.now() + budget);
      const prevWake = onLeaveWake;
      onLeaveWake = () => {
        quiet.stop();
        prevWake?.();
      };
      const isQuiet = await quiet.settled;
      if (leaving) return { settled: false, leaving: true };
      return { settled: isQuiet, leaving: false };
    }
  };
}

function canAwaitTransition(view: Window | undefined): boolean {
  return view !== undefined
    && typeof document !== "undefined"
    && typeof MutationObserver === "function"
    && typeof view.requestAnimationFrame === "function";
}

async function waitFramesOrLeave(view: Window, isLeaving: () => boolean, setWake: (wake: () => void) => void): Promise<void> {
  if (isLeaving()) return;
  await new Promise<void>((resolve) => {
    let done = false;
    let remaining = 2;
    const timer = setTimeout(finish, ANIMATION_FRAME_WAIT_MS);
    function finish(): void {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    }
    setWake(finish);
    const step = (): void => {
      if (done || isLeaving()) {
        finish();
        return;
      }
      remaining -= 1;
      if (remaining <= 0) finish();
      else view.requestAnimationFrame(step);
    };
    view.requestAnimationFrame(step);
  });
}

function transitionBudgetMs(action: BrowserActionCommand, startedAt: number): number {
  const timeoutMs = action.timeoutMs;
  if (typeof timeoutMs !== "number" || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return ADDRESS_SETTLE_DEADLINE_MS;
  }
  return Math.max(0, timeoutMs - (Date.now() - startedAt) - TRANSITION_REPLY_MARGIN_MS);
}

function isPageWorkBusy(view: Window): boolean {
  if (typeof view.dispatchEvent !== "function" || typeof CustomEvent !== "function") return false;
  const watched = !view.dispatchEvent(new CustomEvent(PAGE_WORK_WATCHED_EVENT, { cancelable: true }));
  if (!watched) return false;
  return !view.dispatchEvent(new CustomEvent(PAGE_WORK_BUSY_EVENT, { cancelable: true }));
}

function currentHref(view: Window | undefined): string | undefined {
  const href = view?.location?.href;
  return typeof href === "string" ? href : undefined;
}

function isMeaningfulTransitionMutation(record: MutationRecord): boolean {
  if (record.type === "childList") {
    const added = record.addedNodes;
    const removed = record.removedNodes;
    if (added === undefined && removed === undefined) return true;
    return hasContentNode(added) || hasContentNode(removed);
  }
  if (record.type === "characterData") {
    const parent = record.target?.parentNode;
    if (!parent) return true;
    const name = String((parent as Element).tagName ?? parent.nodeName ?? "").toUpperCase();
    return !NON_CONTENT_TEXT_PARENTS.has(name);
  }
  return false;
}

function hasContentNode(nodes: ArrayLike<Node> | undefined): boolean {
  if (!nodes) return false;
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node || node.nodeType === 8) continue;
    if (node.nodeType === 1) {
      const name = String((node as Element).tagName ?? node.nodeName ?? "").toUpperCase();
      if (NON_CONTENT_TAGS.has(name)) continue;
    }
    return true;
  }
  return false;
}
