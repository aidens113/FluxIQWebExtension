import type { EnvironmentNodeAttributeMap } from "@fluxiq/contracts/environment-nodes";
import { elementAttributes, sanitizeDescriptorAttribute } from "../descriptor-attributes";
import { isSensitiveFormControl } from "../element-traits";
import { setApartClasses, setApartFromLikeSiblings } from "../evidence";
import { withShadowHostAncestors } from "../extraction/pager-reading";
import {
  accessibleNameFor,
  associatedLabel,
  authoredNameAttribute,
  dialogName,
  elementDrawing,
  implicitRole,
  labelText,
  normalizedText,
  recordIdentity
} from "../identity";
import { isVolatileIdentifier, selectorFor, shadowHostChain, siblingPosition } from "../selector";
import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../sensitive-text";
import { composedParent } from "../shadow-dom";
import { writtenRole } from "./roles";
import { stripSensitiveHtmlAttributes } from "./secrets";

const TEST_ID_ATTRIBUTES = ["data-testid", "data-test-id", "data-test", "data-cy", "data-qa"] as const;
const VOLATILE_RUN_PATTERN = /^(?:[([{\s]*[+\-·•]?\s*(?:[$€£¥]?\s*\d[\d.,]*)\s*[)\]}]?|[·•|/])$/u;
const TRAILING_COUNT_PATTERN = /^(.+?)\s*(?:\(\s*\d[\d.,]*\s*\)|\[\s*\d[\d.,]*\s*\]|[·•]\s*\d[\d.,]*)$/u;
const THREE_LETTERS_PATTERN = /\p{L}.*\p{L}.*\p{L}/u;
const INTERNAL_ATTR_PREFIX = "data-fluxiq-";
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

type RunApartResult = {
  readonly soleApart: Element | null;
  readonly scarce: ReadonlySet<string>;
};

type TagSiblingClassIndex = {
  readonly members: Element[];
  readonly classesOf: Map<Element, readonly string[]>;
  readonly classToMembers: Map<string, Element[]>;
  readonly exactSigCounts: Map<string, number>;
  readonly sigOf: Map<Element, string>;
  fullRun?: RunApartResult | undefined;
};

type EnclosingRecordEntry = {
  readonly record: Element;
  readonly depth: number;
};

type IdentityCaptureCache = {
  readonly doc: Document;
  readonly idCounts: ReadonlyMap<string, number>;
  readonly volatileIds: Map<string, boolean>;
  readonly tagIndex: WeakMap<Element, number>;
  readonly indexedParents: WeakSet<object>;
  readonly xpath: WeakMap<Element, string>;
  readonly hasLabels: boolean;
  readonly labelForIds: ReadonlySet<string>;
  readonly labelAncestor: WeakMap<Element, boolean>;
  readonly hasAnyDialog: boolean;
  readonly hasDisabledFieldset: boolean;
  readonly hasFieldsetOrGroup: boolean;
  readonly hasAnySensitiveControl: boolean;
  readonly hasTextBearingSensitiveHost: boolean;
  readonly hasAnyShadowRoot: boolean;
  readonly svgAncestors: ReadonlySet<Element>;
  readonly notDrawnAncestors: ReadonlySet<Element>;
  readonly siblingClassIndex: WeakMap<object, Map<string, TagSiblingClassIndex>>;
  readonly setApartResult: WeakMap<Element, readonly string[]>;
  readonly branchHeading: WeakMap<Element, string | null>;
  readonly proseHeading: WeakMap<Element, string | null>;
  readonly enclosingRecord: WeakMap<Element, EnclosingRecordEntry | null>;
  readonly recordSelfIdentity: WeakMap<Element, ReturnType<typeof recordIdentity> | null>;
};

export type CapturePageFlags = {
  readonly hasDisabledFieldset: boolean;
  readonly hasFieldsetOrGroup: boolean;
  readonly hasAnySensitiveControl: boolean;
  readonly hasTextBearingSensitiveHost: boolean;
};

let activeIdentityCache: IdentityCaptureCache | undefined;

/** Returns page-level pre-scanned flags for the active capture, or `undefined` outside a capture. */
export function capturePageFlags(): CapturePageFlags | undefined {
  return activeIdentityCache;
}

const EMPTY_STRINGS: readonly string[] = [];

/**
 * O(N) per-capture equivalent of `setApartClasses(element)`. Computes the exact
 * like-sibling scarce-class analysis once per `(parent, tagName)` group (reusing
 * shared connected components such as syntax-highlighted code spans in O(1)).
 */
function fastSetApartClasses(element: Element): readonly string[] {
  const own = uniqueClassNames(element);
  if (own.length < 2) return EMPTY_STRINGS;
  const cache = activeIdentityCache;
  if (!cache) return setApartClasses(element);
  const cached = cache.setApartResult.get(element);
  if (cached !== undefined) return cached;
  const result = computeFastSetApartClasses(element, cache);
  cache.setApartResult.set(element, result);
  return result;
}

/** O(N) per-capture equivalent of `setApartFromLikeSiblings(element)`. */
export function isSetApartFromLikeSiblingsFast(element: Element): boolean {
  if (uniqueClassNames(element).length < 2) return false;
  if (!activeIdentityCache) return setApartFromLikeSiblings(element);
  return fastSetApartClasses(element).length > 0;
}

