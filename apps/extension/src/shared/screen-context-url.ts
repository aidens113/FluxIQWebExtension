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

/** Screens a document URL for view context/history, stripping embedded credentials and secret parameter values. */
export function screenContextUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed || !URL.canParse(trimmed)) return undefined;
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

const NON_SECRET_SORT_PARAMS = new Set([
  "sort.key", "sort_key", "sortkey",
  "order.key", "order_key", "orderkey",
  "filter.key", "facet.key"
]);

function isSecretParamName(name: string): boolean {
  if (NON_SECRET_SORT_PARAMS.has(name.trim().toLowerCase())) return false;
  const words = name.replace(/([a-z0-9])([A-Z])/gu, "$1 $2").toLowerCase().split(/[^a-z0-9]+/u);
  return words.some((word) => SECRET_PARAM_WORDS.has(word));
}
