import { screenContextUrl } from "../../shared/screen-context-url";

const LINK_DISPLAY_SPAN = 120;
const LINK_DISPLAY_PREFIX = 100;
const UNSAFE_OR_BINARY_ADDRESS = /^(?:javascript|data|blob):/iu;
const ADDRESS_TAGS = new Set(["a", "area"]);

export { screenContextUrl };

export type NodeAddressAttributes = {
  readonly link?: string;
  readonly href?: string;
};

/**
 * Formats a link target as `link` (relative on the same origin and truncated beyond 120 characters)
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
  const link = base ? displayAddress(written, resolved, base) : displayStandalone(resolved);
  return { link, href: resolved.href };
}

function displayAddress(written: string, url: URL, page: URL): string {
  if (url.origin === "null") return displayStandalone(url);
  const place = `${url.origin === page.origin ? "" : url.origin}${url.pathname}`;
  const whole = written.startsWith("#") ? written : `${place}${url.search}${url.hash}`;
  if (whole.length <= LINK_DISPLAY_SPAN) return whole;
  const clipped = place.length > LINK_DISPLAY_SPAN ? `${place.slice(0, LINK_DISPLAY_PREFIX)}…` : place;
  return `${clipped}${url.search || url.hash ? " [parameters left out]" : ""}`;
}

function displayStandalone(url: URL): string {
  return url.href.length <= LINK_DISPLAY_SPAN ? url.href : `${url.href.slice(0, LINK_DISPLAY_PREFIX)}…`;
}

function canParseUrl(value: string | undefined, base?: URL): value is string {
  return typeof value === "string" && value.length > 0 && URL.canParse(value, base);
}

function tryResolve(value: string, base?: URL): URL | undefined {
  return URL.canParse(value, base) ? new URL(value, base) : undefined;
}
