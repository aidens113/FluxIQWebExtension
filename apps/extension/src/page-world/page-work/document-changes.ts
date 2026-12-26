// When the document last changed, for the page world's readiness rule
// (`./tracker.ts`, t1094): one `MutationObserver` over the whole document,
// from `document_start` for the document's whole life, so a question asked at
// any moment knows how long the page has been unchanged -- and how long a
// request has been out with nothing drawn around it -- without waiting to find
// out. Nothing of a change is kept but its moment (and per-element flip counts
// to damp oscillating ambient attributes).
//
// Pure ambient motion (transforms, opacity, SVG geometry/paint, tracking/ad
// `data-*` attributes, no-op framework writes, metadata tags, and oscillating
// `class`/visibility toggles) is filtered out so carousels, ads, and animations
// never stall `askPageQuiet()` indefinitely.

export type DocumentChangeKind = "structural" | "attribute";

const STATE_ATTRIBUTES = [
  "hidden",
  "open",
  "disabled",
  "inert",
  "aria-hidden",
  "aria-expanded",
  "aria-busy",
  "aria-selected",
  "aria-current",
  "aria-checked",
  "aria-pressed",
  "aria-modal",
  "aria-invalid",
  "aria-disabled",
  "role"
] as const;

const OBSERVED_ATTRIBUTES = [...STATE_ATTRIBUTES, "class", "style"] as const;
const OBSERVED_ATTRIBUTE_SET = new Set<string>(OBSERVED_ATTRIBUTES);
const NON_CONTENT_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT"]);
const NON_CONTENT_TEXT_PARENTS = new Set(["SCRIPT", "STYLE", "NOSCRIPT"]);
const VISIBILITY_STYLE_HINT = /\b(?:display|visibility|pointer-events)\s*:/iu;
const OSCILLATION_WINDOW_MS = 2_000;
const SOFT_ATTR_MAX_FLIPS = 3;
const STATE_ATTR_MAX_FLIPS = 4;

type FlipEntry = { count: number; since: number };
type FlipTracker = WeakMap<object, Map<string, FlipEntry>>;

/** Calls `changed(kind)` when a structural or meaningful state mutation occurs; false where no observer can watch it. */
export function watchDocumentChanges(
  changed: (kind: DocumentChangeKind) => void,
  now: () => number = defaultNow
): boolean {
  const Observer = typeof MutationObserver === "function" ? MutationObserver : undefined;
  if (Observer === undefined || typeof document === "undefined") return false;
  const flips: FlipTracker = new WeakMap();
  try {
    new Observer((records) => {
      const kind = classifyMutationBatch(records, flips, now());
      if (kind !== undefined) changed(kind);
    }).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: [...OBSERVED_ATTRIBUTES]
    });
    return true;
  } catch {
    /* best-effort: a document that cannot be observed cannot say it is still, and readiness keeps the old second */
    return false;
  }
}

/** Classifies a `MutationObserver` batch as `"structural"`, `"attribute"`, or ignored (`undefined`). */
export function classifyMutationBatch(
  records: readonly MutationRecord[] | undefined,
  flips: FlipTracker,
  at: number
): DocumentChangeKind | undefined {
  // Minimal observer stand-ins invoke the callback without a records array.
  if (!Array.isArray(records)) return "structural";
  let sawAttribute = false;
  for (let i = 0; i < records.length; i += 1) {
    const record = records[i];
    if (!record) continue;
    if (record.type === "childList") {
      if (hasContentChildChange(record)) return "structural";
      continue;
    }
    if (record.type === "characterData") {
      if (!isNonContentTextNode(record.target)) return "structural";
      continue;
    }
    if (record.type === "attributes" && isMeaningfulAttributeMutation(record, flips, at)) {
      sawAttribute = true;
    }
  }
  return sawAttribute ? "attribute" : undefined;
}

function hasContentChildChange(record: MutationRecord): boolean {
  const added = record.addedNodes;
  const removed = record.removedNodes;
  if (added === undefined && removed === undefined) return true;
  return hasContentNode(added) || hasContentNode(removed);
}

function hasContentNode(nodes: ArrayLike<Node> | undefined): boolean {
  if (!nodes) return false;
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node || node.nodeType === 8) continue;
    if (node.nodeType === 1) {
      const name = String((node as Element).tagName ?? node.nodeName ?? "").toUpperCase();
      if (NON_CONTENT_TAGS.has(name)) continue;
    }
    return true;
  }
  return false;
}

function isNonContentTextNode(target: Node | undefined): boolean {
  const parent = target?.parentNode;
  if (!parent) return false;
  const name = String((parent as Element).tagName ?? parent.nodeName ?? "").toUpperCase();
  return NON_CONTENT_TEXT_PARENTS.has(name);
}

function isMeaningfulAttributeMutation(record: MutationRecord, flips: FlipTracker, at: number): boolean {
  const attr = record.attributeName;
  if (!attr || !OBSERVED_ATTRIBUTE_SET.has(attr)) return false;
  const target = record.target as (Element & { getAttribute?: (name: string) => string | null }) | null;
  const currentValue = typeof target?.getAttribute === "function" ? target.getAttribute(attr) : undefined;
  if (attr === "style") {
    if (extractVisibilityStyle(record.oldValue) === extractVisibilityStyle(currentValue)) return false;
  } else if (record.oldValue !== null && record.oldValue !== undefined && currentValue !== undefined && record.oldValue === currentValue) {
    return false;
  }
  if (target && typeof target === "object" && isOscillatingFlip(flips, target, attr, at)) return false;
  return true;
}

function extractVisibilityStyle(raw: string | null | undefined): string {
  if (!raw || !VISIBILITY_STYLE_HINT.test(raw)) return "";
  let display = "";
  let visibility = "";
  let pointerEvents = "";
  const parts = raw.split(";");
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i]!;
    const colon = part.indexOf(":");
    if (colon <= 0) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const val = part.slice(colon + 1).trim().toLowerCase();
    if (prop === "display") display = val;
    else if (prop === "visibility") visibility = val;
    else if (prop === "pointer-events") pointerEvents = val;
  }
  return `${display}|${visibility}|${pointerEvents}`;
}

function isOscillatingFlip(flips: FlipTracker, target: object, attr: string, at: number): boolean {
  let byAttr = flips.get(target);
  if (!byAttr) {
    byAttr = new Map();
    flips.set(target, byAttr);
  }
  const existing = byAttr.get(attr);
  if (!existing || at - existing.since > OSCILLATION_WINDOW_MS) {
    byAttr.set(attr, { count: 1, since: at });
    return false;
  }
  existing.count += 1;
  const limit = attr === "class" || attr === "style" ? SOFT_ATTR_MAX_FLIPS : STATE_ATTR_MAX_FLIPS;
  return existing.count >= limit;
}

function defaultNow(): number {
  if (typeof performance === "object" && performance !== null && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}
