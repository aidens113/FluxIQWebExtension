const LINK_DISPLAY_SPAN = 120;
const LINK_DISPLAY_PREFIX = 100;
const UNSAFE_OR_BINARY_ADDRESS = /^(?:javascript|data|blob):/iu;
const ADDRESS_TAGS = new Set(["a", "area"]);

const SECRET_PARAM_WORDS = new Set([
  "token", "tokens", "accesstoken", "idtoken", "jwt",
  "key", "keys", "apikey",
  "secret", "secrets",
  "password", "passwd", "pwd", "pass", "passcode",
  "auth", "authorization", "authtoken",
  "session", "sessionid", "sid",
  "sig", "signature",
  "code", "otp",
  "credential", "credentials",
  "ticket"
]);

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

/** Screens a document URL for `view.context.url`, stripping embedded credentials and secret parameter values. */
export function screenContextUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed || !canParseUrl(trimmed)) return undefined;
  const parsed = new URL(trimmed);
  if (parsed.username || parsed.password) {
    parsed.username = "";
    parsed.password = "";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return trimmed;
  if (!parsed.search) return parsed.href;
  const sanitized = new URL(`${parsed.origin}${parsed.pathname}${parsed.hash}`);
  for (const [key, value] of parsed.searchParams) {
    sanitized.searchParams.append(key, isSecretParamName(key) ? "(withheld)" : value);
  }
  return sanitized.href;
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

function isSecretParamName(name: string): boolean {
  const words = name.replace(/([a-z0-9])([A-Z])/gu, "$1 $2").toLowerCase().split(/[^a-z0-9]+/u);
  return words.some((word) => SECRET_PARAM_WORDS.has(word));
}

function canParseUrl(value: string | undefined, base?: URL): value is string {
  return typeof value === "string" && value.length > 0 && URL.canParse(value, base);
}

function tryResolve(value: string, base?: URL): URL | undefined {
  return URL.canParse(value, base) ? new URL(value, base) : undefined;
}
