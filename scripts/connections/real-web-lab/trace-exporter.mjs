// Moonshot #2: Live-lab to offline trace-replay exporter.
// Produces deterministic, fail-closed PII- and secret-scrubbed OfflineTraceBundle JSON
// compatible with Core's trace-replay-simulator.ts (zero LLM calls).

import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const OFFLINE_TRACE_FORMAT_VERSION = 1;
export const REDACTED_PARAM_SENTINEL = "[REDACTED]";

const EMAIL_SENTINEL = "[REDACTED_EMAIL]";
const PHONE_SENTINEL = "[REDACTED_PHONE]";
const DIGITS_SENTINEL = "[REDACTED_DIGITS]";
const DEFAULT_ENVIRONMENT_ID = "web-automation";
const DEFAULT_INDUSTRY = "unknown";
const DEFAULT_SUITE = "default";
const MIN_LONG_DIGIT_RUN = 9;
const MIN_CARD_DIGITS = 13;
const MAX_CARD_DIGITS = 19;
const MIN_PHONE_DIGITS = 10;
const MAX_PHONE_DIGITS = 15;
const TEMP_HASH_HEX_LEN = 12;

const CORE_SECRET_TOKENS = [
  "apikey", "auth", "authorization", "bearer", "cookie", "cookies",
  "credential", "credentials", "csrf", "cvc", "cvv", "jwt", "mfa",
  "otp", "passphrase", "passwd", "password", "pin", "pwd", "secret",
  "sessionid", "sid", "ssn", "token", "totp", "xsrf"
];

const SENSITIVE_KEY_TOKENS = new Set(CORE_SECRET_TOKENS);
const SENSITIVE_KEY_EXACT = new Set([
  ...CORE_SECRET_TOKENS,
  "api", "cardnumber", "clientsecret", "creditcard", "csc", "idtoken",
  "pan", "privatekey", "proxyauthorization", "refreshtoken", "session", "setcookie"
]);

const SENSITIVE_QUERY_KEYS = new Set([
  "access_token", "api_key", "apikey", "auth", "authorization", "bearer",
  "client_secret", "code", "cookie", "csrf", "cvv", "email", "id_token",
  "jwt", "key", "mobile", "nonce", "otp", "passwd", "password", "phone",
  "pwd", "refresh_token", "secret", "session", "session_id", "sessionid",
  "sid", "sig", "signature", "ssn", "state", "tel", "token",
  "x-amz-credential", "x-amz-security-token", "x-amz-signature", "xsrf"
]);

const URL_FIELD_KEYS = new Set([
  "actionurl", "href", "pageurl", "redirect", "redirecturl",
  "returnurl", "src", "starturl", "targeturl", "url"
]);

