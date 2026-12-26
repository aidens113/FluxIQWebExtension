// A CSS selector naming exactly one element: the one it was built for, on the
// page as it is when it is built.
//
// Why exactly one. Every selector a snapshot carries is an address something
// downstream acts on: a plan's handle resolves to it
// (`domain/src/runtime/llm-evidence/plan-resolution/`), a replay tries it first
// (`action-runtime/resolve-target.ts`), and an extraction writes an item
// selector after a container's. When the catalog's eight product links all read
// `[data-testid="product-link"]`, the resolver could only refuse a plan naming
// one of them (`web.handle.not_unique`), and a replay of one clicked the first.
//
// How, strongest first:
//
// 1. The element's own anchor (`element-anchors.ts`) -- its id, test id or
//    name -- when that alone matches it and nothing else. An author wrote it to
//    name the element, so it survives a re-render.
// 2. The same anchor, scoped. When it repeats -- a link in every card -- it is
//    written after the selector of the largest ancestor holding no other match,
//    which is the card: `<card> [data-testid="product-link"]`.
// 3. One step down from the parent: the parent's selector, a child combinator,
//    and this element's tag, first anchor and `:nth-of-type` position --
//    `[data-testid="product-grid"] > article[data-testid="product-card"]:nth-of-type(3)`.
//    The climb ends at a unique ancestor, a `body` or `main` the document holds
//    once, or `:root`.
//
// Forms 2 and 3 are unique whenever the ancestor's selector is, which the same
// rules make it; form 1 is checked against the page, because an id is unique
// only when its author kept it so.
//
// Two limits. An element in a shadow tree is addressed within that tree:
// `document.querySelector` reaches neither form, so the selector is only half
// of that element's address, and the recorder writes the other half -- the
// chain of shadow hosts above it -- beside it (`shadow/host-chain.ts`). And an element no
// longer in a document -- a control a click removed, described afterwards --
// can be checked against nothing, so it gets its first anchor or a short
// structural path, which is what every element got before this module.
//
// No page text and no control value is read here; see `element-anchors.ts`.

import { elementAnchors, type ElementAnchor } from "./element-anchors";
import { activeSelectorMemo, type SelectorMemo } from "./selector-memo";
import { siblingPosition } from "./sibling-position";

const DOCUMENT_NODE = 9;
const DOCUMENT_FRAGMENT_NODE = 11;
const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";

/** Elements a document usually holds once, and so end a climb when it does. Checked, never assumed. */
const SINGLETON_TAGS = new Set(["body", "main"]);

/** How far a detached element's path climbs: the depth every path had before this module. */
const MAX_DETACHED_STEPS = 5;

type SearchRoot = Document | ShadowRoot;

type RootAnchorIndex = {
  readonly byId: Map<string, Element[]>;
  readonly byTestId: Map<string, Element[]>;
  readonly byName: Map<string, Element[]>;
  readonly ancestorCounts: Map<string, Map<Element, number>>;
};

const anchorIndices = new WeakMap<SelectorMemo, Map<SearchRoot, RootAnchorIndex | null>>();
const TEST_ID_ATTRS = ["data-testid", "data-test", "data-cy"] as const;

/** A selector that matches `element` and nothing else in its document (or shadow tree). */
export function selectorFor(element: Element): string {
  const memo = activeSelectorMemo();
  const known = memo?.selectors.get(element);
  if (known !== undefined) return known;
  const selector = buildSelector(element, memo);
  memo?.selectors.set(element, selector);
  return selector;
}

