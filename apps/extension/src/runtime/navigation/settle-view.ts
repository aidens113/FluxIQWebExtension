import { executeInTab } from "../../background/tab-gate";
import { reportedWait, type ActionProgressPort } from "../../shared/action-progress";
import type { BrowserActionResult, EnvironmentNode, EnvironmentView } from "../../shared/protocol";
import { PAGE_QUIET_WINDOW_MS } from "../../shared/scheduled-work-event";
import { rememberTabEnvironmentTargets } from "../requested-state";
import { withTabVisitedContext } from "./visited-urls";

const HYDRATION_POLL_MS = 50;
const SPA_HYDRATION_DOM_SETTLE_MS = PAGE_QUIET_WINDOW_MS;

export type NavigationViewAccess = {
  captureEnvironmentView?: ((tabId: number) => Promise<EnvironmentView | undefined>) | undefined;
  progress?: ActionProgressPort | undefined;
  waitForSpaHydration?: ((tabId: number, withinMs: number) => Promise<boolean>) | undefined;
};

/** Finalizes `view` by updating ref targets and attaching session visited URLs. */
export function finalizeNavigationView(tabId: number, view: EnvironmentView): EnvironmentView {
  rememberTabEnvironmentTargets(tabId, view);
  return withTabVisitedContext(tabId, view) ?? view;
}

/**
 * Captures the post-navigation `EnvironmentView`, waiting cleanly via DOM mutation/settle
 * signals if the landing is unsettled or an unhydrated SPA shell (`0` or `< 3` content nodes).
 */
export async function attachSettledNavigationView(
  result: BrowserActionResult,
  tabId: number | undefined,
  access: NavigationViewAccess,
  waitBudgetMs: number
): Promise<BrowserActionResult> {
  if (tabId === undefined || access.captureEnvironmentView === undefined) return result;
  let view = await access.captureEnvironmentView(tabId);
  if (view === undefined) return result;

  const deadline = Date.now() + Math.max(0, waitBudgetMs);
  while (Date.now() < deadline && await viewStillWaitingForHydration(tabId, view)) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await reportedWait(access.progress, "page_loading", "loading", async () => {
      const waiter = access.waitForSpaHydration ?? waitForTabSpaHydration;
      const hydrated = await waiter(tabId, remaining);
      if (!hydrated) {
        await new Promise<void>((resolve) => setTimeout(resolve, Math.min(HYDRATION_POLL_MS, Math.max(0, deadline - Date.now()))));
      }
    });
    const next = await access.captureEnvironmentView(tabId);
    if (next !== undefined) view = next;
  }

  return { ...result, view: finalizeNavigationView(tabId, view) };
}

async function viewStillWaitingForHydration(tabId: number, view: EnvironmentView): Promise<boolean> {
  if (!view.settled) return true;
  if (!isSparseView(view)) return false;
  return await tabHasHydratingShell(tabId);
}

function isSparseView(view: EnvironmentView): boolean {
  const mains = findMainNodes(view.nodes);
  const scope = mains.length > 0 ? mains : view.nodes;
  const stats = inspectViewNodes(scope, { nodes: 0, chars: 0 });
  return stats.nodes < 3 && stats.chars < 80;
}

function findMainNodes(nodes: readonly EnvironmentNode[]): EnvironmentNode[] {
  const found: EnvironmentNode[] = [];
  const visit = (list: readonly EnvironmentNode[]): void => {
    for (const node of list) {
      if (node.hidden === true) continue;
      if (node.attributes.kind === "main" || node.attributes.role === "main") {
        found.push(node);
      } else if (Array.isArray(node.children) && node.children.length > 0) {
        visit(node.children);
      }
    }
  };
  visit(nodes);
  return found;
}