const SECRET_INPUT_TYPES = new Set(["password"]);
const SECRET_AUTOCOMPLETE_RE = /\b(?:current-password|new-password|one-time-code|cc-number|cc-csc|cc-exp)\b/iu;
const SECRET_LABEL_RE = /^(?:current[-_ ]?)?(?:password|passwd|otp|cvv|cvc|ssn)$/iu;
const SPECIAL_SCHEME_RE = /^(?:https?|wss?|ftp|file):$/iu;
const OPAQUE_URL_RE = /^([a-z][a-z0-9+.-]*):([^?#]*)(\?[^#]*)?(#.*)?$/iu;
const CLEAN_SIG_RE = /^(?:[a-z0-9_-]+:)?[0-9a-f]{16,128}$/iu;
const EMBEDDED_URL_RE = /https?:\/\/[^\s"'<>)]+/giu;
const BEARER_OR_BASIC_RE = /\b(bearer|basic)\s+(?!\[REDACTED\])([A-Za-z0-9._~+/=-]{6,})/giu;
const INLINE_SECRET_RE = /\b(password|passwd|pwd|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|authorization|set-cookie|cookie|secret|token|otp|cvv|ssn)\s*([:=])\s*(?!\[REDACTED\])([^\s,;'"&]+)/giu;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/gu;
const API_KEY_PREFIX_RE = /\b(?:sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{16,}|gho_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/gu;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gu;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/gu;
const PHONE_CANDIDATE_RE = /(?<![A-Za-z0-9])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]\d{3,4}(?![A-Za-z0-9])/gu;
const CARD_CANDIDATE_RE = /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/gu;
const LONG_DIGIT_RE = /\d{9,}/gu;

const POST_SCAN_LEAK_PATTERNS = [
  { label: "email", re: EMAIL_RE },
  { label: "jwt", re: JWT_RE },
  { label: "api_key_prefix", re: API_KEY_PREFIX_RE },
  { label: "bearer_token", re: BEARER_OR_BASIC_RE },
  { label: "inline_secret", re: INLINE_SECRET_RE },
  { label: "ssn", re: SSN_RE }
];

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const isUnsafeProtoKey = (key) => key === "__proto__" || key === "constructor" || key === "prototype";
const isUrlKey = (key) => URL_FIELD_KEYS.has(String(key).toLowerCase().replace(/[^a-z0-9]/gu, ""));
const isEnvironmentNodeCandidate = (v) => isPlainObject(v) && typeof v.ref === "string" && isPlainObject(v.attributes);

function isPlainObject(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalizeSlug(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.trim().toLowerCase()
    .replace(/[^a-z0-9_.-]+/gu, "-")
    .replace(/\.+/gu, ".")
    .replace(/^[-._]+|[-._]+$/gu, "");
  return !cleaned || cleaned === "." || cleaned === ".." ? fallback : cleaned;
}

function isSensitiveKey(key) {
  const lowered = String(key).toLowerCase();
  const compact = lowered.replace(/[^a-z0-9]/gu, "");
  if (SENSITIVE_KEY_EXACT.has(compact)) return true;
  const parts = String(key).replace(/([a-z0-9])([A-Z])/gu, "$1_$2").toLowerCase().split(/[^a-z0-9]+/u).filter(Boolean);
  if (parts.some((part) => SENSITIVE_KEY_TOKENS.has(part))) return true;
  return compact.includes("apikey") || compact.includes("password") || compact.includes("secret")
    || compact.includes("cookie") || compact.includes("token");
}

function isSensitiveQueryKey(key) {
  const lowered = String(key).toLowerCase();
  return SENSITIVE_QUERY_KEYS.has(lowered) || isSensitiveKey(lowered);
}

function countDigits(text) {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 48 && code <= 57) count += 1;
  }
  return count;
}

function scrubPlainText(text, state) {
  let out = text;
  const bump = (replacement) => (...args) => {
    state.redactionCount += 1;
    return typeof replacement === "function" ? replacement(...args) : replacement;
  };
  out = out.replace(BEARER_OR_BASIC_RE, bump((_m, scheme) => `${scheme} ${REDACTED_PARAM_SENTINEL}`));
  out = out.replace(JWT_RE, bump(REDACTED_PARAM_SENTINEL));
  out = out.replace(API_KEY_PREFIX_RE, bump(REDACTED_PARAM_SENTINEL));
  out = out.replace(INLINE_SECRET_RE, bump((_m, key, sep) => `${key}${sep}${REDACTED_PARAM_SENTINEL}`));
  out = out.replace(EMAIL_RE, bump(EMAIL_SENTINEL));
  out = out.replace(SSN_RE, bump(REDACTED_PARAM_SENTINEL));
  out = out.replace(CARD_CANDIDATE_RE, (candidate) => {
    const digits = countDigits(candidate);
    if (digits < MIN_CARD_DIGITS || digits > MAX_CARD_DIGITS) return candidate;
    state.redactionCount += 1;
    return DIGITS_SENTINEL;
  });
  out = out.replace(PHONE_CANDIDATE_RE, (candidate) => {
    const digits = countDigits(candidate);
    if (digits < MIN_PHONE_DIGITS || digits > MAX_PHONE_DIGITS) return candidate;
    state.redactionCount += 1;
    return PHONE_SENTINEL;
  });
  out = out.replace(LONG_DIGIT_RE, (candidate) => {
    if (candidate.length < MIN_LONG_DIGIT_RUN) return candidate;
    state.redactionCount += 1;
    return DIGITS_SENTINEL;
  });
  return out;
}

function decodeURIComponentSafe(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function filterQueryEntries(entries, state) {
  const kept = [];
  for (const [k, v] of entries) {
    if (isSensitiveQueryKey(k)) {
      state.redactionCount += 1;
      continue;
    }
    const beforeKey = state.redactionCount;
    scrubPlainText(k, state);
    if (state.redactionCount > beforeKey) continue;
    const beforeVal = state.redactionCount;
    const scrubbedVal = scrubPlainText(v, state);
    if (state.redactionCount > beforeVal) continue;
    kept.push(`${encodeURIComponent(k)}=${encodeURIComponent(scrubbedVal)}`);
  }
  return kept;
}

function scrubHashFragment(rawHash, state) {
  if (!rawHash) return "";
  if (rawHash.includes("=")) {
    const keptHash = filterQueryEntries(new URLSearchParams(rawHash).entries(), state);
    return keptHash.length > 0 ? `#${keptHash.join("&")}` : "";
  }
  const cleanHash = scrubPlainText(decodeURIComponentSafe(rawHash), state);
  return cleanHash ? `#${cleanHash}` : "";
}

function scrubOpaqueUrlString(rawUrl, state) {
  const trimmed = rawUrl.trim();
  const match = OPAQUE_URL_RE.exec(trimmed);
  if (!match) return scrubPlainText(trimmed, state);
  const [, scheme, body = "", rawSearch = "", rawHash = ""] = match;
  const cleanBody = /^https?:\/\//iu.test(body)
    ? scrubString(body, state, false)
    : scrubPlainText(decodeURIComponentSafe(body), state);
  let cleanSearch = "";
  if (rawSearch.length > 1) {
    const kept = filterQueryEntries(new URLSearchParams(rawSearch.slice(1)).entries(), state);
    cleanSearch = kept.length > 0 ? `?${kept.join("&")}` : "";
  }
  const cleanHash = rawHash.length > 1 ? scrubHashFragment(rawHash.slice(1), state) : "";
  return `${scheme}:${cleanBody}${cleanSearch}${cleanHash}`;
}

function scrubUrlString(rawUrl, state) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return scrubPlainText(rawUrl, state);
  }
  // Opaque-path URLs (mailto:, data:, javascript:, sip:, etc.) silently ignore pathname assignment.
  if (!SPECIAL_SCHEME_RE.test(parsed.protocol)) {
    return scrubOpaqueUrlString(rawUrl, state);
  }
  if (parsed.username) {
    parsed.username = "";
    state.redactionCount += 1;
  }
  if (parsed.password) {
    parsed.password = "";
    state.redactionCount += 1;
  }
  if (parsed.pathname) {
    parsed.pathname = parsed.pathname.split("/")
      .map((seg) => scrubPlainText(decodeURIComponentSafe(seg), state))
      .join("/");
  }
  if (parsed.search) {
    const kept = filterQueryEntries(parsed.searchParams.entries(), state);
    parsed.search = kept.length > 0 ? `?${kept.join("&")}` : "";
  }
  if (parsed.hash) {
    parsed.hash = scrubHashFragment(parsed.hash.slice(1), state);
  }
  return parsed.toString();
}

function scrubString(text, state, forceUrl = false) {
  if (forceUrl) return scrubUrlString(text, state);
  return scrubPlainText(text.replace(EMBEDDED_URL_RE, (match) => scrubUrlString(match, state)), state);
}

function nodeLooksSecretInput(node) {
  const attrs = node.attributes;
  if (typeof attrs.type === "string" && SECRET_INPUT_TYPES.has(attrs.type.toLowerCase())) return true;
  if (typeof attrs.autocomplete === "string" && SECRET_AUTOCOMPLETE_RE.test(attrs.autocomplete)) return true;
  return ["name", "id", "label"].some((key) => typeof attrs[key] === "string" && SECRET_LABEL_RE.test(attrs[key].trim()));
}

function scrubEnvironmentNode(node, state, active) {
  if (active.has(node)) throw new Error("trace_exporter.circular_reference: EnvironmentNode contains a circular reference.");
  active.add(node);
  try {
    const secretNames = new Set(Array.isArray(node.secret) ? node.secret.filter((n) => typeof n === "string") : []);
    if (nodeLooksSecretInput(node) && Object.hasOwn(node.attributes, "value")) secretNames.add("value");
    const cleanAttrs = [];
    for (const [key, val] of Object.entries(node.attributes)) {
      if (isUnsafeProtoKey(key) || val === undefined) continue;
      if (secretNames.has(key) || isSensitiveKey(key)) {
        secretNames.add(key);
        state.redactionCount += 1;
        continue;
      }
      const cleanKey = scrubPlainText(key, state);
      if (isUnsafeProtoKey(cleanKey)) continue;
      cleanAttrs.push([cleanKey, scrubJsonValue(val, state, active, isUrlKey(key))]);
    }
    cleanAttrs.sort((a, b) => cmp(a[0], b[0]));
    const out = { ref: scrubPlainText(node.ref, state), attributes: Object.fromEntries(cleanAttrs) };
    if (secretNames.size > 0) out.secret = [...secretNames].map((name) => scrubPlainText(name, state)).sort(cmp);
    if (Array.isArray(node.actions)) {
      out.actions = node.actions.filter((act) => typeof act === "string").map((act) => scrubPlainText(act, state));
    }
    if (node.hidden === true) out.hidden = true;
    if (Array.isArray(node.children) && node.children.length > 0) {
      out.children = node.children.map((child) => {
        if (!isEnvironmentNodeCandidate(child)) throw new Error("trace_exporter.invalid_node: EnvironmentNode child is malformed.");
        return scrubEnvironmentNode(child, state, active);
      });
    }
    return out;
  } finally {
    active.delete(node);
  }
}

function scrubEnvironmentView(view, state) {
  if (!isPlainObject(view) || !Array.isArray(view.nodes)) {
    throw new Error("trace_exporter.missing_full_view: EnvironmentView must include a nodes array.");
  }
  const active = new WeakSet();
  const nodes = view.nodes.map((node) => {
    if (!isEnvironmentNodeCandidate(node)) {
      throw new Error("trace_exporter.invalid_node: EnvironmentView node must include string ref and attributes object.");
    }
    return scrubEnvironmentNode(node, state, active);
  });
  const out = { nodes, settled: Boolean(view.settled) };
  if (isPlainObject(view.context)) {
    const cleanContext = [];
    for (const [k, v] of Object.entries(view.context)) {
      if (isUnsafeProtoKey(k) || v === undefined) continue;
      if (isSensitiveKey(k)) {
        cleanContext.push([k, REDACTED_PARAM_SENTINEL]);
        state.redactionCount += 1;
        continue;
      }
      const cleanKey = scrubPlainText(k, state);
      if (isUnsafeProtoKey(cleanKey)) continue;
      cleanContext.push([cleanKey, scrubString(String(v), state, isUrlKey(k))]);
    }
    cleanContext.sort((a, b) => cmp(a[0], b[0]));
    if (cleanContext.length > 0) out.context = Object.fromEntries(cleanContext);
  }
  return out;
}

function scrubJsonValue(value, state, active, forceUrl = false) {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`trace_exporter.non_finite_number: Encountered ${String(value)}.`);
    return value;
  }
  if (typeof value === "string") return scrubString(value, state, forceUrl);
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new Error(`trace_exporter.unsupported_value_type: Cannot serialize ${typeof value}.`);
  }
  if (active.has(value)) throw new Error("trace_exporter.circular_reference: Value contains a circular reference.");
  active.add(value);
  try {
    if (Array.isArray(value)) return value.map((item) => (item === undefined ? null : scrubJsonValue(item, state, active, false)));
    if (isEnvironmentNodeCandidate(value)) return scrubEnvironmentNode(value, state, active);
    if (!isPlainObject(value)) throw new Error("trace_exporter.unsupported_object: Value is not a plain JSON object.");
    const entries = [];
    for (const [k, v] of Object.entries(value)) {
      if (isUnsafeProtoKey(k) || v === undefined) continue;
      if (isSensitiveKey(k)) {
        entries.push([k, REDACTED_PARAM_SENTINEL]);
        state.redactionCount += 1;
        continue;
      }
      const cleanKey = scrubPlainText(k, state);
      if (isUnsafeProtoKey(cleanKey)) continue;
      entries.push([cleanKey, scrubJsonValue(v, state, active, isUrlKey(k))]);
    }
    entries.sort((a, b) => cmp(a[0], b[0]));
    return Object.fromEntries(entries);
  } finally {
    active.delete(value);
  }
}

