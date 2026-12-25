// Shared HTML table header resolution and `colspan`/`rowspan` occupancy matrix (`table-grid/`).
// Used by `environment-view/lists.ts`, `extraction/infer-fields.ts`, and `extraction/field/reader.ts`
// so column labels, field proposals, and extracted cells never drift or shift left under spans.

import { textOutsideSensitiveControls } from "../../sensitive-text";

const TABLE_SECTIONS = new Set(["thead", "tbody", "tfoot"]);

export type TableCellPlacement = {
  readonly cell: Element;
  readonly rowIndex: number;
  readonly colIndex: number;
  readonly rowspan: number;
  readonly colspan: number;
  readonly isHeader: boolean;
};

export type TableColumnSpec = {
  readonly colIndex: number;
  readonly header: string;
  readonly headerCell: Element;
};

export type TableGrid = {
  readonly headerRows: ReadonlySet<Element>;
  readonly columnHeaders: readonly string[];
  readonly columns: readonly TableColumnSpec[];
  readonly placements: ReadonlyMap<Element, TableCellPlacement>;
  columnHeaderForCell(cell: Element): string | undefined;
  cellAt(row: Element, colIndex: number): Element | undefined;
  cellForHeader(row: Element, header: string): Element | undefined;
};

type SectionRow = {
  readonly row: Element;
  readonly section: "thead" | "tbody" | "tfoot";
  readonly sectionId: number;
};

let activeTableGridCache: WeakMap<Element, TableGrid> | undefined;

/** Runs synchronous extraction work with a per-table `TableGrid` cache so rows/cells share one grid build. */
export function withTableGridCache<T>(fn: () => T): T {
  if (activeTableGridCache !== undefined) return fn();
  activeTableGridCache = new WeakMap();
  try {
    return fn();
  } finally {
    activeTableGridCache = undefined;
  }
}

/** Enters a scoped `TableGrid` cache across an async page read; nested entries share the active scope. */
export function enterTableGridCache(): { dispose(): void } {
  if (activeTableGridCache !== undefined) return { dispose: () => undefined };
  activeTableGridCache = new WeakMap();
  return {
    dispose: () => {
      activeTableGridCache = undefined;
    }
  };
}

/** Clears any active `TableGrid` cache after mid-read DOM mutations (such as text disclosure). */
export function invalidateTableGridCache(): void {
  if (activeTableGridCache !== undefined) activeTableGridCache = new WeakMap();
}

/** Returns the cached `TableGrid` for `table` when inside a cache scope, otherwise builds it directly. */
export function cachedTableGrid(
  table: Element,
  childrenOf?: (el: Element) => readonly Element[]
): TableGrid {
  if (childrenOf !== undefined || activeTableGridCache === undefined) {
    return buildTableGrid(table, childrenOf);
  }
  let grid = activeTableGridCache.get(table);
  if (!grid) {
    grid = buildTableGrid(table);
    activeTableGridCache.set(table, grid);
  }
  return grid;
}

/** True when `row` is a `<tr>` whose direct cell elements are all `<th>` (at least one `<th>`, zero `<td>`). */
export function isPureHeaderRow(
  row: Element,
  childrenOf: (el: Element) => readonly Element[] = (el) => Array.from(el.children)
): boolean {
  if (row.tagName.toLowerCase() !== "tr") return false;
  let th = 0;
  let td = 0;
  for (const child of childrenOf(row)) {
    const tag = child.tagName.toLowerCase();
    if (tag === "th") th += 1;
    else if (tag === "td") td += 1;
  }
  return th > 0 && td === 0;
}

