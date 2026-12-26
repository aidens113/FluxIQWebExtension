// Compact semantic URL and query-parameter delta between before/after action URLs.
// Skips tracking, UTM, session, token, auth, and secret parameters and screens
// remaining path segments, query values, and fragments for secrets/PII.

import { parsedUrl } from "../../shared/parsed-url";
import { containsSecretOrPii } from "./notice-ledger";

const MAX_PARAM_VALUE_CHARS = 48;
const MAX_DIFF_PARTS = 6;
const MAX_URL_DIFF_CHARS = 220;

const SECRET_PARAM_WORDS = new Set([
  "token", "tokens", "accesstoken", "refreshtoken", "idtoken", "jwt", "key", "keys", "apikey",
  "secret", "secrets", "password", "passwd", "pwd", "pass", "passcode", "auth", "authorization",
  "authtoken", "session", "sessionid", "sessid", "sid", "sig", "signature", "code", "otp",
  "credential", "credentials", "ticket", "csrf", "xsrf", "nonce", "oauth", "bearer",
  "email", "mail", "phone", "tel", "ssn", "cvv", "cvc", "pin"
]);

const TRACKING_PARAM_NAMES = new Set([
  "fbclid", "gclid", "gclsrc", "dclid", "gbraid", "wbraid", "msclkid", "ttclid", "twclid",
  "li_fat_id", "yclid", "igshid", "srsltid", "mc_cid", "mc_eid", "mkt_tok", "ref", "ref_",
  "ref_src", "ref_url", "spm", "scm", "aff", "affiliate", "ga", "gl", "hsenc", "hsmi",
  "oly_enc_id", "oly_anon_id", "vero_id", "wickedid", "epik", "sc_cid", "s_kwcid", "tracking",
  "track", "trk", "_", "_ga", "_gl", "_hsenc", "_hsmi", "_openstat", "_bta_tid", "_bta_c",
  "qid", "crid", "dib", "dib_tag", "psc", "linkcode", "adid", "adgroup", "adgroupid",
  "campaignid", "loc_physical_ms", "loc_interest_ms", "jsessionid", "phpsessid", "aspsessionid"
]);

const TRACKING_PARAM_PREFIXES = ["utm_", "mtm_", "pk_", "hsa_", "itm_", "_branch_", "pd_rd_", "pf_rd_", "oly_"];

type RecordedTransition = { readonly beforeUrl: string; readonly afterUrl: string; readonly diff: string | undefined };

let lastObservedUrl: string | undefined;
let lastTransition: RecordedTransition | undefined;

/** Compares pathname, non-tracking/non-secret query params, and safe hash; returns undefined if unchanged. */
export function computeSemanticUrlDiff(beforeUrl: string | undefined, afterUrl: string | undefined): string | undefined {
  const before = parseSafeHttpUrl(beforeUrl);
  const after = parseSafeHttpUrl(afterUrl);
  if (!before || !after) return undefined;

  const sameOrigin = before.origin === after.origin;
  const queryDiff = diffQueryParams(before.searchParams, after.searchParams);
  let result: string | undefined;
  if (!sameOrigin || before.pathname !== after.pathname) {
    const toLabel = sameOrigin ? sanitizePath(after.pathname) : `${after.origin}${sanitizePath(after.pathname)}`;
    const pathPart = `path: ${sanitizePath(before.pathname)} -> ${toLabel}`;
    result = queryDiff ? `${pathPart} (${queryDiff})` : pathPart;
  } else if (queryDiff) {
    result = queryDiff;
  } else if (before.hash !== after.hash && !isUnsafeHash(before.hash) && !isUnsafeHash(after.hash)) {
    result = `hash: ${before.hash ? clipValue(before.hash) : "(none)"} -> ${after.hash ? clipValue(after.hash) : "(none)"}`;
  }
  if (!result) return undefined;
  return result.length <= MAX_URL_DIFF_CHARS ? result : `${result.slice(0, MAX_URL_DIFF_CHARS - 1).trimEnd()}…`;
}

/** Updates `lastObservedUrl` at action start and clears the prior action's delta. */
export function recordActionUrlStart(url: string | undefined): void {
  lastObservedUrl = url;
  lastTransition = undefined;
}

/** Records an action URL transition, updates `lastObservedUrl`, and caches its semantic diff. */
export function recordActionUrlTransition(beforeUrl: string | undefined, afterUrl: string | undefined): string | undefined {
  lastObservedUrl = afterUrl ?? beforeUrl;
  if (!beforeUrl || !afterUrl) {
    lastTransition = undefined;
    return undefined;
  }
  const diff = computeSemanticUrlDiff(beforeUrl, afterUrl);
  lastTransition = { beforeUrl, afterUrl, diff };
  return diff;
}

