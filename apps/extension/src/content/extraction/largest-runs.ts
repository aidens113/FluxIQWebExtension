// The page's repeating runs, largest first, as places to start an inference
// when nobody picked an element.
//
// A run is three or more siblings of one template, grouped by the same
// signature the picker groups a picked element's siblings by
// (`infer-list.ts`), so a run found here is a run the inference will accept.
// Every element that has children is a candidate container, which is broader
// than the page evidence's own scan (`evidence/repeating.ts` looks only at
// list-like tags): a product grid of plain `div`s is a list to a person, and it
// is here.
//
// What is left out is what is not data: runs inside navigation, a footer, a
// menu, a listbox, a tab list, a `<select>` or an `<svg>`, and runs whose first
// item is not rendered. A site's menu is a list of links, and "the largest
// list on the page" should not be its mega-menu.
//
// A pair of siblings is offered too when it could be two records
// (`record-pair.ts`); the inference decides whether it is. Pairs sort after
// every larger run, so they cost nothing on a page whose list is bigger.
//
// The scan can be rooted at any element, which is how a detection aimed at an
// element with no list around it searches outward: the regions enclosing the
// target, nearest first (`detect-structure.ts`).

import { detectDefinitionList } from "./definition-list";
import { compatibleTemplateRuns, itemTemplateSignature, sameBaseClassTemplate } from "./infer-list";
import { isRecordPair } from "./record-pair";
import { detectTableRowStride } from "./table-stride";

/** What the page's own repeating evidence calls a template rather than a coincidence. */
const MIN_ITEMS_PER_RUN = 3;

/** The fewest children a container needs to hold a run at all: a pair (`record-pair.ts`). */
const MIN_CHILDREN = 2;

/** Elements scanned for containers, so a huge page costs a bounded walk. Containers met early are kept either way. */
const MAX_SCANNED_ELEMENTS = 10_000;

/** How many runs are offered, largest first. Each costs an inference. */
const MAX_OFFERED_RUNS = 24;

/** Tags whose subtrees hold no record runs (including inline SVG icon sets that inflate scan counts). */
const NON_DATA_CONTAINER_TAGS = new Set(["HEAD", "SCRIPT", "STYLE", "TEMPLATE", "SELECT", "DATALIST", "OPTGROUP", "NOSCRIPT", "SVG"]);

/** Regions a run inside is navigation or chrome rather than data. */
const NON_DATA_REGIONS = [
  "nav",
  "footer",
  "svg",
  "select",
  "datalist",
  '[role~="navigation"]',
  '[role~="contentinfo"]',
  '[role~="menu"]',
  '[role~="menubar"]',
  '[role~="listbox"]',
  '[role~="tablist"]',
  '[role~="tree"]'
].join(",");

/** The first item of each run under `root` (the page's body by default), largest run first, document order breaking ties. */
export function largestRunsFirst(root: Element | null = document.body): Element[] {
  if (!root || !holdsData(root)) return [];
  const runs: Array<{ first: Element; size: number }> = [];
  const offered = new Set<Element>();
  let scanned = 0;
  const pending: Array<Element | ShadowRoot> = [root];
  while (pending.length > 0 && scanned < MAX_SCANNED_ELEMENTS) {
    const current = pending.pop()!;
    scanned += 1;
    if ("tagName" in current) {
      if (current.shadowRoot != null) pending.push(current.shadowRoot);
      if (current.childElementCount >= MIN_CHILDREN) {
        const defList = current.tagName.toUpperCase() === "DL" ? detectDefinitionList(current) : undefined;
        const defFirst = defList?.terms[0];
        if (defList && defFirst && defFirst.getClientRects().length > 0) {
          offered.add(defFirst);
          runs.push({ first: defFirst, size: defList.terms.length });
        }
        const stride = detectTableRowStride(current, undefined, itemTemplateSignature, sameBaseClassTemplate);
        const strideFirst = stride?.primary[0];
        if (stride && strideFirst && (stride.primary.length >= MIN_ITEMS_PER_RUN || isRecordPair(stride.primary)) && strideFirst.getClientRects().length > 0) {
          offered.add(strideFirst);
          runs.push({ first: strideFirst, size: stride.primary.length });
        }
        for (const items of compatibleTemplateRuns(current)) {
          const first = items[0];
          const run = items.length >= MIN_ITEMS_PER_RUN || isRecordPair(items);
          if (first && !offered.has(first) && run && holdsData(first) && first.getClientRects().length > 0) {
            offered.add(first);
            runs.push({ first, size: items.length });
          }
        }
      }
    }
    const children = Array.from(current.children);
    for (let index = children.length - 1; index >= 0; index -= 1) {
      const child = children[index];
      if (child && holdsData(child)) pending.push(child);
    }
  }
  // `sort` is stable, so equal runs stay in document order.
  return runs.sort((left, right) => right.size - left.size).slice(0, MAX_OFFERED_RUNS).map((run) => run.first);
}

function holdsData(container: Element): boolean {
  return !NON_DATA_CONTAINER_TAGS.has(container.tagName.toUpperCase()) && container.closest(NON_DATA_REGIONS) === null;
}
