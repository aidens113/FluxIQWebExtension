import { parsedUrl } from "../../shared/parsed-url";
import type { BrowserActionCommand, BrowserActionResult } from "../../shared/protocol";

type PriorListState = {
  readonly key: string;
  readonly url: string | undefined;
};

const PAGINATION_PARAMS = new Set([
  "page", "pg", "pgn", "_pgn", "pagenum", "pagenumber", "paged", "p",
  "offset", "start", "skip", "cursor", "after", "page_token", "pagetoken"
]);

const NON_CONTINUATION_READS = new Set([
  "web.dom.capture_snapshot",
  "web.dom.extract",
  "web.dom.extract_list",
  "web.dom.assert",
  "web.dom.wait_for_selector",
  "web.dom.wait_for_text",
  "web-automation.read",
  "web-automation.wait_for_text"
]);

const lastReadByTab = new Map<number, PriorListState>();
const continuedByTab = new Map<number, PriorListState>();

function noteBefore(tabId: number | undefined, action: BrowserActionCommand): void {
  if (tabId === undefined) {
    if (action.actionType === "web.browser.tab" || action.actionType === "web-automation.tab") {
      lastReadByTab.clear();
      continuedByTab.clear();
    }
    return;
  }
  if (
    action.actionType === "web-automation.read_list"
    || action.actionType === "web-automation.next_page"
    || NON_CONTINUATION_READS.has(action.actionType)
  ) {
    return;
  }
  lastReadByTab.delete(tabId);
  continuedByTab.delete(tabId);
}

function applyAfter(tabId: number | undefined, action: BrowserActionCommand, result: BrowserActionResult): BrowserActionResult {
  if (tabId === undefined) return result;
  if (action.actionType === "web-automation.next_page") {
    if (result.status === "succeeded" && result.nextPage?.outcome === "moved") {
      const prior = lastReadByTab.get(tabId);
      if (prior) continuedByTab.set(tabId, prior);
    } else {
      continuedByTab.delete(tabId);
    }
    return result;
  }
  if (action.actionType !== "web-automation.read_list" || result.status !== "succeeded") return result;
  const continued = continuedByTab.get(tabId);
  continuedByTab.delete(tabId);
  const data = result.data as { list?: { key?: unknown } } | undefined;
  const currentKey = typeof data?.list?.key === "string" ? data.list.key : undefined;
  if (!currentKey || !data?.list) return result;
  const currentUrl = result.url;
  if (continued && canPreserveKeyAcrossNextPage(continued, currentKey, currentUrl)) {
    lastReadByTab.set(tabId, { key: continued.key, url: currentUrl ?? continued.url });
    return {
      ...result,
      data: {
        ...(result.data as Record<string, unknown>),
        list: { ...data.list, key: continued.key }
      }
    } as BrowserActionResult;
  }
  lastReadByTab.set(tabId, { key: currentKey, url: currentUrl });
  return result;
}

function forget(tabId?: number): void {
  if (tabId === undefined) {
    lastReadByTab.clear();
    continuedByTab.clear();
    return;
  }
  lastReadByTab.delete(tabId);
  continuedByTab.delete(tabId);
}

function canPreserveKeyAcrossNextPage(prior: PriorListState, currentKey: string, currentUrl: string | undefined): boolean {
  if (prior.key === currentKey) return true;
  const priorSplit = splitListKey(prior.key);
  const currentSplit = splitListKey(currentKey);
  if (priorSplit.baseKey !== currentSplit.baseKey) return false;
  const priorParsed = parsedUrl(priorSplit.urlPart ?? prior.url ?? "");
  const currentParsed = parsedUrl(currentSplit.urlPart ?? currentUrl ?? "");
  if (!priorParsed || !currentParsed) return false;
  if (priorParsed.origin !== currentParsed.origin || priorParsed.pathname !== currentParsed.pathname) return false;
  const priorParams = activeQueryMap(priorParsed.searchParams);
  const currentParams = activeQueryMap(currentParsed.searchParams);
  // Every active non-pagination parameter added or shared on the destination must match the source page's search query.
  for (const [name, value] of currentParams) {
    if (priorParams.get(name) !== value) return false;
  }
  return true;
}

function splitListKey(key: string): { readonly urlPart: string | undefined; readonly baseKey: string } {
  const hash = key.indexOf("#");
  if (hash < 0) return { urlPart: undefined, baseKey: key };
  return { urlPart: key.slice(0, hash), baseKey: key.slice(hash + 1) };
}

function activeQueryMap(params: URLSearchParams): Map<string, string> {
  const out = new Map<string, string>();
  for (const [name, value] of params) {
    const lower = name.toLowerCase();
    if (!PAGINATION_PARAMS.has(lower) && value.trim() !== "") {
      out.set(lower, value);
    }
  }
  return out;
}

/** Preserves a list's prior `listKey` across an explicit `next_page` continuation onto Page 2+ of the same search query. */
export const listKeyContinuation = { noteBefore, applyAfter, forget };
