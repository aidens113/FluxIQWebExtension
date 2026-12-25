import { screenContextUrl } from "../../shared/screen-context-url";

const LINK_DISPLAY_SPAN = 120;
const NAV_LINK_DISPLAY_SPAN = 512;
const LINK_DISPLAY_PREFIX = 100;
const UNSAFE_OR_BINARY_ADDRESS = /^(?:javascript|data|blob):/iu;
const ADDRESS_TAGS = new Set(["a", "area"]);
const NAV_QUERY_PARAMS = new Set([
  "page", "pg", "pagenum", "pagenumber", "paged", "p", "offset", "start", "skip",
  "cursor", "after", "page_token", "pagetoken", "q", "query", "search", "search_query",
  "s", "sort", "order", "tab", "type", "filter"
]);

export { screenContextUrl };

export type NodeAddressAttributes = {
  readonly link?: string;
  readonly href?: string;
};

/**
 * Formats a link target as `link` (relative on the same origin; preserves query parameters
 * for navigation/pagination links up to 512 characters and truncates other long URLs beyond 120)
 * paired with full resolved `href` for identity when safe HTTP(S).
 */
export function addressAttributes(element: Element, pageUrl: string | undefined): NodeAddressAttributes {
  if (!ADDRESS_TAGS.has(element.tagName.toLowerCase())) return {};
  const written = element.getAttribute("href")?.trim();
  if (!written || UNSAFE_OR_BINARY_ADDRESS.test(written)) return {};
  const base = canParseUrl(pageUrl) ? new URL(pageUrl) : undefined;
  const resolved = base ? tryResolve(written, base) : tryResolve(written);
  if (!resolved) return { link: written };
  if (resolved.username || resolved.password) return {};
  if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return {};
  const link = base ? displayAddress(element, written, resolved, base) : displayStandalone(element, resolved);
  return { link, href: resolved.href };
}

function isNavigationLink(element: Element, url: URL): boolean {
  const relTokens = element.getAttribute("rel")?.trim().toLowerCase().split(/\s+/u) ?? [];
  if (relTokens.includes("next") || relTokens.includes("prev")) return true;
  for (const [key] of url.searchParams) {
    if (NAV_QUERY_PARAMS.has(key.toLowerCase())) return true;
  }
  return false;
}

function displayAddress(element: Element, written: string, url: URL, page: URL): string {
  if (url.origin === "null") return displayStandalone(element, url);
  const place = `${url.origin === page.origin ? "" : url.origin}${url.pathname}`;
  const whole = written.startsWith("#") ? written : `${place}${url.search}${url.hash}`;
  const maxSpan = isNavigationLink(element, url) ? NAV_LINK_DISPLAY_SPAN : LINK_DISPLAY_SPAN;
  if (whole.length <= maxSpan) return whole;
  const clipped = place.length > LINK_DISPLAY_SPAN ? `${place.slice(0, LINK_DISPLAY_PREFIX)}…` : place;
  return `${clipped}${url.search || url.hash ? " [parameters left out]" : ""}`;
}

function displayStandalone(element: Element, url: URL): string {
  const maxSpan = isNavigationLink(element, url) ? NAV_LINK_DISPLAY_SPAN : LINK_DISPLAY_SPAN;
  return url.href.length <= maxSpan ? url.href : `${url.href.slice(0, LINK_DISPLAY_PREFIX)}…`;
}

function canParseUrl(value: string | undefined, base?: URL): value is string {
  return typeof value === "string" && value.length > 0 && URL.canParse(value, base);
}

function tryResolve(value: string, base?: URL): URL | undefined {
  return URL.canParse(value, base) ? new URL(value, base) : undefined;
}