function inspectViewNodes(nodes: readonly EnvironmentNode[], acc: { nodes: number; chars: number }): { nodes: number; chars: number } {
  for (const node of nodes) {
    if (node.hidden !== true) {
      const attrs = node.attributes;
      const text = typeof attrs.text === "string"
        ? attrs.text.trim()
        : typeof attrs.name === "string"
          ? attrs.name.trim()
          : "";
      const hasAction = Array.isArray(node.actions) && node.actions.length > 0;
      if (hasAction || text.length > 0) {
        acc.nodes += 1;
        acc.chars += text.length;
      }
    }
    if (acc.nodes >= 3 && acc.chars >= 80) return acc;
    if (Array.isArray(node.children) && node.children.length > 0) {
      inspectViewNodes(node.children, acc);
      if (acc.nodes >= 3 && acc.chars >= 80) return acc;
    }
  }
  return acc;
}

async function tabHasHydratingShell(tabId: number): Promise<boolean> {
  try {
    const [answer] = await executeInTab({
      target: { tabId, frameIds: [0] },
      func: () => Boolean(document.querySelector("script[src],script[type='module'],link[rel='modulepreload']"))
    });
    return answer?.result === true;
  } catch {
    /* best-effort: scripting probe cannot reach closed or restricted tabs */
    return false;
  }
}

async function waitForTabSpaHydration(tabId: number, withinMs: number): Promise<boolean> {
  try {
    const [answer] = await executeInTab({
      target: { tabId, frameIds: [0] },
      args: [SPA_HYDRATION_DOM_SETTLE_MS, Math.max(0, withinMs)],
      func: observeDomHydrationInPage
    });
    return answer?.result === true;
  } catch {
    /* best-effort: scripting observer falls back to view polling when unavailable */
    return false;
  }
}

function observeDomHydrationInPage(quietMs: number, waitBudgetMs: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const root = document.body ?? document.documentElement;
    if (!root) {
      resolve(false);
      return;
    }
    const skipTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "META", "LINK"]);
    const chromeTags = new Set(["NAV", "HEADER", "FOOTER"]);
    const hasHydratedContent = (): boolean => {
      const hasScripts = Boolean(document.querySelector("script[src],script[type='module'],link[rel='modulepreload']"));
      const busy = document.querySelector("[aria-busy='true']") !== null;
      if (busy) return false;
      const mainRoot = document.querySelector("main,[role='main']");
      const scanRoot = mainRoot ?? root;
      let count = 0;
      let chars = 0;
      const walker = document.createTreeWalker(scanRoot, NodeFilter.SHOW_ELEMENT);
      let node = walker.nextNode() as Element | null;
      while (node) {
        const insideChrome = mainRoot === null && node.closest?.("nav,header,footer,[role='navigation'],[role='banner'],[role='contentinfo']") !== null;
        if (!insideChrome && !skipTags.has(node.tagName) && !chromeTags.has(node.tagName) && !node.hasAttribute("hidden") && node.getAttribute("aria-hidden") !== "true") {
          const text = (node.textContent ?? "").trim();
          const role = node.getAttribute("role");
          const isControl = node.tagName === "INPUT" || node.tagName === "BUTTON" || node.tagName === "A" || role === "button" || role === "link";
          if (isControl || (text.length > 0 && node.children.length === 0)) {
            count += 1;
            chars += text.length;
            if (count >= 3 || chars >= 80) break;
          }
        }
        node = walker.nextNode() as Element | null;
      }
      return !hasScripts || count >= 3 || chars >= 80;
    };

    let done = false;
    let sawMutation = false;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: boolean): void => {
      if (done) return;
      done = true;
      if (settleTimer !== undefined) clearTimeout(settleTimer);
      clearTimeout(deadlineTimer);
      observer.disconnect();
      resolve(result);
    };
    const scheduleCheck = (): void => {
      if (settleTimer !== undefined) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        if (hasHydratedContent()) finish(true);
      }, quietMs);
    };
    const observer = new MutationObserver(() => {
      sawMutation = true;
      scheduleCheck();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
    if (hasHydratedContent()) scheduleCheck();
    const deadlineTimer = setTimeout(() => finish(sawMutation), Math.max(0, waitBudgetMs));
  });
}