function collectNodesByRef(nodes, map) {
  for (const node of nodes) {
    map.set(node.ref, node);
    if (Array.isArray(node.children)) collectNodesByRef(node.children, map);
  }
}

function scrubParams(rawParams, targetNode, declaredRedactedKeys, state) {
  const input = isPlainObject(rawParams) ? rawParams : {};
  const secretNames = new Set(targetNode?.secret ?? []);
  const redactValueText = secretNames.has("value");
  const redactedSet = new Set(Array.isArray(declaredRedactedKeys) ? declaredRedactedKeys.filter((k) => typeof k === "string") : []);
  const active = new WeakSet();
  const entries = [];
  for (const [k, v] of Object.entries(input)) {
    if (isUnsafeProtoKey(k) || v === undefined) continue;
    if (secretNames.has(k) || (redactValueText && (k === "text" || k === "value")) || isSensitiveKey(k)) {
      entries.push([k, REDACTED_PARAM_SENTINEL]);
      redactedSet.add(k);
      if (v !== REDACTED_PARAM_SENTINEL) state.redactionCount += 1;
      continue;
    }
    const cleanKey = scrubPlainText(k, state);
    if (isUnsafeProtoKey(cleanKey)) continue;
    entries.push([cleanKey, scrubJsonValue(v, state, active, isUrlKey(k))]);
  }
  entries.sort((a, b) => cmp(a[0], b[0]));
  return {
    params: Object.fromEntries(entries),
    redactedParamKeys: [...redactedSet].map((k) => scrubPlainText(k, state)).sort(cmp)
  };
}

