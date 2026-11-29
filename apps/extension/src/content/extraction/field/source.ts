import type { ExtractFieldReader } from "./spec";
import { fieldElement } from "../field-element";
import { definitionAssociations } from "../definition-field";

/** Locate source elements without reading their field values; exclusions cover every matching source. */
export function extractFieldSources(item: Element, reader: ExtractFieldReader, includeContext = false): Element[] {
  if (reader.kind === "column") {
    const row = item as HTMLTableRowElement;
    const table = row.tagName === "TR" ? row.closest("table") : null;
    if (!table) throw new Error("source.policy_unenforceable");
    const header = table.tHead?.rows[0] ?? Array.from(table.rows).find((candidate) => Array.from(candidate.cells).some((cell) => cell.tagName === "TH"));
    const index = header ? Array.from(header.cells).findIndex((cell) => (cell.textContent ?? "").replace(/\s+/gu, " ").trim() === reader.header) : -1;
    const cell = index < 0 ? undefined : row.cells[index];
    return [...(includeContext && header ? [header] : []), ...(cell ? [cell] : [])];
  }
  if (reader.kind === "text" && reader.definition !== undefined) {
    return definitionAssociations(item, reader.selector).filter((pair) => pair.term === reader.definition!.term).map((pair) => reader.definition!.part === "term" ? pair.name : pair.value);
  }
  const base = fieldElement(item, undefined, reader.group);
  const context = includeContext && reader.group !== undefined && base ? [base] : [];
  const first = fieldElement(item, reader.selector, reader.group);
  if (!first) return context;
  if (!reader.selector || reader.selector.startsWith(":scope")) return [...context, first];
  return [...context, ...(base ? Array.from(base.querySelectorAll(reader.selector)) : [])];
}
