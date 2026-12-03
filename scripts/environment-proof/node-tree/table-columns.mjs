// The header above each table cell.

import { childElements, wordsUnder } from "../capture-tree.mjs";

const rowsOf = (element) => childElements(element).flatMap((child) => (child.tag === "tr" ? [child] : ["thead", "tbody", "tfoot"].includes(child.tag) ? rowsOf(child) : []));

/** @returns {Map<object, string>} each cell's column header, for a table whose first row is all headers */
export function tableColumns(tree) {
  const columns = new Map();
  for (const table of tree.elements.filter((element) => element.tag === "table")) {
    const [first, ...rest] = rowsOf(table);
    const headers = first ? childElements(first) : [];
    if (headers.length === 0 || headers.some((cell) => cell.tag !== "th")) continue;
    for (const row of rest) {
      childElements(row).forEach((cell, index) => {
        const header = headers[index] && wordsUnder(headers[index]);
        if (header && cell.tag === "td") columns.set(cell, header);
      });
    }
  }
  return columns;
}
