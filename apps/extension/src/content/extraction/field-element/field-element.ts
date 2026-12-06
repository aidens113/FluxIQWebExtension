// The element one field of a record reads, found from the item the record is
// read off (`../field-reader.ts`, `../infer-fields.ts`).
//
// A field names its element by a selector inside the item, and four things
// besides:
//
// - no selector, or `:scope` alone, is the item itself (t903: `querySelector`
//   searches the item's descendants and never returns the item);
// - `:scope` followed at once by more of one compound -- `:scope[aria-disabled
//   ="true"]` -- is the item itself while it matches the rest, and nothing
//   otherwise. That is how a state mark reads the item's own state: a column
//   with a value only while the item is pressed, selected or disabled
//   (`../item-mark/`, t885 R1);
// - `:scope + tr ...` hops across table-stride companion sibling rows before
//   querying inside the companion row (`../table-stride/`, t1166);
// - a `group` names the group the item sits in, its nearest ancestor that
//   matches it, and the selector is read inside that group instead: a grid of
//   grouped controls read one row per control carries its group's heading so
//   (`../cell-run/`, t885 R2).
//
// A group the item is not in names nothing. A selector the browser cannot read
// throws, as `querySelector` always has here.

import { styleMemo } from "../../style-memo";
import { fieldElements } from "./field-elements";

/** The element the field names for this item, or `null` where it names none; see the header. */
export function fieldElement(item: Element, selector: string | undefined, group?: string): Element | null {
  const key = group === undefined ? (selector ?? "") : `${group}\0${selector ?? ""}`;
  return styleMemo.cachedFieldElement(item, key, () => fieldElements(item, selector, group)[0] ?? null);
}