/** Builds a visual row/column grid honoring `thead`, mixed `th`/`td` header rows, `colspan`, and `rowspan`. */
export function buildTableGrid(
  table: Element,
  childrenOf: (el: Element) => readonly Element[] = (el) => Array.from(el.children)
): TableGrid {
  const sectionRows = collectSectionRows(table, childrenOf);
  const empty: TableGrid = {
    headerRows: new Set(),
    columnHeaders: [],
    columns: [],
    placements: new Map(),
    columnHeaderForCell: () => undefined,
    cellAt: () => undefined,
    cellForHeader: () => undefined
  };
  if (sectionRows.length === 0) return empty;

  const rowCells = sectionRows.map((entry) =>
    childrenOf(entry.row).filter((child) => {
      const tag = child.tagName.toLowerCase();
      return tag === "td" || tag === "th";
    })
  );

  const headerIndices = resolveHeaderRowIndices(sectionRows, rowCells);
  const headerIndexSet = new Set(headerIndices);
  const headerRows = new Set<Element>(headerIndices.map((idx) => sectionRows[idx]!.row));

  // Precompute section end index per sectionId for `rowspan="0"` and section-bounded spans.
  const sectionEnd = new Map<number, number>();
  for (let i = 0; i < sectionRows.length; i += 1) {
    sectionEnd.set(sectionRows[i]!.sectionId, i + 1);
  }

  const grid: Array<Map<number, TableCellPlacement>> = Array.from({ length: sectionRows.length }, () => new Map());
  const placements = new Map<Element, TableCellPlacement>();
  const rowIndexByElement = new Map<Element, number>();
  const activeCols = new Set<number>();

  for (let r = 0; r < sectionRows.length; r += 1) {
    const entry = sectionRows[r]!;
    rowIndexByElement.set(entry.row, r);
    const limitRow = sectionEnd.get(entry.sectionId) ?? sectionRows.length;
    const isHeader = headerIndexSet.has(r);
    const cells = rowCells[r]!;
    const rowSlots = grid[r]!;
    let col = 0;

    for (const cell of cells) {
      while (rowSlots.has(col)) col += 1;
      const colspan = parseColspan(cell);
      const rowspan = parseRowspan(cell, limitRow - r);
      const placement: TableCellPlacement = { cell, rowIndex: r, colIndex: col, rowspan, colspan, isHeader };
      placements.set(cell, placement);
      for (let dr = 0; dr < rowspan; dr += 1) {
        const targetRow = grid[r + dr];
        if (!targetRow) break;
        for (let dc = 0; dc < colspan; dc += 1) {
          if (!targetRow.has(col + dc)) targetRow.set(col + dc, placement);
        }
      }
      for (let dc = 0; dc < colspan; dc += 1) activeCols.add(col + dc);
      col += colspan;
    }
  }

  const sortedCols = [...activeCols].sort((a, b) => a - b);
  const highestCol = sortedCols[sortedCols.length - 1] ?? -1;
  const columnHeaders: string[] = [];
  const columns: TableColumnSpec[] = [];
  const firstColByHeader = new Map<string, number>();

  if (headerIndices.length > 0 && highestCol >= 0) {
    const headerByCol = new Map<number, string>();
    for (const c of sortedCols) {
      const parts: string[] = [];
      let headerCell: Element | undefined;
      for (const hr of headerIndices) {
        const placement = grid[hr]?.get(c);
        if (!placement) continue;
        headerCell = placement.cell;
        const text = headerCellText(placement.cell);
        if (text && text !== parts[parts.length - 1]) parts.push(text);
      }
      const header = parts.join(" / ");
      headerByCol.set(c, header);
      if (header && headerCell) {
        columns.push({ colIndex: c, header, headerCell });
        if (!firstColByHeader.has(header)) firstColByHeader.set(header, c);
      }
    }
    for (let c = 0; c <= highestCol; c += 1) {
      columnHeaders.push(headerByCol.get(c) ?? "");
    }
  }

  const cellAt = (row: Element, colIndex: number): Element | undefined => {
    const r = rowIndexByElement.get(row);
    if (r === undefined || colIndex < 0) return undefined;
    return grid[r]?.get(colIndex)?.cell;
  };

  return {
    headerRows,
    columnHeaders,
    columns,
    placements,
    columnHeaderForCell: (cell: Element) => {
      const placement = placements.get(cell);
      if (!placement || placement.isHeader) return undefined;
      const header = columnHeaders[placement.colIndex];
      return header || undefined;
    },
    cellAt,
    cellForHeader: (row: Element, header: string) => {
      const col = firstColByHeader.get(header);
      return col === undefined ? undefined : cellAt(row, col);
    }
  };
}

