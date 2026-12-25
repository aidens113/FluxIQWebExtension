import type { ExtractFieldReader } from "./spec";
import { fieldElement, fieldElements } from "../field-element";
import { definitionAssociations } from "../definition-field";
import { cachedTableGrid } from "../table-grid";

/** Locate source elements without reading their field values; exclusions cover every matching source. */
export function extractFieldSources(item: Element, reader: ExtractFieldReader, includeContext = false): Element[] {
  if (reader.kind === "column") {
    const row = item as HTMLTableRowElement;
    const table = row.tagName === "TR" ? row.closest("table") : null;
    if (!table) throw new Error("source.policy_unenforceable");
    const grid = cachedTableGrid(table);
    const cell = grid.cellForHeader(row, reader.header);
    const headerRow = includeContext
      ? grid.columns.find((col) => col.header === reader.header)?.headerCell.closest("tr") ?? undefined
      : undefined;
    return [...(headerRow ? [headerRow] : []), ...(cell ? [cell] : [])];
  }
  if (reader.kind === "text" && reader.definition !== undefined) {
    return definitionAssociations(item, reader.selector).filter((pair) => pair.term === reader.definition!.term).map((pair) => reader.definition!.part === "term" ? pair.name : pair.value);
  }
  const base = fieldElement(item, undefined, reader.group);
  const context = includeContext && reader.group !== undefined && base ? [base] : [];
  const matched = fieldElements(item, reader.selector, reader.group);
  if (matched.length === 0) return context;
  if (!reader.selector || reader.selector.startsWith(":scope")) return [...context, matched[0]!];
  return [...context, ...matched];
}
