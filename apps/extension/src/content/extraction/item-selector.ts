// The selector that names a run of repeating items, generalized from the run
// itself (C4).
//
// A picked element belongs to a run of siblings that share a template
// signature, but a request carries a selector, not a list of elements. This
// module proposes the candidates a page's own markup offers, strongest first,
// and accepts one only when `document.querySelectorAll` returns exactly the run
// -- not a superset, not a subset. A selector that matched one row more than
// the run would put a header row, or a summary row, into every record the
// extraction reads.
//
// The candidates, in order:
// 1. the test id every item shares, `[data-testid="product-card"]`;
// 2. the shape that test id has when the page numbers its rows, as a prefix
//    match: `row-1`, `row-2` and `row-12` give `[data-testid^="row-"]`;
// 3. the container and the item's tag and classes, `<container> > li.card`;
// 4. the same at any depth under the container, `<container> li.card`, which
//    is the only one that answers a run holding nested items of its own
//    template -- a comment thread's open replies (`nested-run/`, t755) --
//    and is never chosen over 3 for a run of siblings, which 3 already names;
// 5. the role the items carry, `<container> > [role="row"]`.
//
// Building the candidates is a pure function of what the page reads off the
// run, so it is decided and tested without a page; only the acceptance test
// touches the document.
//
// Nothing here reads a page value. A tag, a role, a test id, a class name and a
// container's selector are page structure (decision D3).

import { isRenderedItem } from "./item-record";
import { querySelectorAllDeep } from "./shadow-query";

/** What the page reads off one item to name the run it belongs to. */
export type ItemSelectorParts = {
  /** A selector for the element that holds the run, from `selectorFor`. */
  container: string;
  /** The items' shared tag name, in any case. */
  tagName: string;
  /** The raw `role` attribute the items carry, when they all carry the same one. */
  role?: string | undefined;
  /** Each item's test id, as the attribute that carried it and its value, or `undefined` for an item with none. */
  testIds: ReadonlyArray<ItemTestId | undefined>;
  /** The classes the items share, in any order. */
  classes: Iterable<string>;
};

/** One item's test id: the attribute the page wrote it in, and its value. */
export type ItemTestId = { attribute: string; value: string };

/**
 * A candidate selector and how much of the proposal's confidence it carries:
 * a shared test id is what a page author wrote to name these items, while a
 * structural path is what is left when the page named nothing.
 */
export type ItemSelectorCandidate = { selector: string; confidence: number };

/** A class name that needs no escaping, so a candidate never depends on `CSS.escape` being reachable. */
const PLAIN_CLASS = /^[A-Za-z_-][\w-]*$/u;

/** At most this many of an item's classes enter a structural candidate, as the signature caps its own. */
const MAX_CANDIDATE_CLASSES = 3;

/** The shortest test-id prefix worth matching on, so `[data-testid^="a"]` is never proposed. */
const MIN_SHAPE_PREFIX = 2;

/**
 * The candidates for a run, strongest first. Pure: every part is read off the
 * run by `generalizedItemSelector`, and nothing here queries the document.
 */
export function itemSelectorCandidates(parts: ItemSelectorParts): ItemSelectorCandidate[] {
  const tag = parts.tagName.toLowerCase();
  const candidates: ItemSelectorCandidate[] = [];
  const sharedId = sharedTestId(parts.testIds);
  if (sharedId) candidates.push({ selector: attributeSelector(sharedId.attribute, sharedId.value), confidence: 1 });
  const shape = sharedTestIdPrefix(parts.testIds);
  if (shape) candidates.push({ selector: attributeSelector(shape.attribute, shape.value, "^"), confidence: 0.9 });
  const classes = [...parts.classes];
  candidates.push({ selector: `${parts.container} > ${tag}${classSuffix(classes)}`, confidence: 0.75 });
  candidates.push({ selector: `${parts.container} ${tag}${classSuffix(classes)}`, confidence: 0.7 });
  if (classes.length === 0) {
    candidates.push({ selector: `${parts.container} > ${tag}:not([class])`, confidence: 0.65 });
  }
  const role = parts.role?.trim();
  if (role) candidates.push({ selector: `${parts.container} > [role="${quoted(role)}"]`, confidence: 0.6 });
  return candidates;
}

