import { isSensitiveFieldSignature } from "../../shared/sensitive-field";
import { activeSelectorMemo, type SelectorMemo } from "../selector";
import { isWithinSensitiveControl } from "../sensitive-text";
import { controlKind, inputType } from "./roles";

const HELD_SECRET_HTML_ATTRIBUTES = new Set([
  "value", "checked", "selected", "label", "aria-valuenow", "aria-valuetext"
]);

const sensitiveMemos = new WeakMap<SelectorMemo, WeakMap<Element, boolean>>();

function activeSensitiveMemo(): WeakMap<Element, boolean> | undefined {
  const selMemo = activeSelectorMemo();
  if (!selMemo) return undefined;
  let memo = sensitiveMemos.get(selMemo);
  if (!memo) {
    memo = new WeakMap();
    sensitiveMemos.set(selMemo, memo);
  }
  return memo;
}

/**
 * True when `element` is or sits inside a sensitive control (`type="password"`,
 * OTP/card signature, `data-sensitive`). Covers both native `HTMLInputElement`
 * instances and lightweight DOM test elements.
 */
export function isElementSensitive(element: Element, labelWords?: readonly (string | undefined)[]): boolean {
  if (labelWords === undefined) {
    const memo = activeSensitiveMemo();
    if (memo) return isElementSensitiveMemoized(element, memo);
  }
  if (isWithinSensitiveControl(element)) return true;
  for (let current: Element | null = element; current; current = current.parentElement) {
    if (isSensitiveTagOrAttributes(current, current === element ? labelWords : undefined)) return true;
  }
  return false;
}

function isElementSensitiveMemoized(element: Element, memo: WeakMap<Element, boolean>): boolean {
  const cached = memo.get(element);
  if (cached !== undefined) return cached;
  let result = isWithinSensitiveControl(element) || isSensitiveTagOrAttributes(element, undefined);
  if (!result && element.parentElement) {
    result = isElementSensitiveMemoized(element.parentElement, memo);
  }
  memo.set(element, result);
  return result;
}

/**
 * Attribute names on `EnvironmentNode` that are secret for this element and must
 * be listed on `node.secret` with their values excluded from `node.attributes`.
 */
export function secretAttributeNames(element: Element, labelWords?: readonly (string | undefined)[]): string[] | undefined {
  if (!isElementSensitive(element, labelWords)) return undefined;
  const tag = element.tagName.toLowerCase();
  const kind = controlKind(element);
  if (tag === "select") return ["value", "options"];
  if (kind === "checkbox" || kind === "radio" || kind === "switch") return ["checked"];
  return ["value"];
}

/** Removes raw held-value HTML attributes when the element is sensitive. */
export function stripSensitiveHtmlAttributes(
  attrs: Record<string, string> | undefined,
  sensitive: boolean
): Record<string, string> | undefined {
  if (!attrs || !sensitive) return attrs;
  const entries = Object.entries(attrs).filter(([name]) => !HELD_SECRET_HTML_ATTRIBUTES.has(name.toLowerCase()));
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function isSensitiveTagOrAttributes(element: Element, labelWords?: readonly (string | undefined)[]): boolean {
  const tag = element.tagName.toLowerCase();
  const isInput = tag === "input";
  return isSensitiveFieldSignature({
    inputType: isInput ? inputType(element) : undefined,
    autocomplete: element.getAttribute("autocomplete") ?? undefined,
    dataSensitive: element.getAttribute("data-sensitive") ?? undefined,
    names: isInput ? [element.getAttribute("name") ?? undefined, element.getAttribute("id") ?? undefined] : undefined,
    labels: isInput ? collectInputLabels(element, labelWords) : undefined
  });
}

function collectInputLabels(element: Element, extraLabels?: readonly (string | undefined)[]): Array<string | undefined> {
  const out: Array<string | undefined> = [
    element.getAttribute("aria-label") ?? undefined,
    element.getAttribute("placeholder") ?? undefined
  ];
  const labels = (element as Element & { labels?: Iterable<Element> | null }).labels;
  if (labels) {
    for (const label of labels) out.push(label.textContent ?? undefined);
  }
  if (extraLabels) out.push(...extraLabels);
  return out;
}
