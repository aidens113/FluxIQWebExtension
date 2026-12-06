import type { EnvironmentActionCall, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { normalizeAddressKey, parseHttpAddress } from "../address";
import { visitEnvironmentNodes } from "./find-nodes";

const PARAMETERS_LEFT_OUT = " [parameters left out]";
const ELLIPSIS = "\u2026";

function addCandidate(shown: Set<string>, raw: unknown, base: URL, truncatedLink: boolean): void {
  if (typeof raw !== "string") return;
  let candidate = raw.trim();
  if (candidate === "") return;
  if (truncatedLink) {
    if (candidate.endsWith(PARAMETERS_LEFT_OUT)) {
      candidate = candidate.slice(0, -PARAMETERS_LEFT_OUT.length).trim();
    } else if (candidate.includes(ELLIPSIS)) {
      return;
    }
  }
  const parsed = parseHttpAddress(candidate, base);
  if (parsed) shown.add(normalizeAddressKey(parsed, { keepRouteFragment: true }));
}

function collectShownAddressKeys(view: EnvironmentView, base: URL): Set<string> {
  const shown = new Set<string>([normalizeAddressKey(base, { keepRouteFragment: true })]);
  for (const visited of parseVisitedUrls(view.context?.visited)) {
    addCandidate(shown, visited, base, true);
  }
  visitEnvironmentNodes(view, (node) => {
    if (node.hidden) return;
    const secret = new Set(Array.isArray(node.secret) ? node.secret : []);
    if (!secret.has("href")) addCandidate(shown, node.attributes.href, base, false);
    if (!secret.has("link")) addCandidate(shown, node.attributes.link, base, true);
  });
  return shown;
}

function parseVisitedUrls(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === "string");
    } catch {
      /* best-effort: malformed visited context falls back to whitespace splitting */
    }
  }
  return trimmed.split(/\s+/u).filter(Boolean);
}

/** Refuses `navigate` unless an http(s) target is shown in `view` or `view.context.url` is absent/blank for start arrival. */
export function checkNavigateAction(call: EnvironmentActionCall, view: EnvironmentView): true | string {
  const rawUrl = call.params.url;
  if (typeof rawUrl !== "string" || rawUrl.trim() === "") {
    return "Give a non-empty http or https address to go to.";
  }

  const rawContextUrl = typeof view.context?.url === "string" ? view.context.url.trim() : "";
  const baseUrl = rawContextUrl === "" ? undefined : parseHttpAddress(rawContextUrl);
  if (!baseUrl) {
    return parseHttpAddress(rawUrl) ? true : "Only http and https addresses are allowed.";
  }

  const targetUrl = parseHttpAddress(rawUrl, baseUrl);
  if (!targetUrl) {
    return "Only http and https addresses are allowed.";
  }

  const targetKey = normalizeAddressKey(targetUrl, { keepRouteFragment: true });
  return collectShownAddressKeys(view, baseUrl).has(targetKey)
    ? true
    : "Cannot go to an address that is not shown on this page.";
}