function computeFastSetApartClasses(element: Element, cache: IdentityCaptureCache): readonly string[] {
  if (typeof getComputedStyle === "function" && getComputedStyle(element).cursor === "not-allowed") {
    return EMPTY_STRINGS;
  }
  const parent = element.parentElement ?? (element.getRootNode?.() as (Node & { children?: HTMLCollection }) | null);
  if (!parent || !("children" in parent) || !parent.children) return EMPTY_STRINGS;

  let byTag = cache.siblingClassIndex.get(parent);
  if (!byTag) {
    byTag = new Map();
    const children = parent.children;
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i]!;
      const uniqueClasses = uniqueClassNames(child);
      if (uniqueClasses.length === 0) continue;
      if (typeof getComputedStyle === "function" && getComputedStyle(child).cursor === "not-allowed") continue;
      let group = byTag.get(child.tagName);
      if (!group) {
        group = {
          members: [],
          classesOf: new Map(),
          classToMembers: new Map(),
          exactSigCounts: new Map(),
          sigOf: new Map()
        };
        byTag.set(child.tagName, group);
      }
      group.members.push(child);
      group.classesOf.set(child, uniqueClasses);
      const sig = uniqueClasses.length === 1
        ? uniqueClasses[0]!
        : (uniqueClasses.length === 2
          ? (uniqueClasses[0]! < uniqueClasses[1]! ? `${uniqueClasses[0]!}\0${uniqueClasses[1]!}` : `${uniqueClasses[1]!}\0${uniqueClasses[0]!}`)
          : [...uniqueClasses].sort().join("\0"));
      group.sigOf.set(child, sig);
      group.exactSigCounts.set(sig, (group.exactSigCounts.get(sig) ?? 0) + 1);
      for (const cls of uniqueClasses) {
        let list = group.classToMembers.get(cls);
        if (!list) {
          list = [];
          group.classToMembers.set(cls, list);
        }
        list.push(child);
      }
    }
    cache.siblingClassIndex.set(parent, byTag);
  }

  const group = byTag.get(element.tagName);
  if (!group || group.members.length < 2) return EMPTY_STRINGS;
  const sig = group.sigOf.get(element);
  if (sig === undefined || (group.exactSigCounts.get(sig) ?? 0) !== 1) return EMPTY_STRINGS;

  const ownClasses = group.classesOf.get(element)!;
  let coversAll = false;
  for (const cls of ownClasses) {
    if ((group.classToMembers.get(cls)?.length ?? 0) === group.members.length) {
      coversAll = true;
      break;
    }
  }

  let runResult: RunApartResult;
  if (coversAll) {
    if (group.fullRun === undefined) {
      group.fullRun = analyzeRunApart(group.members, group.classesOf);
    }
    runResult = group.fullRun;
  } else {
    const runSet = new Set<Element>([element]);
    for (const cls of ownClasses) {
      const mates = group.classToMembers.get(cls);
      if (!mates) continue;
      for (const mate of mates) runSet.add(mate);
    }
    if (runSet.size < 2) return EMPTY_STRINGS;
    if (runSet.size === group.members.length) {
      if (group.fullRun === undefined) {
        group.fullRun = analyzeRunApart(group.members, group.classesOf);
      }
      runResult = group.fullRun;
    } else {
      runResult = analyzeRunApart([...runSet], group.classesOf);
    }
  }

  if (runResult.soleApart !== element) return EMPTY_STRINGS;
  return ownClasses.filter((cls) => runResult.scarce.has(cls));
}

function uniqueClassNames(element: Element): readonly string[] {
  const raw = element.getAttribute("class");
  if (!raw) return EMPTY_STRINGS;
  const trimmed = raw.trim();
  if (!trimmed) return EMPTY_STRINGS;
  if (!/\s/u.test(trimmed)) return [trimmed];
  const parts = trimmed.split(/\s+/u);
  if (parts.length === 2) return parts[0] === parts[1] ? [parts[0]!] : parts;
  return [...new Set(parts)];
}

