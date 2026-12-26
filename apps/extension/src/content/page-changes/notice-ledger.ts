// Passive ring-buffer sensing `[aria-live="polite"|"assertive"]`, `[role="alert"]`,
// and `[role="status"]` text mutations across the document. Never intercepts
// network bodies; screens every candidate notice for secrets and PII before storage.

import { ownedUiHosts } from "../owned-ui";
import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../sensitive-text";

const MAX_NOTICES = 5;
const NOTICE_TTL_MS = 10_000;
const MAX_NOTICE_CHARS = 160;
const MAX_LIVE_REGION_TEXT_CHARS = 400;
const LIVE_REGION_SELECTOR = '[aria-live="polite"], [aria-live="assertive"], [role="alert"], [role="status"]';
const OBSERVE_OPTIONS: MutationObserverInit = {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ["aria-live", "role"]
};
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const HAS_ALNUM_PATTERN = /[\p{L}\p{N}]/u;

const SECRET_OR_PII_PATTERNS: readonly RegExp[] = [
  /\b[^\s@]+@[^\s@]+\.[^\s@]{2,}\b/u,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\b/u,
  /\bbearer\s+[A-Za-z0-9._~+/=-]{8,}/iu,
  /\b(?:sk|pk|ghp|gho|ghu|ghs|ghr|glpat|xox[baprs]|AKIA|AIza)[A-Za-z0-9_-]{12,}\b/u,
  /\b(?:password|passwd|pwd|passcode|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|auth[_-]?token|client[_-]?secret|session[_-]?id|secret|token|otp|verification\s+code|cvv|cvc)\s*[:=]\s*\S+/iu,
  /\b(?:otp|passcode|verification\s+code|security\s+code|one[- ]time\s+(?:code|password|pin)|auth\s+code)\b.*\b\d{4,8}\b/iu,
  /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/u,
  /(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)/u,
  /(?<!\d)(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}(?!\d)/u,
  /https?:\/\/[^\s:@/]+:[^\s@/]+@/iu,
  /[?&](?:token|access_token|id_token|api_key|apikey|secret|password|passwd|pwd|auth|session|sessionid|sid|sig|signature|code|otp|credential|ticket)=/iu,
  /\b[a-f0-9]{32,}\b/iu,
  /\b(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*[A-Z])(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{24,}\b/u
];

type NoticeEntry = { readonly text: string; readonly atMs: number };

let observer: MutationObserver | undefined;
let observedDoc: Document | undefined;
let observedRoots = new WeakSet<Node>();
let noticeEntries: NoticeEntry[] = [];

/** Returns true when `text` may expose credentials, tokens, payment data, emails, SSNs, or phone numbers. */
export function containsSecretOrPii(text: string): boolean {
  return SECRET_OR_PII_PATTERNS.some((pattern) => pattern.test(text));
}

/** Lazily attaches a passive `MutationObserver` watching live regions and alert/status roles in `doc`. */
export function ensureNoticeObserver(doc?: Document): void {
  const targetDoc = doc ?? (typeof document !== "undefined" ? document : undefined);
  if (!targetDoc || typeof MutationObserver !== "function") return;
  if (observer && observedDoc === targetDoc) return;
  if (observer) disconnectCurrentObserver();

  const watched = new MutationObserver((records) => {
    handleNoticeMutations(records, Date.now());
  });
  observer = watched;
  observedDoc = targetDoc;
  observedRoots = new WeakSet<Node>();
  watched.observe(targetDoc, OBSERVE_OPTIONS);
  if (targetDoc.documentElement) observeOpenShadowRoots(targetDoc.documentElement);
}

/** Drains pending records, prunes expired entries, and returns up to 5 distinct screened notices within 10s. */
export function readRecentNotices(nowMs = Date.now()): string[] {
  if (observer && typeof observer.takeRecords === "function") {
    handleNoticeMutations(observer.takeRecords(), nowMs);
  }
  pruneExpired(nowMs);
  return noticeEntries.map((entry) => entry.text);
}

/** Disconnects any active observer and empties the notice ring buffer (for tests). */
export function clearNoticeLedger(): void {
  disconnectCurrentObserver();
  noticeEntries = [];
}

function disconnectCurrentObserver(): void {
  observer?.disconnect?.();
  observer = undefined;
  observedDoc = undefined;
  observedRoots = new WeakSet<Node>();
}

function handleNoticeMutations(records: readonly MutationRecord[], nowMs: number): void {
  const seenRegions = new Set<Element>();
  for (const record of records) {
    if (isOwnedUiRecord(record)) continue;
    if (record.type === "characterData") {
      const region = nearestLiveRegion(record.target);
      if (region) seenRegions.add(region);
      continue;
    }
    if (record.type === "attributes" && isElementLike(record.target) && isLiveRegionElement(record.target)) {
      seenRegions.add(record.target);
      continue;
    }
    if (record.type !== "childList") continue;
    const added = Array.from(record.addedNodes ?? []);
    if (added.length === 0) continue;
    if (added.some((node) => !isAriaLiveOffNode(node))) {
      const targetRegion = nearestLiveRegion(record.target);
      if (targetRegion) seenRegions.add(targetRegion);
    }
    collectAddedLiveRegions(added, seenRegions);
  }
  for (const region of seenRegions) {
    const text = extractSafeNoticeText(region);
    if (text) recordNotice(text, nowMs);
  }
}

function collectAddedLiveRegions(added: readonly Node[], seenRegions: Set<Element>): void {
  for (const node of added) {
    if (!isElementLike(node)) continue;
    observeOpenShadowRoots(node);
    if (isAriaLiveOffNode(node)) continue;
    const region = isLiveRegionElement(node) ? node : nearestLiveRegion(node);
    if (region) seenRegions.add(region);
    if (typeof node.querySelectorAll !== "function") continue;
    for (const nested of node.querySelectorAll(LIVE_REGION_SELECTOR)) {
      if (isElementLike(nested) && isLiveRegionElement(nested) && !isInsideAriaLiveOff(nested, node)) {
        seenRegions.add(nested);
      }
    }
  }
}

function observeOpenShadowRoots(root: Element): void {
  if (!observer) return;
  const candidates: Element[] = [root];
  if (typeof root.querySelectorAll === "function") candidates.push(...Array.from(root.querySelectorAll("*")));
  for (const el of candidates) {
    const shadow = (el as Element & { shadowRoot?: ShadowRoot | null }).shadowRoot;
    if (!shadow || observedRoots.has(shadow)) continue;
    observedRoots.add(shadow);
    observer.observe(shadow, OBSERVE_OPTIONS);
  }
}

function isOwnedUiRecord(record: MutationRecord): boolean {
  if (record.type !== "childList") return ownedUiHosts.ownsHost(record.target);
  const nodes = [...Array.from(record.addedNodes ?? []), ...Array.from(record.removedNodes ?? [])];
  return nodes.length > 0 && nodes.every((node) => ownedUiHosts.ownsHost(node));
}

function isElementLike(node: Node | null | undefined): node is Element {
  if (!node) return false;
  return node.nodeType === ELEMENT_NODE
    || (typeof (node as Partial<Element>).getAttribute === "function" && typeof (node as Partial<Element>).tagName === "string");
}

function isLiveRegionElement(el: Element): boolean {
  if (typeof el.getAttribute !== "function") return false;
  const live = el.getAttribute("aria-live")?.trim().toLowerCase();
  if (live === "polite" || live === "assertive") return true;
  const role = el.getAttribute("role")?.trim().toLowerCase();
  return role === "alert" || role === "status";
}

function isAriaLiveOffNode(node: Node | null | undefined): boolean {
  return isElementLike(node) && node.getAttribute?.("aria-live")?.trim().toLowerCase() === "off";
}

function isInsideAriaLiveOff(el: Element, stopAt?: Element): boolean {
  for (let cur: Node | null | undefined = el; cur && cur !== stopAt; cur = cur.parentElement ?? cur.parentNode) {
    if (isAriaLiveOffNode(cur)) return true;
  }
  return false;
}

function nearestLiveRegion(start: Node | null | undefined): Element | undefined {
  for (let cur: Node | null | undefined = start; cur; cur = cur.parentElement ?? cur.parentNode) {
    if (isElementLike(cur)) {
      if (isAriaLiveOffNode(cur)) return undefined;
      if (isLiveRegionElement(cur)) return cur;
    } else if (cur.nodeType !== TEXT_NODE && !cur.parentElement && !cur.parentNode) {
      return undefined;
    }
  }
  return undefined;
}

function extractSafeNoticeText(el: Element): string | undefined {
  if (el.isConnected === false || el.hasAttribute?.("hidden")) return undefined;
  if (el.getAttribute?.("aria-hidden")?.trim().toLowerCase() === "true") return undefined;
  if (isHiddenByStyle(el)) return undefined;
  if (typeof el.tagName === "string" && typeof el.getAttribute === "function" && isWithinSensitiveControl(el)) {
    return undefined;
  }
  const collapsed = readRegionText(el).replace(/\s+/gu, " ").trim();
  if (!collapsed || !HAS_ALNUM_PATTERN.test(collapsed)) return undefined;
  if (collapsed.length > MAX_LIVE_REGION_TEXT_CHARS || containsSecretOrPii(collapsed)) return undefined;
  if (collapsed.length <= MAX_NOTICE_CHARS) return collapsed;
  const slice = collapsed.slice(0, MAX_NOTICE_CHARS - 1);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace >= MAX_NOTICE_CHARS / 2 ? slice.slice(0, lastSpace) : slice).trimEnd()}…`;
}

function isHiddenByStyle(el: Element): boolean {
  const view = el.ownerDocument?.defaultView as (Window & { getComputedStyle?: typeof getComputedStyle }) | null | undefined;
  const styleFn = typeof view?.getComputedStyle === "function"
    ? view.getComputedStyle.bind(view)
    : typeof getComputedStyle === "function" ? getComputedStyle : undefined;
  if (!styleFn) return false;
  const style = styleFn(el);
  return style.display === "none" || style.visibility === "hidden";
}

function readRegionText(el: Element): string {
  if (typeof el.tagName !== "string" || typeof el.getAttribute !== "function") return el.textContent ?? "";
  if (typeof el.querySelector === "function" && el.querySelector('[aria-live="off"]')) {
    return textSkippingLiveOff(el);
  }
  return textOutsideSensitiveControls(el);
}

function textSkippingLiveOff(root: Element): string {
  let out = "";
  for (const child of Array.from(root.childNodes ?? [])) {
    if (child.nodeType === TEXT_NODE) out += child.nodeValue ?? "";
    else if (isElementLike(child) && !isAriaLiveOffNode(child)) out += readRegionText(child);
  }
  return out;
}

function recordNotice(text: string, nowMs: number): void {
  pruneExpired(nowMs);
  const existingIdx = noticeEntries.findIndex((entry) => entry.text === text);
  if (existingIdx >= 0) noticeEntries.splice(existingIdx, 1);
  noticeEntries.push({ text, atMs: nowMs });
  if (noticeEntries.length > MAX_NOTICES) noticeEntries.splice(0, noticeEntries.length - MAX_NOTICES);
}

function pruneExpired(nowMs: number): void {
  noticeEntries = noticeEntries.filter((entry) => nowMs - entry.atMs <= NOTICE_TTL_MS && entry.atMs <= nowMs);
}
