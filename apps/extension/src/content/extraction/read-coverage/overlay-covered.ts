// Whether an interrupting modal, dialog or fixed overlay currently covers
// list items (`read-coverage/`): a read performed behind an active consent
// gate or modal must not claim `coverage.complete: true` (`allPartsCaptured`).

import { scanDocumentLayers } from "../../document-layers";

const ITEM_CHILD_SELECTOR = 'a, button, [role="link"], [role="button"], h1, h2, h3, h4';

/** Returns `true` when hit-testing shows a document overlay covering any item in `items`. */
export function hasOverlayCoveringItems(items: readonly Element[]): boolean {
  if (items.length === 0 || typeof document === "undefined" || typeof document.elementFromPoint !== "function") {
    return false;
  }
  const candidates: Element[] = [];
  const seen = new Set<Element>();
  const add = (element: Element | null | undefined): void => {
    if (!element || seen.has(element)) return;
    seen.add(element);
    candidates.push(element);
  };
  for (const item of items) {
    add(item);
    if (typeof item.querySelector === "function") add(item.querySelector(ITEM_CHILD_SELECTOR));
  }
  return scanDocumentLayers(candidates, () => true, document).victimsByBlocker.size > 0;
}