function analyzeRunApart(
  run: readonly Element[],
  classesOf: ReadonlyMap<Element, readonly string[]>
): RunApartResult {
  const counts = new Map<string, number>();
  for (const member of run) {
    const names = classesOf.get(member);
    if (!names) continue;
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const scarce = new Set<string>();
  const half = run.length;
  for (const [name, count] of counts) {
    if (count * 2 <= half) scarce.add(name);
  }
  if (scarce.size === 0) return { soleApart: null, scarce };
  let soleApart: Element | null = null;
  for (const member of run) {
    const names = classesOf.get(member);
    if (!names || !names.some((name) => scarce.has(name))) continue;
    if (soleApart !== null) return { soleApart: null, scarce };
    soleApart = member;
  }
  return { soleApart, scarce };
}

const DIALOG_ROLES = new Set(["dialog", "alertdialog"]);
const RECORD_TAGS = new Set(["tr", "li", "article"]);
const RECORD_ROLES = new Set(["row", "listitem", "option", "treeitem", "article"]);
const RECORD_KEY_ATTR = /^data-(?:[a-z0-9]+-)*(?:id|key|uid|uuid|guid)$/;
const ROW_CONTROL_TAGS = new Set(["button", "select", "textarea", "input", "summary"]);
const ROW_CONTROL_ROLES = new Set([
  "button", "link", "checkbox", "switch", "combobox", "radio", "menuitem",
  "tab", "spinbutton", "textbox", "searchbox", "slider"
]);
const NAME_FROM_CONTENT_TAGS = new Set([
  "a", "button", "summary", "h1", "h2", "h3", "h4", "h5", "h6",
  "th", "td", "li", "label", "legend", "option", "caption", "figcaption", "dt", "dd"
]);
const NAME_FROM_CONTENT_ROLES = new Set([
  "button", "link", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "tab",
  "heading", "treeitem", "gridcell", "cell", "columnheader", "rowheader", "row",
  "switch", "checkbox", "radio", "tooltip", "listitem"
]);

const NOT_DRAWN_DRAWING_TAGS = new Set(["title", "desc", "style", "script", "metadata", "noscript", "template"]);
const SENSITIVE_CANDIDATE_TAGS = new Set(["input", "textarea", "select"]);

/** Scopes O(1) document `id` uniqueness, sibling-tag indexing, and XPath memoization to one capture. */
export function withIdentityCaptureCache<T>(doc: Document, elements: readonly Element[], fn: () => T): T {
  const prev = activeIdentityCache;
  const idCounts = new Map<string, number>();
  const labelForIds = new Set<string>();
  const shadowHostAncestors = new Set<Element>();
  const svgAncestors = new Set<Element>();
  const notDrawnAncestors = new Set<Element>();
  let hasLabels = false;
  let hasAnyDialog = false;
  let hasDisabledFieldset = false;
  let hasFieldsetOrGroup = false;
  let hasAnySensitiveControl = false;
  let hasTextBearingSensitiveHost = false;
  let hasAnyShadowRoot = false;
  let counted = false;
  if (typeof doc.querySelectorAll === "function") {
    try {
      for (const el of doc.querySelectorAll("[id]")) {
        const rawId = el.getAttribute("id")?.trim();
        if (rawId) idCounts.set(rawId, (idCounts.get(rawId) ?? 0) + 1);
      }
      counted = true;
    } catch {
      counted = false;
    }
  }
  for (const el of elements) {
    if (!counted) {
      const rawId = el.getAttribute("id")?.trim();
      if (rawId) idCounts.set(rawId, (idCounts.get(rawId) ?? 0) + 1);
    }
    if (el.shadowRoot) {
      hasAnyShadowRoot = true;
      for (let anc: Element | null = el; anc && !shadowHostAncestors.has(anc); anc = composedParent(anc)) {
        shadowHostAncestors.add(anc);
      }
    }
    const tag = el.tagName.toLowerCase();
    if (tag === "svg") {
      for (let anc = el.parentElement; anc && !svgAncestors.has(anc); anc = anc.parentElement) {
        svgAncestors.add(anc);
      }
    } else if (NOT_DRAWN_DRAWING_TAGS.has(tag)) {
      for (let anc = el.parentElement; anc && !notDrawnAncestors.has(anc); anc = anc.parentElement) {
        notDrawnAncestors.add(anc);
      }
    } else if (tag === "label") {
      hasLabels = true;
      const f = el.getAttribute("for");
      if (f) labelForIds.add(f);
    } else if (tag === "dialog") {
      hasAnyDialog = true;
    } else if (tag === "fieldset") {
      hasFieldsetOrGroup = true;
      if (el.hasAttribute("disabled")) hasDisabledFieldset = true;
    }
    if (!hasAnyDialog || !hasFieldsetOrGroup) {
      if (!hasAnyDialog && el.getAttribute("aria-modal")?.trim().toLowerCase() === "true") {
        hasAnyDialog = true;
      }
      const role = writtenRole(el);
      if (role !== undefined) {
        if (DIALOG_ROLES.has(role)) hasAnyDialog = true;
        if (role === "group" || role === "radiogroup") hasFieldsetOrGroup = true;
      }
    }
    if (
      (!hasAnySensitiveControl || !hasTextBearingSensitiveHost)
      && (SENSITIVE_CANDIDATE_TAGS.has(tag)
        || el.hasAttribute("data-sensitive")
        || el.hasAttribute("autocomplete")
        || el.hasAttribute("contenteditable"))
      && isSensitiveFormControl(el)
    ) {
      hasAnySensitiveControl = true;
      if (el.firstChild !== null) hasTextBearingSensitiveHost = true;
    }
  }
  activeIdentityCache = {
    doc,
    idCounts,
    volatileIds: new Map(),
    tagIndex: new WeakMap(),
    indexedParents: new WeakSet(),
    xpath: new WeakMap(),
    hasLabels,
    labelForIds,
    labelAncestor: new WeakMap(),
    hasAnyDialog,
    hasDisabledFieldset,
    hasFieldsetOrGroup,
    hasAnySensitiveControl,
    hasTextBearingSensitiveHost,
    hasAnyShadowRoot,
    svgAncestors,
    notDrawnAncestors,
    siblingClassIndex: new WeakMap(),
    setApartResult: new WeakMap(),
    branchHeading: new WeakMap(),
    proseHeading: new WeakMap(),
    enclosingRecord: new WeakMap(),
    recordSelfIdentity: new WeakMap()
  };
  try {
    return withShadowHostAncestors(shadowHostAncestors, fn);
  } finally {
    activeIdentityCache = prev;
  }
}

export type IdentityFacts = {
  readonly href?: string | undefined;
  readonly labelOverride?: string | undefined;
  readonly sensitive: boolean;
  readonly shownText?: string | undefined;
  readonly isList?: boolean | undefined;
};

/** Computes all `webEnvironment` matched (`showToModel: false`) identity attributes for `element`. */
export function identityAttributes(
  element: Element,
  facts: IdentityFacts
): EnvironmentNodeAttributeMap {
  const out: EnvironmentNodeAttributeMap = {};
  const tag = element.tagName.toLowerCase();
  out.tag = tag;

  const isList = facts.isList === true;
  const role = writtenRole(element) ?? implicitRole(element) ?? (isList ? "list" : undefined);
  if (role) out.role = role;

  const accessibleName = isList ? authoredListName(element) : fastAccessibleNameFor(element, tag);
  if (accessibleName) out.accessibleName = accessibleName;

  const label = facts.sensitive
    ? undefined
    : (fastLabelText(element, tag)
      ?? facts.labelOverride
      ?? (isList
        ? (enclosingListHeading(element) ?? (!authoredNameAttribute(element) ? listStructuralSignature(element) : undefined))
        : proseStructuralLabel(element, tag, role, accessibleName, facts.shownText)));
  if (label) out.label = label;

  const stableName = facts.sensitive || (isList && !authoredNameAttribute(element))
    ? undefined
    : stableNameFor(element, facts.shownText ?? accessibleName);
  if (stableName) out.stableName = stableName;

  const testId = readTestId(element);
  if (testId) out.testId = testId;

  const rawId = element.getAttribute("id")?.trim();
  if (rawId && !isVolatileIdCached(rawId)) out.elementId = rawId;

  const selector = selectorWithShadowHosts(element);
  if (selector) out.selector = selector;

  const xpath = xpathForElement(element);
  if (xpath) out.xpath = xpath;

  if (facts.href) out.href = facts.href;

  const classes = nonStateClasses(element);
  if (classes.length > 0) out.classNames = classes;

  const htmlAttributes = safeHtmlAttributes(element, facts.sensitive);
  if (htmlAttributes) out.attributes = htmlAttributes;

  const drawing = canSkipElementDrawing(element, tag) ? undefined : elementDrawing(element);
  if (drawing) out.drawing = drawing;

  const recKey = fastFormattedRecordKey(element, tag, role, !isList);
  if (recKey) out.recordKey = recKey;

  const dlgName = (!activeIdentityCache || activeIdentityCache.hasAnyDialog) ? dialogName(element) : undefined;
  if (dlgName) out.dialogName = dlgName;

  return out;
}

const STABLE_NAME_SIGNAL = /[\d·•|/]/u;

/** Extracts the non-volatile portion of a content-named control whose label embeds counts or badges. */
function stableNameFor(element: Element, baselineText: string | undefined): string | undefined {
  if (!baselineText || !STABLE_NAME_SIGNAL.test(baselineText) || authoredNameAttribute(element)) return undefined;
  const runs = collectTextRuns(element);
  if (runs && runs.length >= 2) {
    const kept = runs.filter((run) => !VOLATILE_RUN_PATTERN.test(run));
    if (kept.length > 0 && kept.length < runs.length) {
      const candidate = normalizedText(kept.join(" "));
      if (candidate && candidate !== baselineText && THREE_LETTERS_PATTERN.test(candidate)) {
        return candidate;
      }
    }
  }
  const trailing = TRAILING_COUNT_PATTERN.exec(baselineText);
  const candidate = trailing?.[1] ? normalizedText(trailing[1]) : undefined;
  if (candidate && candidate !== baselineText && THREE_LETTERS_PATTERN.test(candidate)) {
    return candidate;
  }
  return undefined;
}

/** Full selector qualified with outermost-first `>>` shadow host selectors when inside an open shadow root. */
function selectorWithShadowHosts(element: Element): string {
  const local = selectorFor(element);
  const cache = activeIdentityCache;
  if (cache && (!cache.hasAnyShadowRoot || (typeof element.getRootNode === "function" && element.getRootNode() === cache.doc))) {
    return local;
  }
  const hosts = shadowHostChain(element);
  return hosts && hosts.length > 0 ? `${hosts.join(" >> ")} >> ${local}` : local;
}

/** Stable XPath for `element`, anchoring on non-volatile IDs and memoizing parent prefixes per capture. */
function xpathForElement(element: Element): string {
  const cache = activeIdentityCache;
  if (cache) {
    const existing = cache.xpath.get(element);
    if (existing !== undefined) return existing;
  }
  const rawId = element.getAttribute("id")?.trim();
  let result: string;
  if (rawId && !isVolatileIdCached(rawId) && isUniqueDocumentId(element, rawId)) {
    result = `//*[@id=${xpathString(rawId)}]`;
  } else {
    const step = `${element.tagName.toLowerCase()}[${cachedTagIndex(element)}]`;
    const parent = composedParent(element);
    result = parent ? `${xpathForElement(parent)}/${step}` : `/${step}`;
  }
  cache?.xpath.set(element, result);
  return result;
}

function cachedTagIndex(element: Element): number {
  const parent = parentNodeOf(element);
  const cache = activeIdentityCache;
  if (!cache || !parent || !("children" in parent)) {
    return siblingPosition(element, parent, "tag-name").index;
  }
  const existing = cache.tagIndex.get(element);
  if (existing !== undefined) return existing;
  if (!cache.indexedParents.has(parent)) {
    cache.indexedParents.add(parent);
    const counts = new Map<string, number>();
    const children = (parent as { children: ArrayLike<Element> }).children;
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i]!;
      const tag = child.tagName.toLowerCase();
      const next = (counts.get(tag) ?? 0) + 1;
      counts.set(tag, next);
      cache.tagIndex.set(child, next);
    }
    const computed = cache.tagIndex.get(element);
    if (computed !== undefined) return computed;
  }
  return siblingPosition(element, parent, "tag-name").index;
}