function collectSectionRows(table: Element, childrenOf: (el: Element) => readonly Element[]): SectionRow[] {
  const theadRows: SectionRow[] = [];
  const bodyRows: SectionRow[] = [];
  const tfootRows: SectionRow[] = [];
  let nextSectionId = 0;

  const pushDirectRows = (container: Element, section: SectionRow["section"], out: SectionRow[], sectionId: number): void => {
    for (const child of childrenOf(container)) {
      if (child.tagName.toLowerCase() === "tr") {
        out.push({ row: child, section, sectionId });
      }
    }
  };

  const directSectionId = nextSectionId++;
  for (const child of childrenOf(table)) {
    const tag = child.tagName.toLowerCase();
    if (tag === "thead") {
      pushDirectRows(child, "thead", theadRows, nextSectionId++);
    } else if (tag === "tbody") {
      pushDirectRows(child, "tbody", bodyRows, nextSectionId++);
    } else if (tag === "tfoot") {
      pushDirectRows(child, "tfoot", tfootRows, nextSectionId++);
    } else if (tag === "tr") {
      bodyRows.push({ row: child, section: "tbody", sectionId: directSectionId });
    } else if (TABLE_SECTIONS.has(tag)) {
      pushDirectRows(child, "tbody", bodyRows, nextSectionId++);
    }
  }

  return [...theadRows, ...bodyRows, ...tfootRows];
}

function resolveHeaderRowIndices(sectionRows: readonly SectionRow[], rowCells: readonly (readonly Element[])[]): number[] {
  const theadIndices: number[] = [];
  for (let i = 0; i < sectionRows.length; i += 1) {
    if (sectionRows[i]!.section === "thead" && rowCells[i]!.length > 0) theadIndices.push(i);
  }
  if (theadIndices.length > 0) return theadIndices;

  const inferred: number[] = [];
  for (let i = 0; i < sectionRows.length; i += 1) {
    const cells = rowCells[i]!;
    if (cells.length === 0) break;
    const stats = rowTagStats(cells);
    if (stats.th === 0) break;
    if (stats.th > stats.td) {
      inferred.push(i);
      continue;
    }
    // Mixed header row (e.g. empty corner `<td></td>` beside `<th>` columns, or leading `<th>`/`<td>` header above `<td>` rows).
    if (stats.td > 0 && stats.emptyTd === stats.td) {
      inferred.push(i);
      continue;
    }
    if (inferred.length === 0 && stats.th * 2 >= cells.length && hasDataRowsBelow(rowCells, i)) {
      inferred.push(i);
      continue;
    }
    break;
  }
  return inferred;
}

function rowTagStats(cells: readonly Element[]): { th: number; td: number; emptyTd: number } {
  let th = 0;
  let td = 0;
  let emptyTd = 0;
  for (const cell of cells) {
    const tag = cell.tagName.toLowerCase();
    if (tag === "th") {
      th += 1;
    } else if (tag === "td") {
      td += 1;
      if (normalizedCellText(cell) === "") emptyTd += 1;
    }
  }
  return { th, td, emptyTd };
}

function hasDataRowsBelow(rowCells: readonly (readonly Element[])[], headerIndex: number): boolean {
  for (let i = headerIndex + 1; i < rowCells.length; i += 1) {
    const cells = rowCells[i]!;
    const stats = rowTagStats(cells);
    if (stats.td > stats.th && (stats.td >= 2 || cells.length === 1)) return true;
  }
  return false;
}

function parseColspan(cell: Element): number {
  const raw = cell.getAttribute("colspan");
  if (raw === null) return 1;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 1;
  return parsed;
}

function parseRowspan(cell: Element, remainingInSection: number): number {
  const raw = cell.getAttribute("rowspan");
  if (raw === null) return 1;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 1;
  if (parsed === 0) return Math.max(1, remainingInSection);
  return Math.max(1, Math.min(parsed, remainingInSection));
}

function headerCellText(cell: Element): string {
  const visible = normalizedCellText(cell);
  if (visible) return visible;
  const ariaLabel = cell.getAttribute("aria-label")?.replace(/\s+/gu, " ").trim();
  if (ariaLabel) return ariaLabel;
  if (typeof cell.querySelector === "function") {
    const imgAlt = cell.querySelector("img[alt]")?.getAttribute("alt")?.replace(/\s+/gu, " ").trim();
    if (imgAlt) return imgAlt;
    const svgTitle = cell.querySelector("svg title")?.textContent?.replace(/\s+/gu, " ").trim();
    if (svgTitle) return svgTitle;
    const linkTitle = cell.querySelector("a[title]")?.getAttribute("title")?.replace(/\s+/gu, " ").trim();
    if (linkTitle) return linkTitle;
  }
  return "";
}

function normalizedCellText(cell: Element): string {
  return textOutsideSensitiveControls(cell).replace(/\s+/gu, " ").trim();
}
