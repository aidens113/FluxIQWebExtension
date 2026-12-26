import { testIdFor } from "../../describe-element";
import { styleMemo } from "../../style-memo";
import { cleanClassFieldStep, isUtilityCssClass } from "../clean-class-label";
import { compactPathLabel } from "../field-label";

/** How an element is named inside its item: the selector a field reads it by, and the label the field is shown under. Both are page structure. */
type FieldName = { selector: string; label: string };

/** A field name for an element, and whether its label is the element's path through the item. */
export type ElementName = FieldName & { path: boolean };

/** Call-site bounds passed from `infer-fields.ts` (`bounds-register.json`). */
export type FieldNamingBounds = {
  readonly maxPathSteps: number;
  readonly maxStepClasses: number;
};

/** A tag a path step can name without escaping, so a proposal never depends on `CSS.escape` being reachable. */
const PLAIN_TAG = /^[a-z][a-z0-9-]*$/u;

/** An `itemprop` a step can name as written: a single vocabulary term, never a sentence or a URL. */
const PLAIN_PROPERTY = /^[A-Za-z_][\w.-]{0,63}$/u;

/** A class name that needs no escaping, as `item-selector.ts` holds its own candidates to. */
const PLAIN_CLASS = /^[A-Za-z_-][\w-]*$/u;

/**
 * A selector that finds exactly this element inside the item: its test id, its
 * own name anywhere in the item (`ownName`), or the path from the item down to
 * it, anchored with `:scope` so the first step is the item's own child rather
 * than any descendant. An element none of them names uniquely is left out
 * rather than proposed as a field that would read a different element in
 * another item.
 */
export function selectorWithinItem(
  item: Element,
  element: Element,
  peers: readonly Element[],
  bounds: FieldNamingBounds
): ElementName | undefined {
  const testId = testIdName(element);
  if (testId && soleMatch(item, testId.selector, element)) return { ...testId, path: false };
  const path = pathWithinItem(item, element, bounds);
  const own = ownName(item, element, peers, bounds);
  if (own) return { selector: own.selector, label: path?.label ?? own.label, path: true };
  if (path && soleMatch(item, path.selector, element)) return { ...path, path: true };
  return undefined;
}

/**
 * The path from the item down to the element, one step per level
 * (`pathStep`). The selector is anchored at the item with `:scope`, so its
 * first step is the item's own child; the label is the same path written for a
 * reader, with `span:nth-of-type(2)` as `span:2`.
 */
export function pathWithinItem(item: Element, element: Element, bounds: FieldNamingBounds): FieldName | undefined {
  const selectorSteps: string[] = [];
  const labelSteps: string[] = [];
  for (let current: Element | null = element; current && current !== item; current = current.parentElement) {
    if (selectorSteps.length >= bounds.maxPathSteps) return undefined;
    const step = pathStep(current, bounds);
    if (step === undefined) return undefined;
    selectorSteps.unshift(step.selector);
    labelSteps.unshift(step.label);
  }
  if (selectorSteps.length === 0) return undefined;
  return { selector: `:scope > ${selectorSteps.join(" > ")}`, label: compactPathLabel(labelSteps) };
}

function ownName(item: Element, element: Element, peers: readonly Element[], bounds: FieldNamingBounds): FieldName | undefined {
  const tag = element.tagName.toLowerCase();
  if (!PLAIN_TAG.test(tag)) return undefined;
  const classStep = classFieldStep(element, tag, bounds.maxStepClasses);
  for (const step of [itemProperty(element), classStep]) {
    if (step === undefined) continue;
    const selector = `:scope ${step.selector}`;
    if (soleMatch(item, selector, element) && peers.every((peer) => namesAtMostOne(peer, selector))) {
      return { selector, label: step.label };
    }
  }
  return undefined;
}

function namesAtMostOne(item: Element, selector: string): boolean {
  try {
    return styleMemo.selectorCount(item, selector, () => item.querySelectorAll(selector).length) <= 1;
  } catch {
    return false;
  }
}

function soleMatch(container: Element, selector: string, target: Element): boolean {
  try {
    let first: Element | null = null;
    const count = styleMemo.selectorCount(container, selector, () => {
      const matched = container.querySelectorAll(selector);
      first = matched.length === 1 ? (matched[0] ?? null) : null;
      return matched.length;
    });
    if (count !== 1) return false;
    return styleMemo.cachedFieldElement(container, selector, () => first ?? container.querySelector(selector)) === target;
  } catch {
    return false;
  }
}

function testIdName(element: Element): FieldName | undefined {
  const selector = testIdSelector(element);
  const label = testIdFor(element);
  return selector === undefined || label === undefined ? undefined : { selector, label };
}

function pathStep(element: Element, bounds: FieldNamingBounds): FieldName | undefined {
  return styleMemo.cachedPathStep(element, () => computePathStep(element, bounds));
}

function computePathStep(element: Element, bounds: FieldNamingBounds): FieldName | undefined {
  const tag = element.tagName.toLowerCase();
  if (!PLAIN_TAG.test(tag)) return undefined;
  const testId = testIdName(element);
  const property = itemProperty(element);
  const unclassed = element.hasAttribute("class") ? undefined : { selector: `${tag}:not([class])`, label: tag };
  const classCandidate = classFieldStep(element, tag, bounds.maxStepClasses);
  for (const candidate of [testId, property, unclassed, classCandidate, named(tag)]) {
    if (candidate !== undefined && namesOnlyChild(element, candidate.selector)) return candidate;
  }
  const siblings = Array.from(element.parentElement?.children ?? []).filter((child) => child.tagName === element.tagName);
  const index = siblings.indexOf(element) + 1;
  if (index === 0) return undefined;
  return { selector: `${tag}:nth-of-type(${index})`, label: `${tag}:${index}` };
}

function itemProperty(element: Element): FieldName | undefined {
  const property = element.getAttribute("itemprop");
  if (property === null || !PLAIN_PROPERTY.test(property)) return undefined;
  return named(`${element.tagName.toLowerCase()}[itemprop="${property}"]`);
}

function named(selector: string): FieldName {
  return { selector, label: selector };
}

function classFieldStep(element: Element, tag: string, maxStepClasses: number): FieldName | undefined {
  const plain = [...element.classList]
    .filter((name) => PLAIN_CLASS.test(name))
    .sort((a, b) => Number(isUtilityCssClass(a)) - Number(isUtilityCssClass(b)) || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, maxStepClasses);
  if (plain.length === 0) return undefined;
  return cleanClassFieldStep(element, tag, plain.map((name) => `.${name}`).join(""), plain);
}

function namesOnlyChild(element: Element, candidate: string): boolean {
  const parent = element.parentElement;
  return parent !== null && soleMatch(parent, `:scope > ${candidate}`, element);
}

function testIdSelector(element: Element): string | undefined {
  for (const attribute of ["data-testid", "data-test", "data-cy"]) {
    const value = element.getAttribute(attribute);
    if (value) return `[${attribute}="${value.replace(/\\/gu, "\\\\").replace(/"/gu, '\\"')}"]`;
  }
  return undefined;
}