function readTestId(element: Element): string | undefined {
  for (const attr of TEST_ID_ATTRIBUTES) {
    const val = element.getAttribute(attr)?.trim();
    if (val) return val;
  }
  return undefined;
}

function nonStateClasses(element: Element): string[] {
  const raw = element.getAttribute("class") ?? "";
  if (!raw) return [];
  const apartList = fastSetApartClasses(element);
  const apart = apartList.length > 0 ? new Set(apartList) : undefined;
  const tokens = raw.split(/\s+/u).filter((token) => token.length > 0 && (!apart || !apart.has(token)));
  return [...new Set(tokens)];
}

function fastAccessibleNameFor(element: Element, tag: string): string | undefined {
  const cache = activeIdentityCache;
  if (!cache) return accessibleNameFor(element);
  if (element.hasAttribute("aria-labelledby")) return accessibleNameFor(element);
  const ariaLabel = normalizedText(element.getAttribute("aria-label"));
  if (ariaLabel) return ariaLabel;
  if (mayHaveAssociatedLabel(element, tag, cache)) {
    const assoc = associatedLabel(element);
    if (assoc) return assoc;
  }
  const titleOrAlt = normalizedText(element.getAttribute("title") ?? element.getAttribute("alt"));
  if (titleOrAlt) return titleOrAlt;
  if (tag === "svg") return accessibleNameFor(element);
  const placeholder = normalizedText(element.getAttribute("placeholder"));
  if (placeholder) return placeholder;
  if (tag === "input") return accessibleNameFor(element);
  if (tag === "select" || tag === "textarea") return undefined;
  if (typeof HTMLElement !== "undefined" && element instanceof HTMLElement && element.isContentEditable) return undefined;
  const role = element.getAttribute("role")?.trim().toLowerCase();
  const takesContent = role ? NAME_FROM_CONTENT_ROLES.has(role) : NAME_FROM_CONTENT_TAGS.has(tag);
  if (!takesContent) return undefined;
  if (cache.svgAncestors.has(element)) return accessibleNameFor(element);
  if (!cache.hasTextBearingSensitiveHost && !isWithinSensitiveControl(element)) {
    return normalizedText(element.textContent);
  }
  return normalizedText(textOutsideSensitiveControls(element));
}