/** Returns the latest action URL diff, recomputing on same-origin SPA pushes before capture. */
export function readActionUrlDiff(currentUrl?: string): string | undefined {
  if (!lastTransition) return undefined;
  if (!currentUrl || currentUrl === lastTransition.afterUrl) return lastTransition.diff;
  const recorded = parseSafeHttpUrl(lastTransition.afterUrl);
  const current = parseSafeHttpUrl(currentUrl);
  if (!recorded || !current || recorded.origin !== current.origin) return undefined;
  return computeSemanticUrlDiff(lastTransition.beforeUrl, currentUrl);
}

/** Returns the latest URL observed at action start or end. */
export function readLastObservedUrl(): string | undefined {
  return lastObservedUrl;
}

/** Resets module-level URL tracking state (for test isolation). */
export function clearActionUrlDiff(): void {
  lastObservedUrl = undefined;
  lastTransition = undefined;
}

function parseSafeHttpUrl(raw: string | undefined): URL | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const url = parsedUrl(trimmed);
  return url && (url.protocol === "http:" || url.protocol === "https:") ? url : undefined;
}

function isSkippedParamKey(name: string): boolean {
  const lower = name.toLowerCase();
  if (TRACKING_PARAM_NAMES.has(lower) || TRACKING_PARAM_PREFIXES.some((p) => lower.startsWith(p))) return true;
  const words = name.replace(/([a-z0-9])([A-Z])/gu, "$1 $2").toLowerCase().split(/[^a-z0-9]+/u);
  return words.some((word) => SECRET_PARAM_WORDS.has(word));
}

function hasSkippedParam(params: URLSearchParams): boolean {
  for (const [key] of params) {
    if (isSkippedParamKey(key)) return true;
  }
  return false;
}

function isUnsafeValue(value: string): boolean {
  if (containsSecretOrPii(value)) return true;
  const nested = parseSafeHttpUrl(value);
  return nested !== undefined && hasSkippedParam(nested.searchParams);
}

function collectSemanticParams(params: URLSearchParams): { safe: Map<string, string>; unsafeKeys: Set<string> } {
  const grouped = new Map<string, string[]>();
  const unsafeKeys = new Set<string>();
  for (const [key, value] of params) {
    if (isSkippedParamKey(key)) continue;
    if (isUnsafeValue(value)) {
      unsafeKeys.add(key);
      grouped.delete(key);
      continue;
    }
    if (unsafeKeys.has(key)) continue;
    const list = grouped.get(key) ?? [];
    list.push(value);
    grouped.set(key, list);
  }
  const safe = new Map<string, string>();
  for (const [key, values] of grouped) safe.set(key, values.join("|"));
  return { safe, unsafeKeys };
}

function diffQueryParams(beforeParams: URLSearchParams, afterParams: URLSearchParams): string | undefined {
  const before = collectSemanticParams(beforeParams);
  const after = collectSemanticParams(afterParams);
  const parts: string[] = [];
  for (const [key, afterVal] of after.safe) {
    if (before.unsafeKeys.has(key)) continue;
    if (!before.safe.has(key)) {
      parts.push(afterVal ? `+${key}=${clipValue(afterVal)}` : `+${key}`);
    } else if (before.safe.get(key) !== afterVal) {
      parts.push(`${key}: ${clipValue(before.safe.get(key)!)}->${clipValue(afterVal)}`);
    }
  }
  for (const key of before.safe.keys()) {
    if (!after.safe.has(key) && !after.unsafeKeys.has(key)) parts.push(`-${key}`);
  }
  if (parts.length === 0) return undefined;
  return parts.length <= MAX_DIFF_PARTS
    ? parts.join(", ")
    : `${parts.slice(0, MAX_DIFF_PARTS).join(", ")} (+${parts.length - MAX_DIFF_PARTS} more)`;
}

function clipValue(value: string): string {
  return value.length <= MAX_PARAM_VALUE_CHARS ? value : `${value.slice(0, MAX_PARAM_VALUE_CHARS - 1)}…`;
}

function sanitizePath(pathname: string): string {
  return pathname.split("/").map((segment) => {
    if (!segment) return "";
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      decoded = segment;
    }
    return containsSecretOrPii(decoded) || containsSecretOrPii(segment) ? "(redacted)" : segment;
  }).join("/") || "/";
}

function isUnsafeHash(hash: string): boolean {
  if (!hash) return false;
  if (containsSecretOrPii(hash)) return true;
  const body = hash.startsWith("#") ? hash.slice(1) : hash;
  return body.includes("=") && hasSkippedParam(new URLSearchParams(body));
}
