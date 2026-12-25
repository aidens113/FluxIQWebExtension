// Multi-row logical records in a table body (`t1164`, HN `<tr class="athing">` + sibling subtext `<tr>` + `<tr class="spacer">`).
//
// Some tables render each logical record across two or more sibling `<tr>` elements
// (a summary/title row followed by a subtext/detail row, optionally separated from
// the next record by an empty layout spacer row) rather than columns of one row.
// When a repeating primary row has consistent non-empty companion rows following it
// before the next primary row, all rows in that stride belong to one logical record.

import { isPureHeaderRow } from "../table-grid";

/** One multi-row stride pattern inside a table container. */
export type TableRowStride = {
  container: Element;
  /** The first row of each logical record in document order, used as the `:scope` item. */
  primary: Element[];
  /** Consistent sibling element offsets (`>= 1` `nextElementSibling` hops) carrying companion fields. */
  companionOffsets: number[];
};

const INTERACTIVE_OR_MEDIA = "a[href], img, input, select, textarea, button";

/** Whether a table row is pure layout whitespace with no text or media/interactive controls. */
export function isEmptySpacerRow(row: Element): boolean {
  if (row.tagName.toUpperCase() !== "TR") return false;
  if ((row.textContent ?? "").trim() !== "") return false;
  return row.querySelector(INTERACTIVE_OR_MEDIA) === null;
}

/**
 * Cell schema of a row: tag, colspan and sorted classes of each direct cell.
 * Zebra-striped tables (`tr.even` + `tr.odd`) share identical cell schemas and stay separate records.
 */
function cellStructure(row: Element): string {
  return Array.from(row.children)
    .map((cell) => {
      const classes = [...cell.classList].sort().join(".");
      const span = cell.getAttribute("colspan") ?? "1";
      return `${cell.tagName.toLowerCase()}[${span}]${classes ? `.${classes}` : ""}`;
    })
    .join(",");
}

function rowStructureSignature(row: Element, signatureOf: (element: Element) => string): string {
  return `${signatureOf(row)}|${cellStructure(row)}`;
}

/**
 * Detects a repeating multi-row stride inside `container`, anchored on the first
 * repeating row template of each record in document order. Returns `undefined` for
 * single-row-per-record tables, zebra-striped peer tables, or when `target` lies outside
 * the detected stride (such as a trailing pagination row).
 */
export function detectTableRowStride(
  container: Element,
  target: Element | undefined,
  signatureOf: (element: Element) => string,
  compatibleTemplate?: (anchor: Element, candidate: Element) => boolean
): TableRowStride | undefined {
  const allRows = Array.from(container.children).filter((child) => child.tagName.toUpperCase() === "TR");
  if (allRows.length < 4) return undefined;
  const contentRows = allRows.filter((row) => !isEmptySpacerRow(row) && !isPureHeaderRow(row));
  if (contentRows.length < 4) return undefined;

  const cellSigCache = new WeakMap<Element, string>();
  const cachedCellStructure = (row: Element): string => {
    const existing = cellSigCache.get(row);
    if (existing !== undefined) return existing;
    const value = cellStructure(row);
    cellSigCache.set(row, value);
    return value;
  };

  type RowGroup = { baseSig: string; signature: string; cellSig: string; rows: Element[] };
  const groups: RowGroup[] = [];
  const bySignature = new Map<string, RowGroup>();
  const byBaseSig = new Map<string, RowGroup[]>();
  const byCellSig = new Map<string, RowGroup[]>();
  for (const row of contentRows) {
    const baseSig = signatureOf(row);
    const cellSig = cachedCellStructure(row);
    const signature = `${baseSig}|${cellSig}`;
    let existing = bySignature.get(signature);
    if (!existing && compatibleTemplate !== undefined) {
      existing = byCellSig.get(cellSig)?.find((group) => compatibleTemplate(group.rows[0]!, row));
    }
    if (!existing && hasNamedRowTemplate(row, baseSig)) {
      existing = byBaseSig.get(baseSig)?.find((group) => compatibleRowVariant(group.rows[0]!, row));
    }
    if (existing) {
      existing.rows.push(row);
    } else {
      const created: RowGroup = { baseSig, signature, cellSig, rows: [row] };
      groups.push(created);
      bySignature.set(signature, created);
      const baseBucket = byBaseSig.get(baseSig);
      if (baseBucket) baseBucket.push(created);
      else byBaseSig.set(baseSig, [created]);
      const cellBucket = byCellSig.get(cellSig);
      if (cellBucket) cellBucket.push(created);
      else byCellSig.set(cellSig, [created]);
    }
  }

  // Primary row is the first repeating non-spacer template in document order so forward `:scope + tr`
  // combinators can reach every companion row in the same record.
  const primaryGroup = groups.find((group) => group.rows.length >= 2);
  if (!primaryGroup) return undefined;

  const primary = primaryGroup.rows;
  const primarySet = new Set(primary);
  const byOffset = new Map<number, Map<string, { cellSig: string; rows: Element[] }>>();

  for (let index = 0; index < primary.length; index += 1) {
    const start = primary[index]!;
    const boundary = primary[index + 1];
    let offset = 1;
    for (let cursor = start.nextElementSibling; cursor && cursor !== boundary; cursor = cursor.nextElementSibling) {
      if (cursor.tagName.toUpperCase() === "TR" && !isEmptySpacerRow(cursor)) {
        const cellSig = cachedCellStructure(cursor);
        let atOffset = byOffset.get(offset);
        if (!atOffset) {
          atOffset = new Map();
          byOffset.set(offset, atOffset);
        }
        const entry = atOffset.get(cellSig);
        if (entry) entry.rows.push(cursor);
        else atOffset.set(cellSig, { cellSig, rows: [cursor] });
      }
      offset += 1;
    }
  }

  const companionOffsets: number[] = [];
  const companionSet = new Set<Element>();
  for (const [offset, variants] of [...byOffset.entries()].sort((left, right) => left[0] - right[0])) {
    let dominant: { cellSig: string; rows: Element[] } | undefined;
    for (const candidate of variants.values()) {
      if (!dominant || candidate.rows.length > dominant.rows.length) dominant = candidate;
    }
    if (!dominant) continue;
    // Zebra-striped peer rows have the exact same cell schema and are each their own record.
    if (dominant.cellSig === primaryGroup.cellSig) continue;
    if (dominant.rows.length >= 2 && dominant.rows.length * 2 > primary.length) {
      companionOffsets.push(offset);
      for (const row of dominant.rows) companionSet.add(row);
    }
  }

  if (companionOffsets.length === 0) return undefined;
  if (target !== undefined && !primarySet.has(target) && !companionSet.has(target)) return undefined;
  return { container, primary, companionOffsets };
}