function mayHaveAssociatedLabel(element: Element, tag: string, cache: IdentityCaptureCache): boolean {
  if (tag === "input" || tag === "select" || tag === "textarea") return true;
  if (!cache.hasLabels) return false;
  const rawId = element.getAttribute("id");
  return (rawId !== null && rawId !== "" && cache.labelForIds.has(rawId)) || hasLabelAncestor(element, cache);
}

function fastLabelText(element: Element, tag: string): string | undefined {
  const cache = activeIdentityCache;
  if (!cache) return labelText(element);
  const labelable = tag === "input" || tag === "select" || tag === "textarea"
    || (typeof HTMLElement !== "undefined" && element instanceof HTMLElement && element.isContentEditable === true);
  if (!labelable) {
    if (!cache.hasLabels) return undefined;
    const rawId = element.getAttribute("id");
    if ((!rawId || !cache.labelForIds.has(rawId)) && !hasLabelAncestor(element, cache)) {
      return undefined;
    }
  }
  return labelText(element);
}

function hasLabelAncestor(element: Element, cache: IdentityCaptureCache): boolean {
  const cached = cache.labelAncestor.get(element);
  if (cached !== undefined) return cached;
  let result = element.tagName.toLowerCase() === "label";
  if (!result && element.parentElement) {
    result = hasLabelAncestor(element.parentElement, cache);
  }
  cache.labelAncestor.set(element, result);
  return result;
}

function isVolatileIdCached(rawId: string): boolean {
  const cache = activeIdentityCache;
  if (!cache) return isVolatileIdentifier(rawId);
  const cached = cache.volatileIds.get(rawId);
  if (cached !== undefined) return cached;
  const result = isVolatileIdentifier(rawId);
  cache.volatileIds.set(rawId, result);
  return result;
}

function canSkipElementDrawing(element: Element, tag: string): boolean {
  if (hasDirectNonWhitespaceText(element)) return true;
  const cache = activeIdentityCache;
  if (!cache) return false;
  if (tag === "svg" || cache.svgAncestors.has(element) || cache.notDrawnAncestors.has(element)) return false;
  return (element.textContent ?? "").trim() !== "";
}

function hasDirectNonWhitespaceText(element: Element): boolean {
  const nodes = element.childNodes;
  if (!nodes) return false;
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node && node.nodeType === TEXT_NODE && (node.nodeValue ?? "").trim() !== "") return true;
  }
  return false;
}

function fastFormattedRecordKey(
  element: Element,
  tag: string,
  role: string | undefined,
  allowText: boolean
): string | undefined {
  const cache = activeIdentityCache;
  if (!cache) return formattedRecordKey(element, allowText);
  const enclosing = enclosingRecordInfo(element, cache);
  if (enclosing !== null && enclosing.depth < 12) {
    const rec = enclosing.record;
    let selfIdentity = cache.recordSelfIdentity.get(rec);
    if (selfIdentity === undefined) {
      selfIdentity = (hasRecordKeyAttribute(rec) || hasSameTagSibling(rec))
        ? (recordIdentity(rec) ?? null)
        : null;
      cache.recordSelfIdentity.set(rec, selfIdentity);
    }
    if (selfIdentity !== null) {
      return formatRecordIdentity(selfIdentity, allowText);
    }
  }
  return isRowControlFast(element, tag, role) ? formattedRecordKey(element, allowText) : undefined;
}