/**
 * The strongest candidate `document.querySelectorAll` answers with exactly the
 * run, or `undefined` when none does. Equality is by element, so a candidate
 * matching a superset -- a table's header row beside its body rows -- is
 * rejected rather than accepted with a row the user never picked.
 */
export function generalizedItemSelector(run: readonly Element[], container: string): ItemSelectorCandidate | undefined {
  const first = run[0];
  if (!first || run.length === 0) return undefined;
  const shared = sharedClasses(run);
  const parts: ItemSelectorParts = {
    container,
    tagName: first.tagName,
    role: first.getAttribute("role") ?? undefined,
    testIds: run.map(testIdOf),
    classes: shared
  };
  const directCandidates = itemSelectorCandidates(parts);
  const direct = directCandidates.find((candidate) => selects(candidate.selector, run));
  if (direct !== undefined) return direct;
  // When shared utility classes crowd out item-specific classes under the class cap,
  // prefer shared classes absent from non-run siblings in the same container.
  const distinct = distinctRunClasses(run, shared);
  const narrowedCandidates = distinct.length > 0 && distinct.length < shared.length
    ? itemSelectorCandidates({ ...parts, classes: distinct })
    : [];
  const narrowed = narrowedCandidates.find((candidate) => selects(candidate.selector, run));
  if (narrowed !== undefined) return narrowed;

  const allCandidates = [...directCandidates, ...narrowedCandidates];
  if (first.tagName.toUpperCase() === "TR") {
    const rowCandidate = tableDataRowCandidate(allCandidates, run);
    if (rowCandidate !== undefined) return rowCandidate;
  }

  // When a container mixes visible items of a template with hidden/unrendered ones
  // (e.g. YouTube collapsed/template items), prefer `:not([hidden])` if exact, else accept
  // a candidate whose rendered matches equal `run` (`list-reader` skips `!isRenderedItem`).
  for (const candidate of allCandidates) {
    const notHidden = `${candidate.selector}:not([hidden])`;
    if (selects(notHidden, run)) return { selector: notHidden, confidence: candidate.confidence };
    if (selectsVisible(candidate.selector, run)) return candidate;
    if (first.tagName.toUpperCase() === "TR") {
      const withTd = `${candidate.selector}:has(> td)`;
      const withTdNotHidden = `${withTd}:not([hidden])`;
      if (selects(withTdNotHidden, run)) return { selector: withTdNotHidden, confidence: candidate.confidence };
      if (selectsVisible(withTd, run)) return { selector: withTd, confidence: candidate.confidence };
    }
  }
  return undefined;
}

/** Excludes pure-`<th>` header rows (or leading mixed header rows) when naming `<tbody>`/`<table>` data rows. */
function tableDataRowCandidate(
  candidates: readonly ItemSelectorCandidate[],
  run: readonly Element[]
): ItemSelectorCandidate | undefined {
  for (const candidate of candidates) {
    const withTd = `${candidate.selector}:has(> td)`;
    if (selects(withTd, run)) return { selector: withTd, confidence: candidate.confidence };
  }
  const offset = trailingSameTagOffset(run);
  if (offset !== undefined) {
    for (const candidate of candidates) {
      const withOffset = `${candidate.selector}:nth-of-type(n+${offset})`;
      if (selects(withOffset, run)) {
        return { selector: withOffset, confidence: Math.max(0.5, Math.round((candidate.confidence - 0.05) * 100) / 100) };
      }
    }
  }
  return undefined;
}

function trailingSameTagOffset(run: readonly Element[]): number | undefined {
  const first = run[0];
  const parent = first?.parentElement;
  if (!first || !parent) return undefined;
  const sameTag = Array.from(parent.children).filter((child) => child.tagName === first.tagName);
  const start = sameTag.indexOf(first);
  if (start <= 0 || sameTag.length - start !== run.length) return undefined;
  for (let i = 0; i < run.length; i += 1) {
    if (sameTag[start + i] !== run[i]) return undefined;
  }
  return start + 1;
}

function isVisibleElement(element: Element): boolean {
  for (let current: Element | null = element; current; current = current.parentElement) {
    if (current.hasAttribute("hidden")) return false;
  }
  return isRenderedItem(element);
}