function canonicalize(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  const entries = Object.entries(value).filter(([, v]) => v !== undefined).sort((a, b) => cmp(a[0], b[0]));
  return Object.fromEntries(entries.map(([k, v]) => [k, canonicalize(v)]));
}

function resolveBeforeStateSignature(rawSig, cleanBeforeView, state) {
  if (typeof rawSig === "string" && CLEAN_SIG_RE.test(rawSig)) return rawSig;
  if (typeof rawSig === "string" && rawSig.trim().length > 0) {
    const trimmed = rawSig.trim();
    const scrubbed = scrubString(trimmed, state, false);
    if (scrubbed === trimmed && !/\s/u.test(scrubbed)) return scrubbed;
  }
  return `sha256:${createHash("sha256").update(JSON.stringify(canonicalize(cleanBeforeView))).digest("hex")}`;
}

function assertNoResidualLeaks(serializedJson) {
  for (const check of POST_SCAN_LEAK_PATTERNS) {
    check.re.lastIndex = 0;
    if (check.re.test(serializedJson)) {
      throw new Error(`trace_exporter.redaction_failed: Residual ${check.label} pattern remained after scrubbing.`);
    }
  }
}

export function serializeDeterministicBundle(bundle) {
  return `${JSON.stringify(canonicalize(bundle), null, 2)}\n`;
}