function isRowControlFast(element: Element, tag: string, role: string | undefined): boolean {
  const explicitRole = writtenRole(element);
  if (explicitRole) return ROW_CONTROL_ROLES.has(explicitRole);
  if (tag === "a") return element.hasAttribute("href");
  if (tag === "input") return (element.getAttribute("type") ?? "").toLowerCase() !== "hidden";
  return ROW_CONTROL_TAGS.has(tag) || (role !== undefined && ROW_CONTROL_ROLES.has(role));
}

function enclosingRecordInfo(element: Element, cache: IdentityCaptureCache): EnclosingRecordEntry | null {
  const cached = cache.enclosingRecord.get(element);
  if (cached !== undefined) return cached;
  let result: EnclosingRecordEntry | null;
  if (isSelfRecordElement(element)) {
    result = { record: element, depth: 0 };
  } else {
    const parent = element.parentElement;
    const parentEntry = parent ? enclosingRecordInfo(parent, cache) : null;
    result = parentEntry && parentEntry.depth + 1 < 12
      ? { record: parentEntry.record, depth: parentEntry.depth + 1 }
      : null;
  }
  cache.enclosingRecord.set(element, result);
  return result;
}

function isSelfRecordElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (RECORD_TAGS.has(tag)) return true;
  const role = writtenRole(element);
  if (role !== undefined && RECORD_ROLES.has(role)) return true;
  return hasRecordKeyAttribute(element);
}

function hasRecordKeyAttribute(element: Element): boolean {
  if (typeof element.getAttributeNames === "function") {
    for (const name of element.getAttributeNames()) {
      if (RECORD_KEY_ATTR.test(name) && normalizedText(element.getAttribute(name))) return true;
    }
  }
  return false;
}

function hasSameTagSibling(record: Element): boolean {
  const parent = record.parentElement;
  if (!parent) return false;
  const tag = record.tagName;
  const children = parent.children;
  for (let i = 0; i < children.length; i += 1) {
    const sibling = children[i]!;
    if (sibling !== record && sibling.tagName === tag) return true;
  }
  return false;
}

function formattedRecordKey(element: Element, allowText: boolean): string | undefined {
  const record = recordIdentity(element);
  return record ? formatRecordIdentity(record, allowText) : undefined;
}

function formatRecordIdentity(
  record: NonNullable<ReturnType<typeof recordIdentity>>,
  allowText: boolean
): string | undefined {
  if (record.key) {
    if (record.keyAttribute && sanitizeDescriptorAttribute(record.keyAttribute, record.key) === undefined) {
      return allowText ? record.text : undefined;
    }
    return record.keyAttribute ? `${record.keyAttribute}:${record.key}` : record.key;
  }
  return allowText ? record.text : undefined;
}

function safeHtmlAttributes(element: Element, sensitive: boolean): Record<string, string> | undefined {
  const attrs = element.attributes;
  if (!attrs || attrs.length === 0) return undefined;
  if (attrs.length === 1 && attrs[0]!.name.toLowerCase() === "class") return undefined;
  const raw = elementAttributes(element);
  const stripped = stripSensitiveHtmlAttributes(raw, sensitive);
  if (!stripped) return undefined;
  const entries: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(stripped)) {
    const lower = name.toLowerCase();
    if (lower === "class") continue;
    if (lower.startsWith(INTERNAL_ATTR_PREFIX)) continue;
    if (lower === "id" && isVolatileIdentifier(value.trim())) continue;
    entries.push([name, value]);
  }
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function collectTextRuns(element: Element): string[] | undefined {
  const runs: string[] = [];
  const visit = (node: Node): void => {
    if (node.nodeType === TEXT_NODE) {
      const value = normalizedText(node.textContent);
      if (value) runs.push(value);
      return;
    }
    if (node.nodeType !== ELEMENT_NODE) return;
    for (const child of node.childNodes) visit(child);
  };
  for (const child of element.childNodes) visit(child);
  return runs;
}

function authoredListName(element: Element): string | undefined {
  const labelledBy = listLabelledByName(element);
  if (labelledBy) return labelledBy;
  const authored = normalizedText(authoredNameAttribute(element));
  if (authored) return authored;
  return associatedLabel(element) ?? normalizedText(element.getAttribute("placeholder"));
}

const SECTION_CONTEXT_TAGS = new Set(["section", "aside", "article", "main", "nav"]);
const LIST_HEADING_SELECTOR = "h1,h2,h3,h4,h5,h6,[role='heading']";
const PROSE_IDENTITY_TAGS = new Set(["p", "pre", "code", "blockquote"]);
const NON_PROSE_ROLES = new Set([
  "button", "link", "checkbox", "radio", "switch", "menuitem", "tab", "option",
  "textbox", "combobox", "searchbox", "slider", "spinbutton"
]);