function buildSelector(element: Element, memo: SelectorMemo | undefined): string {
  const anchors = elementAnchors(element);
  const root = searchRoot(element);
  if (!root) return anchors[0]?.selector ?? detachedPath(element);
  if (root.nodeType === DOCUMENT_NODE && element === (root as Document).documentElement) return ":root";
  for (const anchor of anchors) {
    if (soleMatch(root, anchor.selector, memo, element) === element) return anchor.selector;
  }
  if (SINGLETON_TAGS.has(element.localName) && element.namespaceURI === HTML_NAMESPACE) {
    const tag = typeSelector(element);
    if (soleMatch(root, tag, memo) === element) return tag;
  }
  const first = anchors[0];
  const parent = element.parentElement;
  // The top of a shadow tree: there is no selector for the shadow root itself.
  if (!parent) return step(element, first);
  if (first) {
    const holder = soleHolder(element, first.selector, root, memo);
    if (holder) return `${selectorFor(holder)} ${first.selector}`;
  }
  return `${selectorFor(parent)} > ${step(element, first)}`;
}

/** The document or shadow root a selector for `element` is resolved in, or `undefined` for a detached element. */
function searchRoot(element: Element): SearchRoot | undefined {
  if (!element.isConnected) return undefined;
  const root = element.getRootNode();
  if (root.nodeType === DOCUMENT_NODE) return root as Document;
  if (root.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in root) return root as ShadowRoot;
  return undefined;
}

function isSelectorQueryUnsupported(error: unknown): boolean {
  if (error instanceof SyntaxError) return true;
  if (typeof DOMException !== "undefined" && error instanceof DOMException) {
    return error.name === "SyntaxError" || error.name === "NotSupportedError";
  }
  return error instanceof Error && (error.name === "SyntaxError" || error.name === "NotSupportedError");
}

function getRootAnchorIndex(root: SearchRoot, memo: SelectorMemo | undefined): RootAnchorIndex | null {
  if (!memo) return null;
  let byRoot = anchorIndices.get(memo);
  if (!byRoot) {
    byRoot = new Map();
    anchorIndices.set(memo, byRoot);
  }
  const existing = byRoot.get(root);
  if (existing !== undefined) return existing;
  if (typeof root.querySelectorAll !== "function") {
    byRoot.set(root, null);
    return null;
  }
  try {
    const byId = new Map<string, Element[]>();
    for (const el of root.querySelectorAll("[id]")) {
      const id = el.getAttribute("id");
      if (!id) continue;
      let list = byId.get(id);
      if (!list) {
        list = [];
        byId.set(id, list);
      }
      list.push(el);
    }
    const byTestId = new Map<string, Element[]>();
    for (const el of root.querySelectorAll("[data-testid],[data-test],[data-cy]")) {
      for (const attr of TEST_ID_ATTRS) {
        const val = el.getAttribute(attr);
        if (!val) continue;
        const key = `${attr}\0${val}`;
        let list = byTestId.get(key);
        if (!list) {
          list = [];
          byTestId.set(key, list);
        }
        list.push(el);
      }
    }
    const byName = new Map<string, Element[]>();
    for (const el of root.querySelectorAll("[name]")) {
      const name = el.getAttribute("name");
      if (!name) continue;
      const key = `${el.localName}\0${name}`;
      let list = byName.get(key);
      if (!list) {
        list = [];
        byName.set(key, list);
      }
      list.push(el);
    }
    const index: RootAnchorIndex = { byId, byTestId, byName, ancestorCounts: new Map() };
    byRoot.set(root, index);
    return index;
  } catch (error) {
    if (isSelectorQueryUnsupported(error)) {
      byRoot.set(root, null);
      return null;
    }
    throw error;
  }
}

function indexedAnchorMatches(
  index: RootAnchorIndex,
  element: Element,
  selector: string
): readonly Element[] | undefined {
  if (selector.startsWith("#")) {
    const id = element.getAttribute("id");
    if (id && `#${CSS.escape(id)}` === selector) return index.byId.get(id) ?? [];
    return undefined;
  }
  if (selector.startsWith("[")) {
    for (const attr of TEST_ID_ATTRS) {
      const val = element.getAttribute(attr);
      if (val && `[${attr}="${CSS.escape(val)}"]` === selector) {
        return index.byTestId.get(`${attr}\0${val}`) ?? [];
      }
    }
    return undefined;
  }
  const name = element.getAttribute("name");
  if (name && `${CSS.escape(element.localName)}[name="${CSS.escape(name)}"]` === selector) {
    return index.byName.get(`${element.localName}\0${name}`) ?? [];
  }
  return undefined;
}

