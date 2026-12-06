// Every element one field selector names for an item, resolving `:scope`,
// `:scope[...]` item conditions, and `:scope + ...` table-stride companion hops
// across real browser DOMs where `querySelector` cannot cross sibling hops.

import { isOneCompoundSelector, resolveCompanionScope, splitSelectorAlternatives } from "./companion-scope";

/** `:scope` followed by more of the same compound: the item itself under a condition. */
const ITEM_UNDER_CONDITION = /^:scope(?=[[.:#])/u;
const REST_UNDER_CONDITION = /^[[.:#]/u;

/** Every element the field names for this item, in selector order, or `[]` when none match. */
export function fieldElements(item: Element, selector: string | undefined, group?: string): Element[] {
  const base = group === undefined ? item : groupOf(item, group);
  if (base === null) return [];
  if (selector === undefined || selector === "" || selector === ":scope") return [base];
  const alternatives = splitSelectorAlternatives(selector);
  if (alternatives.length === 1) return matchSingleSelector(base, alternatives[0]!);
  const seen = new Set<Element>();
  const matched: Element[] = [];
  for (const part of alternatives) {
    for (const element of matchSingleSelector(base, part)) {
      if (seen.has(element)) continue;
      seen.add(element);
      matched.push(element);
    }
  }
  return matched;
}

function matchSingleSelector(base: Element, selector: string): Element[] {
  if (selector === "" || selector === ":scope") return [base];
  if (ITEM_UNDER_CONDITION.test(selector)) {
    const condition = selector.slice(":scope".length);
    if (isOneCompoundSelector(condition)) return base.matches(condition) ? [base] : [];
  }
  const companion = resolveCompanionScope(base, selector);
  if (companion !== "not-companion") {
    if (companion === null) return [];
    const { target, rest } = companion;
    if (rest === "") return [target];
    if (REST_UNDER_CONDITION.test(rest) && isOneCompoundSelector(rest)) {
      return target.matches(rest) ? [target] : [];
    }
    const query = /^[>+~]/u.test(rest) ? `:scope ${rest}` : rest;
    return Array.from(target.querySelectorAll(query));
  }
  return Array.from(base.querySelectorAll(selector));
}

function groupOf(item: Element, group: string): Element | null {
  return item.parentElement?.closest(group) ?? null;
}
