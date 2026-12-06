import { isWithinSensitiveControl } from "../../sensitive-text";
import { styleMemo } from "../../style-memo";
import type { FieldSource } from "../infer-fields";
import { definitionAssociations } from "./association";

const SECTION_CONTENT_TAGS = new Set([
  "H1", "H2", "H3", "H4", "H5", "H6", "P", "PRE", "UL", "OL",
  "TABLE", "BLOCKQUOTE", "FIGURE", "SECTION", "ARTICLE"
]);
const BLOCKED_INPUT_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT", "OPTION"]);

/**
 * The semantic sources of one row, and the list content they replace.
 * Composite/section `<dl>` blocks (e.g. MDN `Parameters` with nested `<dl>` or
 * mixed-section articles where peers lack `<dl>`) are exposed as whole
 * `lines: true` list containers rather than splintered into low-coverage
 * partial columns that omit nested definition lists.
 */
export function definitionFieldSources(
  item: Element,
  peers: readonly Element[] = []
): {
  sources: ReadonlyMap<Element, FieldSource>;
  owns(element: Element): boolean;
  isListContainer(element: Element): boolean;
} {
  const sectionLists = findSectionDefinitionLists(item, peers);
  const sources = new Map<Element, FieldSource>();
  for (const pair of definitionAssociations(item)) {
    if (belongsToSectionList(pair.name, item, sectionLists)) continue;
    sources.set(pair.name, { kind: "text", label: `${pair.term} label`, definition: { term: pair.term, part: "term" }, sensitive: false });
    sources.set(pair.value, { kind: "text", label: pair.term, definition: { term: pair.term, part: "value" }, sensitive: false });
  }
  return {
    sources,
    isListContainer(element): boolean {
      return sectionLists.has(element);
    },
    owns(element): boolean {
      // Even an unreadable pair belongs to its list; emitting its leaves by
      // position would bypass the association's ambiguity and privacy checks.
      for (let current: Element | null = element; current; current = current.parentElement) {
        if (current.tagName.toUpperCase() === "DL") {
          // A section `<dl>` owns its inner leaves so they are not duplicated,
          // while letting the outer `<dl>` container itself become a field.
          return !(current === element && sectionLists.has(current));
        }
        if (current === item) break;
      }
      return false;
    }
  };
}

function findSectionDefinitionLists(item: Element, peers: readonly Element[]): Set<Element> {
  const sectionLists = new Set<Element>();
  const hasNonDlPeers = peers.some((peer) => peer !== item && peer.querySelector("dl") === null);
  for (const candidate of item.querySelectorAll("dl")) {
    if (hasAncestorDlWithin(candidate, item)) continue;
    if (hasBlockedDefinitionElement(candidate)) continue;
    if (candidate.querySelector("dl") !== null || (hasNonDlPeers && hasSectionContentOutside(item, candidate))) {
      sectionLists.add(candidate);
    }
  }
  return sectionLists;
}

function belongsToSectionList(element: Element, item: Element, sectionLists: ReadonlySet<Element>): boolean {
  if (sectionLists.size === 0) return false;
  for (let current: Element | null = element; current; current = current.parentElement) {
    if (sectionLists.has(current)) return true;
    if (current === item) break;
  }
  return false;
}

function hasAncestorDlWithin(element: Element, item: Element): boolean {
  for (let current = element.parentElement; current && current !== item; current = current.parentElement) {
    if (current.tagName.toUpperCase() === "DL") return true;
  }
  return false;
}

function hasSectionContentOutside(item: Element, dl: Element): boolean {
  for (const node of item.querySelectorAll("*")) {
    if (node === dl || dl.contains(node) || node.contains(dl)) continue;
    if (SECTION_CONTENT_TAGS.has(node.tagName.toUpperCase())) return true;
  }
  return false;
}

function hasBlockedDefinitionElement(dl: Element): boolean {
  if (isWithinSensitiveControl(dl) || isHiddenDefinitionNode(dl)) return true;
  for (const descendant of dl.querySelectorAll("*")) {
    if (BLOCKED_INPUT_TAGS.has(descendant.tagName.toUpperCase()) || isWithinSensitiveControl(descendant) || isHiddenDefinitionNode(descendant)) {
      return true;
    }
  }
  return false;
}

function isHiddenDefinitionNode(element: Element): boolean {
  if (element.hasAttribute("hidden") || element.hasAttribute("inert")) return true;
  const style = styleMemo.computedStyle(element, element.ownerDocument?.defaultView ?? undefined);
  return style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse";
}
