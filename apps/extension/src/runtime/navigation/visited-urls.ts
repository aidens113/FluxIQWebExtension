import type { EnvironmentView } from "../../shared/protocol";
import { screenContextUrl } from "../../shared/screen-context-url";
import { onTabForgotten } from "../../shared/tab-forget";

const visitedByTab = new Map<number, Set<string>>();
const trailByTab = new Map<number, string[]>();

function normalizeHttpUrl(rawUrl: string | undefined, screen: boolean): string | undefined {
  const candidate = screen ? screenContextUrl(rawUrl) : rawUrl;
  if (!candidate || !URL.canParse(candidate)) return undefined;
  const parsed = new URL(candidate);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
  if (parsed.hash && !parsed.hash.startsWith("#/") && !parsed.hash.startsWith("#!/")) {
    parsed.hash = "";
  }
  return parsed.href;
}

/** Records a safe `http:` / `https:` URL visited during the current session on `tabId`. */
export function recordTabVisitedUrl(tabId: number | undefined, rawUrl: string | undefined): void {
  if (tabId === undefined) return;
  const normalized = normalizeHttpUrl(rawUrl, true);
  if (normalized === undefined) return;
  let seen = visitedByTab.get(tabId);
  if (!seen) {
    seen = new Set<string>();
    visitedByTab.set(tabId, seen);
  }
  seen.add(normalized);

  const rawHref = normalizeHttpUrl(rawUrl, false);
  if (rawHref === undefined) return;
  let trail = trailByTab.get(tabId);
  if (!trail) {
    trail = [];
    trailByTab.set(tabId, trail);
  }
  if (trail[trail.length - 1] !== rawHref) trail.push(rawHref);
}

/** Returns the most recent automatable `http:` / `https:` URL visited on `tabId` prior to `currentUrl`. */
export function priorAutomatableUrl(tabId: number | undefined, currentUrl?: string): string | undefined {
  if (tabId === undefined) return undefined;
  const trail = trailByTab.get(tabId);
  if (!trail || trail.length === 0) return undefined;
  const excluded = normalizeHttpUrl(currentUrl, false);
  if (excluded === undefined) return trail[trail.length - 1];
  let idx = trail.length - 1;
  while (idx >= 0 && trail[idx] === excluded) idx -= 1;
  return idx >= 0 ? trail[idx] : undefined;
}

/** Rewinds the recorded navigation trail on `tabId` after a `back` lands on `landedUrl`. */
export function rewindTabTrailUrl(tabId: number | undefined, landedUrl: string | undefined, departedUrl?: string): void {
  if (tabId === undefined) return;
  const normalized = normalizeHttpUrl(landedUrl, false);
  if (normalized === undefined) return;
  const trail = trailByTab.get(tabId);
  if (!trail || trail.length === 0) {
    trailByTab.set(tabId, [normalized]);
    return;
  }
  const index = trail.lastIndexOf(normalized);
  if (index >= 0) {
    trail.splice(index + 1);
    return;
  }
  const departed = normalizeHttpUrl(departedUrl, false);
  if (departed !== undefined) {
    while (trail.length > 0 && trail[trail.length - 1] === departed) trail.pop();
  }
  if (trail[trail.length - 1] !== normalized) trail.push(normalized);
}

/** Returns previously visited `http:` / `https:` URLs on `tabId`, excluding `currentUrl`. */
export function visitedUrlsForTab(tabId: number | undefined, currentUrl?: string): string[] {
  if (tabId === undefined) return [];
  const seen = visitedByTab.get(tabId);
  if (!seen || seen.size === 0) return [];
  const excluded = normalizeHttpUrl(currentUrl, true);
  return [...seen].filter((url) => url !== excluded);
}

/** Records `view.context.url` and attaches prior session `visited` URLs onto `view.context` when present. */
export function withTabVisitedContext(tabId: number | undefined, view: EnvironmentView | undefined): EnvironmentView | undefined {
  if (view === undefined || tabId === undefined) return view;
  const currentUrl = view.context?.url;
  recordTabVisitedUrl(tabId, currentUrl);
  const existing = typeof view.context?.visited === "string"
    ? view.context.visited.split(/\s+/u).map((entry) => normalizeHttpUrl(entry, true)).filter((entry): entry is string => entry !== undefined)
    : [];
  const currentKey = normalizeHttpUrl(currentUrl, true);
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
  if (tabId === undefined) {
    visitedByTab.clear();
    trailByTab.clear();
  } else {
    visitedByTab.delete(tabId);
    trailByTab.delete(tabId);
  }
}

onTabForgotten(forgetTabVisitedUrls);
