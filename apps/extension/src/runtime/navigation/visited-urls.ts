import type { EnvironmentView } from "../../shared/protocol";
import { screenContextUrl } from "../../shared/screen-context-url";
import { onTabForgotten } from "../../shared/tab-forget";

const visitedByTab = new Map<number, Set<string>>();

function normalizeHttpVisitedUrl(rawUrl: string | undefined): string | undefined {
  const screened = screenContextUrl(rawUrl);
  if (!screened || !URL.canParse(screened)) return undefined;
  const parsed = new URL(screened);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
  if (parsed.hash && !parsed.hash.startsWith("#/") && !parsed.hash.startsWith("#!/")) {
    parsed.hash = "";
  }
  return parsed.href;
}

/** Records a safe `http:` / `https:` URL visited during the current session on `tabId`. */
export function recordTabVisitedUrl(tabId: number | undefined, rawUrl: string | undefined): void {
  if (tabId === undefined) return;
  const normalized = normalizeHttpVisitedUrl(rawUrl);
  if (normalized === undefined) return;
  let seen = visitedByTab.get(tabId);
  if (!seen) {
    seen = new Set<string>();
    visitedByTab.set(tabId, seen);
  }
  seen.add(normalized);
}

/** Returns previously visited `http:` / `https:` URLs on `tabId`, excluding `currentUrl`. */
export function visitedUrlsForTab(tabId: number | undefined, currentUrl?: string): string[] {
  if (tabId === undefined) return [];
  const seen = visitedByTab.get(tabId);
  if (!seen || seen.size === 0) return [];
  const excluded = normalizeHttpVisitedUrl(currentUrl);
  return [...seen].filter((url) => url !== excluded);
}

/** Records `view.context.url` and attaches prior session `visited` URLs onto `view.context` when present. */
export function withTabVisitedContext(tabId: number | undefined, view: EnvironmentView | undefined): EnvironmentView | undefined {
  if (view === undefined || tabId === undefined) return view;
  const currentUrl = view.context?.url;
  recordTabVisitedUrl(tabId, currentUrl);
  const existing = typeof view.context?.visited === "string"
    ? view.context.visited.split(/\s+/u).map((entry) => normalizeHttpVisitedUrl(entry)).filter((entry): entry is string => entry !== undefined)
    : [];
  const currentKey = normalizeHttpVisitedUrl(currentUrl);
  const combined = new Set<string>(existing);
  for (const url of visitedUrlsForTab(tabId, currentUrl)) combined.add(url);
  if (currentKey !== undefined) combined.delete(currentKey);
  if (combined.size === 0) return view;
  return {
    ...view,
    context: {
      ...(view.context ?? {}),
      visited: [...combined].join("\n")
    }
  };
}

/** Clears session visited URL history for `tabId`, or for every tab when omitted. */
export function forgetTabVisitedUrls(tabId?: number): void {
  if (tabId === undefined) visitedByTab.clear();
  else visitedByTab.delete(tabId);
}

onTabForgotten(forgetTabVisitedUrls);