function selectsVisible(selector: string, run: readonly Element[]): boolean {
  let matched: Element[];
  try {
    matched = querySelectorAllDeep(selector);
  } catch {
    return false;
  }
  const visible = matched.filter(isVisibleElement);
  return visible.length === run.length && visible.every((element, index) => element === run[index]);
}

function distinctRunClasses(run: readonly Element[], shared: readonly string[]): string[] {
  const parent = run[0]?.parentElement;
  if (!parent) return [];
  const runSet = new Set(run);
  const otherClasses = new Set<string>();
  for (const child of Array.from(parent.children)) {
    if (runSet.has(child)) continue;
    for (const name of child.classList) otherClasses.add(name);
  }
  return shared.filter((name) => !otherClasses.has(name));
}

/**
 * The classes every item of the run carries, which is what `classes` promises.
 * Until 2026-10-01 this was the first item's own list, and a run whose first
 * item is drawn apart was named by the class that set it apart: a pager draws
 * its current page as the same link with one class more (`a.pageLink.pageCurrent`
 * beside `a.pageLink`), so the only structural candidate named the current page
 * alone and the pager was proposed as no pagination at all (t194 G2, G4).
 */
function sharedClasses(run: readonly Element[]): string[] {
  const [first, ...rest] = run;
  if (!first) return [];
  const others = rest.map((element) => new Set(element.classList));
  return [...first.classList].filter((name) => others.every((classes) => classes.has(name)));
}

/** Whether the selector answers with exactly this run, in the document's order. */
function selects(selector: string, run: readonly Element[]): boolean {
  let matched: Element[];
  try {
    matched = querySelectorAllDeep(selector);
  } catch {
    // A selector the browser cannot parse names nothing; the next candidate is tried.
    return false;
  }
  return matched.length === run.length && matched.every((element, index) => element === run[index]);
}

/** The test id one element carries, in the order the common tools write one. */
function testIdOf(element: Element): ItemTestId | undefined {
  for (const attribute of ["data-testid", "data-test", "data-cy"]) {
    const value = element.getAttribute(attribute);
    if (value !== null && value !== "") return { attribute, value };
  }
  return undefined;
}

/** The test id every item carries, when they all carry the same one in the same attribute. */
function sharedTestId(testIds: ReadonlyArray<ItemTestId | undefined>): ItemTestId | undefined {
  const first = testIds[0];
  if (!first || testIds.length === 0) return undefined;
  return testIds.every((id) => id?.attribute === first.attribute && id.value === first.value) ? first : undefined;
}

/**
 * The literal prefix a numbered run's test ids share, when every item carries
 * one in the same attribute and the prefix is long enough to name them. A run
 * whose ids differ before their first digit has no shape.
 */
function sharedTestIdPrefix(testIds: ReadonlyArray<ItemTestId | undefined>): ItemTestId | undefined {
  const first = testIds[0];
  if (!first || testIds.length < 2) return undefined;
  if (!testIds.every((id) => id?.attribute === first.attribute)) return undefined;
  let length = first.value.search(/\d/u);
  if (length < MIN_SHAPE_PREFIX) return undefined;
  for (const id of testIds) {
    const value = id?.value ?? "";
    while (length >= MIN_SHAPE_PREFIX && !value.startsWith(first.value.slice(0, length))) length -= 1;
  }
  return length >= MIN_SHAPE_PREFIX ? { attribute: first.attribute, value: first.value.slice(0, length) } : undefined;
}

/** `.a.b` for the classes a structural candidate can name without escaping, capped as the signature caps its own. */
function classSuffix(classes: Iterable<string>): string {
  const named = [...classes].filter((name) => PLAIN_CLASS.test(name)).sort().slice(0, MAX_CANDIDATE_CLASSES);
  return named.map((name) => `.${name}`).join("");
}

function attributeSelector(attribute: string, value: string, operator: "" | "^" = ""): string {
  return `[${attribute}${operator}="${quoted(value)}"]`;
}

/** An attribute value inside double quotes: only a backslash and a quote need escaping. */
function quoted(value: string): string {
  return value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"');
}