function extractRawSteps(recordedSession) {
  if (Array.isArray(recordedSession.recordings)) {
    return recordedSession.recordings.map((rec, idx) => ({
      stepIndex: Number.isInteger(rec.stepIndex) ? rec.stepIndex : idx,
      beforeStateSignature: rec.beforeStateSignature,
      beforeView: rec.beforeView,
      afterView: rec.afterView,
      action: typeof rec.action === "string" ? rec.action : rec.action?.action,
      targetRef: rec.targetRef ?? rec.action?.targetRef ?? rec.action?.params?.target ?? rec.action?.params?.ref,
      params: typeof rec.action === "string" ? rec.params : rec.action?.params,
      redactedParamKeys: rec.redactedParamKeys,
      ok: rec.dispatchResult?.ok ?? rec.ok,
      data: rec.dispatchResult?.data ?? rec.data,
      error: rec.dispatchResult?.error ?? rec.error
    }));
  }
  const source = Array.isArray(recordedSession.transitions)
    ? recordedSession.transitions
    : (Array.isArray(recordedSession.actions) ? recordedSession.actions : []);
  return source.map((item, idx) => ({
    stepIndex: Number.isInteger(item.stepIndex) ? item.stepIndex : (Number.isInteger(item.seq) ? item.seq - 1 : idx),
    beforeStateSignature: item.beforeStateSignature,
    beforeView: item.beforeView,
    afterView: item.afterView,
    action: item.action,
    targetRef: item.targetRef,
    params: item.params,
    redactedParamKeys: item.redactedParamKeys,
    ok: item.ok,
    data: item.data,
    error: item.error
  }));
}

