// Capture-scoped identity cache and O(N) memoized DOM lookup helpers shared by
// `identity-readers.ts`, `capture.ts`, `shown.ts`, and `state.ts`.

import { isSensitiveFormControl } from "../element-traits";
import { setApartClasses, setApartFromLikeSiblings } from "../evidence";
import { withShadowHostAncestors } from "../extraction/pager-reading";
import type { recordIdentity } from "../identity";
import { isVolatileIdentifier, siblingPosition } from "../selector";
import { composedParent } from "../shadow-dom";
import { writtenRole } from "./roles";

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

export type EnclosingRecordEntry = {
  readonly record: Element;
  readonly depth: number;
};

export type IdentityCaptureCache = {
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

const EMPTY_STRINGS: readonly string[] = [];
const DIALOG_ROLES = new Set(["dialog", "alertdialog"]);
const NOT_DRAWN_DRAWING_TAGS = new Set(["title", "desc", "style", "script", "metadata", "noscript", "template"]);
const SENSITIVE_CANDIDATE_TAGS = new Set(["input", "textarea", "select"]);

let activeIdentityCache: IdentityCaptureCache | undefined;

/** Returns the active capture identity cache, or `undefined` outside a capture. */
export function currentIdentityCache(): IdentityCaptureCache | undefined {
  return activeIdentityCache;
}

/** Returns page-level pre-scanned flags for the active capture, or `undefined` outside a capture. */
export function capturePageFlags(): CapturePageFlags | undefined {
  return activeIdentityCache;
}

/**
 * O(N) per-capture equivalent of `setApartClasses(element)`. Computes the exact
 * like-sibling scarce-class analysis once per `(parent, tagName)` group (reusing
 * shared connected components such as syntax-highlighted code spans in O(1)).
 */
export function fastSetApartClasses(element: Element): readonly string[] {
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

export function cachedTagIndex(element: Element): number {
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

export function isVolatileIdCached(rawId: string): boolean {
  const cache = activeIdentityCache;
  if (!cache) return isVolatileIdentifier(rawId);
  const cached = cache.volatileIds.get(rawId);
  if (cached !== undefined) return cached;
  const result = isVolatileIdentifier(rawId);
  cache.volatileIds.set(rawId, result);
  return result;
}

export function isUniqueDocumentId(element: Element, rawId: string): boolean {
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

function parentNodeOf(element: Element): ParentNode | null {
  if (element.parentElement) return element.parentElement;
  const parent = element.parentNode;
  return parent && "children" in parent ? (parent as ParentNode) : null;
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