function proseStructuralLabel(
  element: Element,
  tag: string,
  role: string | undefined,
  accessibleName: string | undefined,
  shownText: string | undefined
): string | undefined {
  if (!PROSE_IDENTITY_TAGS.has(tag)) return undefined;
  if (accessibleName !== undefined || authoredNameAttribute(element)) return undefined;
  if (role !== undefined && NON_PROSE_ROLES.has(role)) return undefined;

  const tokens: string[] = [];
  const heading = nearestProseHeadingToken(element);
  if (heading) tokens.push(heading);

  const structural = proseStructuralTokens(element, heading);
  tokens.push(...structural);

  const isCodeBlock = tag === "pre" || tag === "code";
  const source = isCodeBlock
    ? (fullComposedProseText(element) ?? shownText)
    : (shownText ?? fullComposedProseText(element));
  if (source) {
    const words = source.toLowerCase().match(/[\p{L}\p{N}]+/gu);
    if (words) {
      for (const word of words.slice(0, isCodeBlock ? 6 : 3)) tokens.push(word);
    }
  }
  return tokens.length > 0 ? [...new Set(tokens)].join(" ") : undefined;
}

function proseStructuralTokens(element: Element, heading: string | undefined): string[] {
  const steps: string[] = [];
  let lastRegionIndex = -1;
  let hasIdAnchor = false;
  let current: Element | null = element;
  for (let depth = 0; current && depth < 7; depth += 1, current = composedParent(current)) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    const cleanTag = tag.replace(/[^a-z0-9]/gu, "") || tag;
    const rawId = current.getAttribute("id")?.trim();
    if (rawId && !isVolatileIdentifier(rawId)) {
      const cleanId = rawId.toLowerCase().replace(/[^a-z0-9]/gu, "");
      if (cleanId) {
        if (isUniqueDocumentId(current, rawId)) {
          steps.unshift(cleanId);
          hasIdAnchor = true;
          break;
        }
        const index = cachedTagIndex(current);
        steps.unshift(`${cleanTag}${index}${cleanId}`);
        continue;
      }
    }
    const index = cachedTagIndex(current);
    steps.unshift(`${cleanTag}${index}`);
    if (SECTION_CONTEXT_TAGS.has(tag)) {
      if (lastRegionIndex === -1) lastRegionIndex = steps.length - 1;
      if (tag === "main") break;
    } else if (lastRegionIndex !== -1) {
      lastRegionIndex += 1;
    }
  }
  if (steps.length === 0) return [];
  const fullPath = steps.join("");
  const regionPos = lastRegionIndex >= 0 ? steps.length - 1 - lastRegionIndex : -1;
  const branchTail = hasIdAnchor && steps.length > 1
    ? steps.slice(1).join("")
    : (regionPos >= 0 && regionPos + 1 < steps.length
      ? steps.slice(regionPos + 1).join("")
      : fullPath);
  const selfStep = steps.at(-1)!;
  const parentStep = steps[steps.length - 2];
  const grandStep = steps[steps.length - 3];
  const out = [fullPath];
  if (heading !== undefined) {
    out.push(`${heading}${branchTail}`, branchTail);
  } else if (parentStep !== undefined) {
    const rootStep = steps[0]!;
    out.push(`${rootStep}${selfStep}`, `${parentStep}${selfStep}${rootStep}`);
    out.push(grandStep !== undefined ? `${grandStep}${parentStep}${selfStep}` : `blk${fullPath}`);
  } else {
    out.push(`body${selfStep}`, `prose${selfStep}`, `blk${selfStep}`);
  }
  return [...new Set(out)];
}

function nearestProseHeadingToken(element: Element): string | undefined {
  const cache = activeIdentityCache;
  if (cache) {
    const cached = cache.proseHeading.get(element);
    if (cached !== undefined) return cached ?? undefined;
  }
  let result: string | undefined;
  let cursor: Element | null = element;
  for (let depth = 0; cursor && depth < 6; depth += 1, cursor = composedParent(cursor)) {
    const tag = cursor.tagName.toLowerCase();
    if (tag === "body" || tag === "html") break;
    for (let sib = cursor.previousElementSibling; sib; sib = sib.previousElementSibling) {
      const candidate = headingTextFromBranch(sib);
      if (candidate) {
        result = candidate;
        break;
      }
      if (cache && depth === 0) {
        const sibProse = cache.proseHeading.get(sib);
        if (sibProse !== undefined) {
          cache.proseHeading.set(element, sibProse);
          return sibProse ?? undefined;
        }
      }
    }
    if (result !== undefined) break;
  }
  if (result === undefined) {
    const regionHeading = enclosingListHeading(element);
    result = regionHeading ? compactHeadingToken(regionHeading) : undefined;
  }
  cache?.proseHeading.set(element, result ?? null);
  return result;
}

function headingTextFromBranch(node: Element): string | undefined {
  const cache = activeIdentityCache;
  if (cache) {
    const cached = cache.branchHeading.get(node);
    if (cached !== undefined) return cached ?? undefined;
  }
  const tag = node.tagName.toLowerCase();
  let result: string | undefined;
  if (/^h[1-6]$/u.test(tag) || writtenRole(node) === "heading") {
    result = compactHeadingToken(normalizedText(textOutsideSensitiveControls(node)));
  } else if (!SECTION_CONTEXT_TAGS.has(tag) && writtenRole(node) !== "region") {
    const nested = typeof node.querySelectorAll === "function"
      ? Array.from(node.querySelectorAll(LIST_HEADING_SELECTOR)).at(-1)
      : undefined;
    result = nested ? compactHeadingToken(normalizedText(textOutsideSensitiveControls(nested))) : undefined;
  }
  cache?.branchHeading.set(node, result ?? null);
  return result;
}