/** Follows `offset` `nextElementSibling` hops from `primary` without crossing into another primary item. */
export function companionRowAt(primary: Element, offset: number, primarySet: ReadonlySet<Element>): Element | undefined {
  let cursor: Element | null = primary;
  for (let hop = 0; hop < offset; hop += 1) {
    cursor = cursor?.nextElementSibling ?? null;
    if (cursor === null || primarySet.has(cursor)) return undefined;
  }
  return isEmptySpacerRow(cursor) ? undefined : cursor;
}

function hasNamedRowTemplate(row: Element, baseSig: string): boolean {
  if (row.querySelector("th") !== null) return false;
  return baseSig !== row.tagName.toLowerCase();
}

function compatibleRowVariant(anchor: Element, candidate: Element): boolean {
  if (candidate.querySelector("th") !== null) return false;
  const anchorCells = anchor.children.length;
  const candidateCells = candidate.children.length;
  if (anchorCells === 0 || candidateCells === 0) return false;
  const anchorSignatures = new Set(Array.from(anchor.children).map((cell) => `${cell.tagName.toLowerCase()}.${[...cell.classList].sort().join(".")}`));
  return Array.from(candidate.children).some((cell) => anchorSignatures.has(`${cell.tagName.toLowerCase()}.${[...cell.classList].sort().join(".")}`));
}

function dominantCompanionSample(companions: readonly Element[]): Element | undefined {
  if (companions.length === 0) return undefined;
  const counts = new Map<string, { first: Element; count: number }>();
  for (const row of companions) {
    const key = cellStructure(row);
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { first: row, count: 1 });
  }
  let best: { first: Element; count: number } | undefined;
  for (const entry of counts.values()) {
    if (!best || entry.count > best.count) best = entry;
  }
  return best?.first;
}

/** Prefixes a field selector discovered inside a companion row so it resolves from the primary row `:scope`. */
export function prefixCompanionSelector(selector: string | undefined, offset: number): string {
  const scopePrefix = `:scope${" + tr".repeat(offset)}`;
  if (selector === undefined || selector === "" || selector === ":scope") return scopePrefix;
  if (selector.startsWith(":scope")) return `${scopePrefix}${selector.slice(":scope".length)}`;
  return `${scopePrefix} ${selector}`;
}

export type CompanionSourceSpec<T extends { selector?: string | undefined; lineOf?: string | undefined; mark?: string | undefined }> = {
  collect: (first: Element, companions: readonly Element[]) => T[];
  rewrite: (discovered: readonly T[], companions: readonly Element[]) => T[];
};

/**
 * Discovers fields across each companion row offset of a multi-row stride and prefixes
 * their selectors with `:scope + tr` so every field of the logical record resolves from
 * its primary row `:scope`.
 */
export function collectCompanionFieldSources<T extends { selector?: string | undefined; lineOf?: string | undefined; mark?: string | undefined }>(
  run: readonly Element[],
  offsets: readonly number[],
  spec: CompanionSourceSpec<T>
): T[] {
  if (offsets.length === 0) return [];
  const primarySet = new Set(run);
  const collected: T[] = [];
  for (const offset of offsets) {
    const companions = run.map((primary) => companionRowAt(primary, offset, primarySet)).filter((row): row is Element => row !== undefined);
    const first = dominantCompanionSample(companions) ?? companions[0];
    if (!first) continue;
    for (const source of spec.rewrite(spec.collect(first, companions), companions)) {
      collected.push({
        ...source,
        selector: prefixCompanionSelector(source.selector, offset),
        ...(source.lineOf === undefined ? {} : { lineOf: prefixCompanionSelector(source.lineOf, offset) })
      });
    }
  }
  return collected;
}