/**
 * Builds a deterministic, fail-closed PII- and secret-scrubbed OfflineTraceBundle
 * compatible with Core's trace-replay-simulator.ts.
 */
export function buildOfflineTraceBundle(recordedSession) {
  if (!isPlainObject(recordedSession)) throw new Error("trace_exporter.invalid_session: recordedSession must be a plain object.");
  const rawTaskId = recordedSession.taskId ?? recordedSession.id;
  if (typeof rawTaskId !== "string" || rawTaskId.trim().length === 0) {
    throw new Error("trace_exporter.missing_task_id: recordedSession requires a non-empty taskId.");
  }
  const rawEnvId = recordedSession.environmentId;
  if (rawEnvId !== undefined && (typeof rawEnvId !== "string" || rawEnvId.trim().length === 0)) {
    throw new Error("trace_exporter.invalid_environment_id: environmentId must be a non-empty string.");
  }
  const rawGoal = recordedSession.goal ?? recordedSession.goalCompile?.goalSpec ?? recordedSession.instruction;
  if (typeof rawGoal !== "string" && !isPlainObject(rawGoal)) {
    throw new Error("trace_exporter.missing_goal: recordedSession requires a string or GoalSpec object goal.");
  }
  const rawSteps = extractRawSteps(recordedSession);
  const rawInitialView = recordedSession.initialView ?? rawSteps[0]?.beforeView;
  if (!isPlainObject(rawInitialView) || !Array.isArray(rawInitialView.nodes)) {
    throw new Error("trace_exporter.missing_full_initial_view: Provide a full EnvironmentView with a nodes array.");
  }

  const state = { redactionCount: 0 };
  const active = new WeakSet();
  const initialView = scrubEnvironmentView(rawInitialView, state);
  let previousAfterView = initialView;
  const transitions = [];

  for (let i = 0; i < rawSteps.length; i += 1) {
    const step = rawSteps[i];
    if (typeof step.action !== "string" || step.action.trim().length === 0) {
      throw new Error(`trace_exporter.invalid_action: Transition ${i} requires a non-empty action name.`);
    }
    const cleanBeforeView = step.beforeView !== undefined ? scrubEnvironmentView(step.beforeView, state) : previousAfterView;
    const nodesByRef = new Map();
    collectNodesByRef(cleanBeforeView.nodes, nodesByRef);
    const targetRef = typeof step.targetRef === "string" && step.targetRef.length > 0
      ? scrubPlainText(step.targetRef, state)
      : undefined;
    const { params, redactedParamKeys } = scrubParams(step.params, targetRef ? nodesByRef.get(targetRef) : undefined, step.redactedParamKeys, state);
    const cleanAfterView = step.afterView !== undefined ? scrubEnvironmentView(step.afterView, state) : cleanBeforeView;
    const transition = {
      stepIndex: step.stepIndex,
      beforeStateSignature: resolveBeforeStateSignature(step.beforeStateSignature, cleanBeforeView, state),
      action: scrubPlainText(step.action, state),
      params,
      ok: Boolean(step.ok),
      afterView: cleanAfterView
    };
    if (targetRef !== undefined) transition.targetRef = targetRef;
    if (redactedParamKeys.length > 0) transition.redactedParamKeys = redactedParamKeys;
    if (step.data !== undefined) transition.data = scrubJsonValue(step.data, state, active, false);
    if (step.error !== undefined) transition.error = scrubString(String(step.error), state, false);
    transitions.push(transition);
    previousAfterView = cleanAfterView;
  }

  const cleanGoal = typeof rawGoal === "string" ? scrubString(rawGoal, state, false) : scrubJsonValue(rawGoal, state, active, false);
  const bundle = {
    formatVersion: OFFLINE_TRACE_FORMAT_VERSION,
    taskId: scrubPlainText(rawTaskId.trim(), state),
    environmentId: rawEnvId !== undefined ? scrubPlainText(rawEnvId.trim(), state) : DEFAULT_ENVIRONMENT_ID,
    goal: cleanGoal,
    initialView,
    transitions,
    industry: normalizeSlug(recordedSession.industry ?? recordedSession.niche, DEFAULT_INDUSTRY),
    suite: normalizeSlug(recordedSession.suite, DEFAULT_SUITE),
    redactionCount: state.redactionCount
  };
  if (recordedSession.inputValues !== undefined) bundle.inputValues = scrubJsonValue(recordedSession.inputValues, state, active, false);
  if (typeof recordedSession.recordedAtMs === "number" && Number.isFinite(recordedSession.recordedAtMs)) bundle.recordedAtMs = recordedSession.recordedAtMs;
  const rawOutcome = recordedSession.outcome ?? recordedSession.status;
  if (typeof rawOutcome === "string" && rawOutcome.trim().length > 0) bundle.outcome = scrubPlainText(rawOutcome.trim(), state);
  if (typeof recordedSession.startUrl === "string" && recordedSession.startUrl.trim().length > 0) {
    bundle.startUrl = scrubUrlString(recordedSession.startUrl.trim(), state);
  }
  bundle.redactionCount = state.redactionCount;

  const serialized = serializeDeterministicBundle(bundle);
  assertNoResidualLeaks(serialized);
  return JSON.parse(serialized);
}