function compactHeadingToken(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const compact = text.toLowerCase().replace(/[^a-z0-9]/gu, "");
  return compact ? `hd${compact}` : undefined;
}

function enclosingListHeading(element: Element): string | undefined {
  let cursor = composedParent(element);
  for (let depth = 0; cursor && depth < 6; depth += 1, cursor = composedParent(cursor)) {
    const section = cursor;
    const tag = section.tagName.toLowerCase();
    if (tag === "body" || tag === "html") break;
    const role = writtenRole(section);
    if (SECTION_CONTEXT_TAGS.has(tag) || role === "region") {
      const aria = normalizedText(authoredNameAttribute(section));
      if (aria) return aria;
      const headings = typeof section.querySelectorAll === "function" ? Array.from(section.querySelectorAll(LIST_HEADING_SELECTOR)) : [];
      const outside = headings.find((h) => !element.contains(h) && isDirectSectionHeading(h, section));
      const text = outside ? normalizedText(outside.textContent) : undefined;
      if (text && !/\d/.test(text) && text.length <= 80) return text;
      break;
    }
  }
  return undefined;
}

function isDirectSectionHeading(heading: Element, section: Element): boolean {
  for (let current = composedParent(heading); current; current = composedParent(current)) {
    if (current === section) return true;
    const tag = current.tagName.toLowerCase();
    if (SECTION_CONTEXT_TAGS.has(tag) || writtenRole(current) === "region") return false;
  }
  return false;
}

function listStructuralSignature(element: Element): string | undefined {
  const steps: string[] = [];
  let current: Element | null = element;
  for (let depth = 0; current && depth < 7; depth += 1, current = composedParent(current)) {
    const tag = current.tagName.toLowerCase();
    if (tag === "html" || tag === "body") break;
    const cleanTag = tag.replace(/[^a-z0-9]/gu, "") || tag;
    const rawId = current.getAttribute("id")?.trim();
    if (rawId && !isVolatileIdentifier(rawId)) {
      const cleanId = rawId.toLowerCase().replace(/[^a-z0-9]/gu, "");
      if (cleanId) {
        if (isUniqueDocumentId(current, rawId)) {
          steps.unshift(cleanId);
          break;
        }
        const index = cachedTagIndex(current);
        steps.unshift(`${cleanTag}${index}${cleanId}`);
        continue;
      }
    }
    const index = cachedTagIndex(current);
    steps.unshift(`${cleanTag}${index}`);
    if (tag === "main") break;
  }
  if (steps.length === 0) return undefined;
  const tokens = [steps.join("")];
  const selfStep = steps.at(-1);
  const parentStep = steps.length > 1 ? steps.at(-2) : undefined;
  if (parentStep !== undefined && selfStep !== undefined) {
    tokens.push(`${parentStep}${selfStep}`, parentStep);
  }
  if (selfStep !== undefined) tokens.push(selfStep);
  return [...new Set(tokens)].join(" ");
}

function fullComposedProseText(element: Element): string | undefined {
  const chunks: string[] = [];
  const collectShadow = (node: Element): void => {
    if (node.shadowRoot && node.shadowRoot.children) {
      for (const shadowChild of node.shadowRoot.children) {
        const text = normalizedText(textOutsideSensitiveControls(shadowChild));
        if (text) chunks.push(text);
        collectShadowDescendants(shadowChild);
      }
    }
  };
  const collectShadowDescendants = (root: Element): void => {
    if (!root.children) return;
    for (const child of root.children) {
      collectShadow(child);
      collectShadowDescendants(child);
    }
  };
  const light = normalizedText(textOutsideSensitiveControls(element));
  if (light) chunks.push(light);
  collectShadow(element);
  collectShadowDescendants(element);
  return chunks.length > 0 ? normalizedText(chunks.join(" ")) : undefined;
}

function parentNodeOf(element: Element): ParentNode | null {
  if (element.parentElement) return element.parentElement;
  const parent = element.parentNode;
  return parent && "children" in parent ? (parent as ParentNode) : null;
}

function isUniqueDocumentId(element: Element, rawId: string): boolean {
  const doc = element.ownerDocument;
  const cache = activeIdentityCache;
  if (cache && (!doc || cache.doc === doc)) {
    return (cache.idCounts.get(rawId) ?? 0) <= 1;
  }
  if (!doc || typeof doc.querySelectorAll !== "function") return true;
  const escaped = rawId.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"');
  try {
    return doc.querySelectorAll(`[id="${escaped}"]`).length <= 1;
  } catch {
    return true;
  }
}

function listLabelledByName(element: Element): string | undefined {
  const doc = element.ownerDocument ?? (typeof document !== "undefined" ? document : undefined);
  if (!doc || typeof doc.getElementById !== "function") return undefined;
  const ids = (element.getAttribute("aria-labelledby") ?? "").split(/\s+/u).filter(Boolean);
  if (ids.length === 0) return undefined;
  const parts: string[] = [];
  for (const id of ids) {
    const target = doc.getElementById(id);
    const text = target && target !== element ? normalizedText(target.textContent) : undefined;
    if (text) parts.push(text);
  }
  return normalizedText(parts.join(" "));
}

function xpathString(value: string): string {
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  const segments = value.split('"').map((part) => `"${part}"`);
  return `concat(${segments.join(', \'"\', ')})`;
}

export { accessibleNameFor, normalizedText };