/** The one element `selector` matches in `root`, or `null` when it matches none, several, or is not a selector. */
function soleMatch(
  root: SearchRoot,
  selector: string,
  memo: SelectorMemo | undefined,
  hintElement?: Element
): Element | null {
  let known = memo?.soleMatches.get(root);
  const cached = known?.get(selector);
  if (cached !== undefined) return cached;
  let sole: Element | null = null;
  const index = hintElement ? getRootAnchorIndex(root, memo) : null;
  const indexed = index && hintElement ? indexedAnchorMatches(index, hintElement, selector) : undefined;
  if (indexed !== undefined) {
    sole = indexed.length === 1 ? indexed[0] ?? null : null;
  } else {
    try {
      const matches = root.querySelectorAll(selector);
      sole = matches.length === 1 ? matches[0] ?? null : null;
    } catch {
      sole = null;
    }
  }
  if (memo) {
    if (!known) {
      known = new Map();
      memo.soleMatches.set(root, known);
    }
    known.set(selector, sole);
  }
  return sole;
}

/**
 * The largest ancestor in which `selector` matches only `element`, or
 * `undefined` when the parent already holds another match. For a link repeated
 * in every card, that is the card.
 */
function soleHolder(
  element: Element,
  selector: string,
  root: SearchRoot,
  memo: SelectorMemo | undefined
): Element | undefined {
  const index = getRootAnchorIndex(root, memo);
  const indexed = index ? indexedAnchorMatches(index, element, selector) : undefined;
  if (index && indexed !== undefined) {
    let counts = index.ancestorCounts.get(selector);
    if (!counts) {
      counts = new Map<Element, number>();
      for (const match of indexed) {
        for (let anc = match.parentElement; anc; anc = anc.parentElement) {
          counts.set(anc, (counts.get(anc) ?? 0) + 1);
        }
      }
      index.ancestorCounts.set(selector, counts);
    }
    let holder: Element | undefined;
    for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
      if (counts.get(ancestor) !== 1) break;
      holder = ancestor;
    }
    return holder;
  }
  let holder: Element | undefined;
  for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
    if (matchCountWithin(ancestor, selector) !== 1) break;
    holder = ancestor;
  }
  return holder;
}

function matchCountWithin(ancestor: Element, selector: string): number {
  try {
    return ancestor.querySelectorAll(selector).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

/** One structural step: tag, the first anchor as a qualifier, and the position among same-type siblings when there are any. */
function step(element: Element, anchor: ElementAnchor | undefined): string {
  return `${typeSelector(element)}${anchor?.qualifier ?? ""}${position(element)}`;
}

function typeSelector(element: Element): string {
  return CSS.escape(element.localName);
}

/**
 * `:nth-of-type(n)` when a sibling shares the element's type -- its local name
 * and namespace, as CSS counts -- or nothing when it is the only one. The
 * siblings are its parent node's children, so the top of a shadow tree counts
 * the shadow root's; inside a capture that is a table lookup
 * (`sibling-position.ts`).
 */
function position(element: Element): string {
  const { index, shared } = siblingPosition(element, element.parentNode ?? null, "local-name");
  return shared ? `:nth-of-type(${index})` : "";
}

/** Up to five structural steps, for an element no document can check a selector against. */
function detachedPath(element: Element): string {
  const steps: string[] = [];
  for (let current: Element | null = element; current && steps.length < MAX_DETACHED_STEPS; current = current.parentElement) {
    steps.unshift(`${typeSelector(current)}${position(current)}`);
  }
  return steps.join(" > ");
}