/**
 * Atomically writes a validated OfflineTraceBundle to `<outDir>/<industry>/<suite>--<taskId>.trace.json`.
 */
export async function writeOfflineTraceBundle(bundle, outDir) {
  if (!isPlainObject(bundle) || bundle.formatVersion !== OFFLINE_TRACE_FORMAT_VERSION) {
    throw new Error(`trace_exporter.invalid_bundle: Expected formatVersion ${OFFLINE_TRACE_FORMAT_VERSION}.`);
  }
  const validGoal = typeof bundle.goal === "string" || isPlainObject(bundle.goal);
  if (typeof bundle.taskId !== "string" || typeof bundle.environmentId !== "string" || !validGoal || !isPlainObject(bundle.initialView) || !Array.isArray(bundle.transitions)) {
    throw new Error("trace_exporter.invalid_bundle_shape: Bundle is missing required OfflineTraceBundle fields.");
  }
  if (typeof outDir !== "string" || outDir.trim().length === 0) {
    throw new Error("trace_exporter.invalid_out_dir: outDir must be a non-empty string.");
  }
  const serialized = serializeDeterministicBundle(bundle);
  assertNoResidualLeaks(serialized);
  const targetDir = path.join(outDir, normalizeSlug(bundle.industry, DEFAULT_INDUSTRY));
  const taskSlug = normalizeSlug(bundle.taskId, "task");
  const targetPath = path.join(targetDir, `${normalizeSlug(bundle.suite, DEFAULT_SUITE)}--${taskSlug}.trace.json`);
  const contentSha256 = createHash("sha256").update(serialized).digest("hex");
  const tempPath = path.join(targetDir, `.${taskSlug}.${contentSha256.slice(0, TEMP_HASH_HEX_LEN)}.tmp`);
  await mkdir(targetDir, { recursive: true });
  await writeFile(tempPath, serialized, "utf8");
  await rename(tempPath, targetPath);
  return {
    filePath: targetPath,
    bytes: Buffer.byteLength(serialized, "utf8"),
    redactionCount: typeof bundle.redactionCount === "number" ? bundle.redactionCount : 0,
    contentSha256
  };
}
