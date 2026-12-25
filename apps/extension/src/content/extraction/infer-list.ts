// The extraction a picked element proposes (C4): the repeating list it belongs
// to, the fields each item exposes, and how the list continues.
//
// The user picks a value, not a record -- a product's name, a price cell -- so
// the record is found by walking outward from what was picked. At each level the
// element's siblings are grouped by the domain's template signature, the same
// string `content/evidence/repeating.ts` groups a page's repeating runs by, so
// the run the picker proposes is the run the page's own evidence reports. The
// nearest run of at least three items wins, three being what the evidence
// already calls a template rather than a coincidence.
//
// **Two items are a run when they are plainly two records** (`record-pair.ts`):
// a cart holding two lines is a list, and until the rule existed no element on
// such a page could be detected at all. Because a pair is the weaker claim, a
// pair found near the picked element does not end the walk: an enclosing run of
// three or more is the list the pair sits inside -- a card's two price blocks
// inside a grid of cards -- and wins.
//
// **A table cell is never the record.** A row's four cells are four siblings of
// one template, so a price cell's own level always looks like a run -- and it is
// a run of the record's columns, which `infer-fields.ts` proposes as `column`
// fields. Skipping `<td>` and `<th>` is what makes picking a cell propose the
// twelve rows rather than the four columns.
//
// **A label/value list is one record, not two runs** (`single-record/`). A
// receipt's `<dl>` of `dt`/`dd` pairs groups into a run of `dd`s and a run of
// `dt`s, each a record one field long; a pick inside one is read as the list's
// own record instead, one item with a field per pair. Its pairs are skipped as
// levels, as a table's cells are, so the run of `dd`s is never proposed. A run
// of three or more inside a value -- a `dd` holding a list of tags -- is nearer
// and still wins, and so does one enclosing the list -- a page of receipts.
//
// A level is only accepted once it can be named: `item-selector.ts` must find a
// selector that matches exactly the run, and the item must expose at least one
// field. A level that fails either is not the record -- the walk goes on
// outward rather than proposing a list nothing can read.
//
// **A thread is one list** (`nested-run/`, t755). Items the page draws
// from the run's own template inside an item -- a comment's replies -- follow
// that item in the run, so a read of a comment thread reads its open replies
// in the order the page shows them, under an item selector that reaches them
// (`item-selector.ts`, the descendant candidate).
//
// **A run of groups is never the list; the target's group's records are**
// (`record-group/`, t1022). A shop's shelves -- a heading and a link over a
// list of cards, drawn side by side from one template -- are a pair of records
// by every test above, and read as one they gave a row per shelf holding its
// first card, the other cards flattened into columns by their place. At a level
// whose run is a list of groups, the proposal is the run of records inside the
// target's own group.
//
// Confidence is the item selector's strength multiplied by the average coverage
// of the fields: a run named by a test id every item shares, whose fields are in
// every item, is 1, and everything read structurally or unevenly is less.
//
// Nothing here reads a page value (decision D3). What a proposal carries is
// selectors, labels built from structure, counts and coverage.

import { webAutomationItemSignature, type WebAutomationExtractionProposal } from "@fluxiq-web-extension/domain/client";
import { testIdFor } from "../describe-element";
import { selectorFor } from "../selector";
import { styleMemo } from "../style-memo";
import { detectPagination } from "./detect-pagination";
import { inferFields } from "./infer-fields";
import { generalizedItemSelector, type ItemSelectorCandidate } from "./item-selector";
import { contentFieldCount } from "./content-fields";
import { isRenderedItem } from "./item-record";
import { withNestedItems } from "./nested-run";
import { groupRecordsStart } from "./record-group";
import { isRecordPair } from "./record-pair";
import { keyValueRecord } from "./single-record";
import { definitionListProposal, detectDefinitionList } from "./definition-list";
import { cachedTableGrid, isPureHeaderRow, withTableGridCache } from "./table-grid";
import { detectTableRowStride, type TableRowStride } from "./table-stride";

/** What the page's own repeating evidence calls a template rather than a coincidence (`evidence/repeating.ts`). */
const MIN_ITEMS_PER_RUN = 3;

/** Values of their own a group's records must hold to be read as records rather than as the group's decoration (`content-fields.ts`). */
const MIN_RECORD_VALUES = 2;

const HALF_COVERAGE_THRESHOLD = 0.51;
const SKIPPED_INWARD_TAGS = new Set(["HEAD", "SCRIPT", "STYLE", "TEMPLATE", "SELECT", "DATALIST", "OPTGROUP", "NOSCRIPT", "SVG"]);
const INLINE_SOUP_TAGS = new Set(["SPAN", "I", "B", "EM", "STRONG", "SMALL", "LABEL", "U", "S", "SUB", "SUP", "MARK", "CODE", "ABBR", "TIME", "WBR", "BR"]);
const RECORD_SUBSTRUCTURE_TAGS = new Set(["A", "H1", "H2", "H3", "H4", "H5", "H6", "ARTICLE", "LI", "TR", "IMG", "INPUT", "SELECT", "TEXTAREA", "BUTTON", "DIV", "P", "SECTION"]);
const SKIPPED_INWARD_REGIONS = "nav,footer,svg,select,datalist,[role~=\"navigation\"],[role~=\"contentinfo\"],[role~=\"menu\"],[role~=\"menubar\"],[role~=\"listbox\"],[role~=\"tablist\"],[role~=\"tree\"]";

/** The elements that are a record's columns, never the record. */
const FIELD_CELL_TAGS = new Set(["TD", "TH"]);

/** Whether a run of these elements could be a record's items at all; see the header. */
export function isRecordItemTag(tagName: string): boolean {
  return !FIELD_CELL_TAGS.has(tagName.toUpperCase());
}

/**
 * The extraction `picked` proposes, or `undefined` when it belongs to no
 * repeating run that can be named and read.
 *
 * `runs`, when given, holds each run's proposal under the run's first item for
 * the one moment the caller judges the page at: a structure detection walks
 * outward from many starting elements, and many of them reach the same run,
 * whose fields are read from every one of its items (`infer-fields.ts`). The
 * caller owns it and drops it before the page can change.
 */
export function inferListFromElement(
  picked: Element,
  runs?: Map<Element, WebAutomationExtractionProposal | undefined>
): WebAutomationExtractionProposal | undefined {
  return styleMemo.run(() => withTableGridCache(() => {
    const keyValue = enclosingKeyValueRecord(picked);
    let nearest: WebAutomationExtractionProposal | undefined;
    let searchedInward = false;
    for (let level: Element | null = picked; level && level !== document.documentElement; level = level.parentElement) {
      if (keyValue && isPairOf(level, keyValue.list)) continue;
      const proposal = groupRecordsAt(level, runs) ?? strideAt(level, runs) ?? definitionListAt(level, runs) ?? proposalForLevel(level, runs);
      if (proposal && proposal.itemCount >= MIN_ITEMS_PER_RUN) return proposal;
      // A pair, or the label/value list's own record: the nearest is kept, and
      // the walk goes on for a run it sits inside. At the list's own level a pair
      // of lists is the nearer claim, since it holds this one.
      nearest ??= proposal ?? (level === keyValue?.list ? keyValue.record : undefined);
      // When `picked` is itself a container whose own parent holds no run (`<tbody>` `t781`,
      // `#contents` `t536`), look inside `picked` before climbing out to an enclosing layout table.
      if (level === picked && !searchedInward) {
        searchedInward = true;
        const inward = inwardListProposal(picked, runs);
        if (inward && inward.itemCount >= MIN_ITEMS_PER_RUN && !isThinProposal(inward)) return inward;
        nearest ??= inward;
      }
    }
    return nearest;
  }));
}

/** The label/value list `picked` is, or sits inside, read as its one record, or `undefined` when it is in none (`single-record/`). */
function enclosingKeyValueRecord(picked: Element): { list: Element; record: WebAutomationExtractionProposal } | undefined {
  const list = picked.closest("dl");
  if (!list || detectDefinitionList(list, isVisibleCandidate) !== undefined) return undefined;
  const record = keyValueRecord(list, namedExactly);
  return record ? { list, record } : undefined;
}

/** Whether `level` is one of the list's pairs or one of a pair's terms and values, which are a record's fields and never records. */
function isPairOf(level: Element, list: Element): boolean {
  const parent = level.parentElement;
  return parent === list || (parent?.parentElement === list && parent.tagName.toUpperCase() === "DIV");
}

/** The element's container and a selector naming the element and nothing else, or `undefined` when there is none. */
function namedExactly(element: Element): { container: string; item: ItemSelectorCandidate } | undefined {
  const container = element.parentElement;
  if (!container || container === document.documentElement) return undefined;
  const containerSelector = selectorFor(container);
  const item = generalizedItemSelector([element], containerSelector);
  return item ? { container: containerSelector, item } : undefined;
}

/**
 * The records of `level`'s own group, when `level` is one of a run of groups --
 * a shelf's heading and link over its cards -- and those records are a readable
 * run; `undefined` otherwise (`record-group/`, t1022). A list of groups is never
 * the proposal: read as one, each row held one group's first record.
 */
function groupRecordsAt(level: Element, runs?: Map<Element, WebAutomationExtractionProposal | undefined>): WebAutomationExtractionProposal | undefined {
  const container = level.parentElement;
  if (!isRecordItemTag(level.tagName) || !container || container === document.documentElement) return undefined;
  const start = groupRecordsStart(level, sameTemplateSiblings(level, container), itemTemplateSignature);
  const records = start === undefined ? undefined : (strideAt(start, runs) ?? proposalForLevel(start, runs));
  return records !== undefined && contentFieldCount(records.fields) >= MIN_RECORD_VALUES ? records : undefined;
}

function strideAt(level: Element, runs?: Map<Element, WebAutomationExtractionProposal | undefined>): WebAutomationExtractionProposal | undefined {
  if (level.tagName.toUpperCase() !== "TR") return undefined;
  const container = level.parentElement;
  if (!container || container === document.documentElement) return undefined;
  const stride = detectTableRowStride(container, level, itemTemplateSignature, sameBaseClassTemplate);
  return stride === undefined ? undefined : strideProposal(stride, runs);
}

function strideProposal(stride: TableRowStride, runs?: Map<Element, WebAutomationExtractionProposal | undefined>): WebAutomationExtractionProposal | undefined {
  const first = stride.primary[0];
  if (!first) return undefined;
  if (runs?.has(first)) return runs.get(first);
  const proposal = runProposal(stride.primary, stride.container, stride.companionOffsets);
  runs?.set(first, proposal);
  return proposal;
}

function definitionListAt(level: Element, runs?: Map<Element, WebAutomationExtractionProposal | undefined>): WebAutomationExtractionProposal | undefined {
  const tag = level.tagName.toUpperCase();
  const container = tag === "DL"
    ? level
    : (tag === "DT" || tag === "DD") && level.parentElement?.tagName.toUpperCase() === "DL"
      ? level.parentElement
      : undefined;
  if (!container || container === document.documentElement) return undefined;
  const dl = detectDefinitionList(container, isVisibleCandidate);
  const first = dl?.terms[0];
  if (!dl || !first) return undefined;
  if (runs?.has(first)) return runs.get(first);
  const proposal = definitionListProposal(container, isVisibleCandidate);
  runs?.set(first, proposal);
  return proposal;
}

/** The level's run as a proposal, from `runs` when that run was already judged; see `inferListFromElement`. */
function proposalForLevel(level: Element, runs?: Map<Element, WebAutomationExtractionProposal | undefined>): WebAutomationExtractionProposal | undefined {
  if (!isRecordItemTag(level.tagName)) return undefined;
  const container = level.parentElement;
  if (!container || container === document.documentElement) return undefined;
  const run = sameTemplateSiblings(level, container);
  const first = run[0];
  if (!first) return undefined;
  if (runs?.has(first)) return runs.get(first);
  const proposal = runProposal(run, container);
  runs?.set(first, proposal);
  return proposal;
}

/** The run as a proposal, or `undefined` when it cannot be named and read. */
function runProposal(
  run: readonly Element[],
  container: Element,
  companionOffsets: readonly number[] = []
): WebAutomationExtractionProposal | undefined {
  const visibleRun = excludeTableHeaderRows(run.filter(isVisibleCandidate), container);
  if (visibleRun.length === 0) return undefined;
  const pair = visibleRun.length < MIN_ITEMS_PER_RUN;
  if (pair && !isRecordPair(visibleRun)) return undefined;
  if (isInlineSoupRun(visibleRun)) return undefined;

  const containerSelector = selectorFor(container);
  const item = generalizedItemSelector(visibleRun, containerSelector);
  if (!item) return undefined;
  const first = visibleRun[0];
  if (!first) return undefined;
  const fields = inferFields(first, visibleRun, companionOffsets);
  if (fields.length === 0) return undefined;
  if (pair && !isRecordPair(visibleRun, fields)) return undefined;
  // Auto-inferred list proposals never mark fields required: sparse or heterogeneous rows
  // matched by the generalized item selector yield `null` instead of failing the whole read.
  const optionalFields = fields.map((field) =>
    field.spec.required ? { ...field, spec: { ...field.spec, required: false } } : field
  );

  const pagination = detectPagination(visibleRun, container);
  return {
    container: containerSelector,
    item: item.selector,
    itemCount: visibleRun.length,
    fields: optionalFields,
    ...(pagination === undefined ? {} : { pagination }),
    confidence: Math.round(item.confidence * meanCoverage(withoutLineGroups(optionalFields)) * 100) / 100
  };
}

export function isThinProposal(proposal: WebAutomationExtractionProposal): boolean {
  return contentFieldCount(proposal.fields) <= 1;
}

export function outranksProposal(candidate: WebAutomationExtractionProposal, incumbent: WebAutomationExtractionProposal): boolean {
  const cThin = isThinProposal(candidate);
  const iThin = isThinProposal(incumbent);
  if (cThin !== iThin) return iThin;
  const cData = candidate.itemCount * contentFieldCount(candidate.fields, HALF_COVERAGE_THRESHOLD);
  const iData = incumbent.itemCount * contentFieldCount(incumbent.fields, HALF_COVERAGE_THRESHOLD);
  if (cData !== iData) return cData > iData;
  if (candidate.itemCount !== incumbent.itemCount) return candidate.itemCount > incumbent.itemCount;
  return candidate.confidence > incumbent.confidence;
}

/**
 * Evaluates repeating child runs directly hosted by `root` (or direct `tbody` rows when
 * `root` is a `<table>`) without descending into individual cards' internal descendants.
 */
export function directListProposal(
  root: Element,
  runs?: Map<Element, WebAutomationExtractionProposal | undefined>
): WebAutomationExtractionProposal | undefined {
  return styleMemo.run(() => withTableGridCache(() => {
    if (!isVisibleCandidate(root)) return undefined;
    let best: WebAutomationExtractionProposal | undefined;
    const consider = (proposal: WebAutomationExtractionProposal | undefined): void => {
      if (proposal && (best === undefined || outranksProposal(proposal, best))) best = proposal;
    };
    const directContainers: Element[] = root.tagName.toUpperCase() === "TABLE"
      ? [root, ...Array.from(root.children).filter((child) => child.tagName.toUpperCase() === "TBODY")]
      : [root];
    for (const container of directContainers) {
      if (!isVisibleCandidate(container)) continue;
      const defList = definitionListAt(container, runs);
      if (defList !== undefined) {
        consider(defList);
        continue;
      }
      const stride = detectTableRowStride(container, undefined, itemTemplateSignature, sameBaseClassTemplate);
      if (stride !== undefined) consider(strideProposal(stride, runs));
      for (const group of compatibleTemplateRuns(container)) {
        const lead = group[0];
        if (!lead) continue;
        consider(groupRecordsAt(lead, runs) ?? runProposalCached(group, container, runs));
      }
    }
    return best;
  }));
}

export function inwardListProposal(
  root: Element,
  runs?: Map<Element, WebAutomationExtractionProposal | undefined>
): WebAutomationExtractionProposal | undefined {
  return styleMemo.run(() => withTableGridCache(() => {
    let best: WebAutomationExtractionProposal | undefined;
    const seenContainers = new Set<Element>();
    const matchedCardItems = new Set<Element>();
    const queue: Array<Element | ShadowRoot> = [root];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if ("tagName" in current) {
        if (SKIPPED_INWARD_TAGS.has(current.tagName.toUpperCase()) || (current !== root && (matchedCardItems.has(current) || INLINE_SOUP_TAGS.has(current.tagName.toUpperCase()) || !isVisibleCandidate(current) || current.closest(SKIPPED_INWARD_REGIONS) !== null))) continue;
        if (current.shadowRoot != null) queue.push(current.shadowRoot);
        if (!seenContainers.has(current)) {
          seenContainers.add(current);
          const defList = definitionListAt(current, runs);
          if (defList !== undefined) {
            if (best === undefined || outranksProposal(defList, best)) best = defList;
            for (const child of Array.from(current.children)) matchedCardItems.add(child);
          } else {
            const stride = detectTableRowStride(current, undefined, itemTemplateSignature, sameBaseClassTemplate);
            if (stride !== undefined) {
              const proposal = strideProposal(stride, runs);
              if (proposal && (best === undefined || outranksProposal(proposal, best))) best = proposal;
            }
            for (const group of compatibleTemplateRuns(current)) {
              const lead = group[0];
              if (!lead) continue;
              const proposal = groupRecordsAt(lead, runs) ?? runProposalCached(group, current, runs);
              if (proposal && (best === undefined || outranksProposal(proposal, best))) best = proposal;
              if (proposal && proposal.itemCount >= MIN_ITEMS_PER_RUN && !isThinProposal(proposal) && contentFieldCount(proposal.fields, HALF_COVERAGE_THRESHOLD) >= MIN_RECORD_VALUES) {
                for (const member of group) matchedCardItems.add(member);
              }
            }
          }
        }
      }
      for (const child of Array.from(current.children)) queue.push(child);
    }
    return best;
  }));
}

function runProposalCached(
  run: readonly Element[],
  container: Element,
  runs?: Map<Element, WebAutomationExtractionProposal | undefined>
): WebAutomationExtractionProposal | undefined {
  const first = run[0];
  if (!first) return undefined;
  if (runs?.has(first)) return runs.get(first);
  const proposal = runProposal(run, container);
  runs?.set(first, proposal);
  return proposal;
}

/**
 * The element's siblings rendered from the same base template, itself included, each
 * followed by the same-template items nested in it -- a comment's replies --
 * in document order (`./nested-run/`). Siblings carrying modifier classes (`AdHolder`)
 * over the same shared base classes are grouped into the same logical run.
 */
function sameTemplateSiblings(element: Element, container: Element): Element[] {
  const groups = compatibleTemplateRuns(container);
  const matched = groups.find((group) => group.includes(element));
  const base = matched ?? [element];
  const sameTemplate = (child: Element): boolean => isRecordItemTag(child.tagName) && compatibleGroupMember(base, child);
  return withNestedItems(base, sameTemplate, itemTemplateSignature);
}

/**
 * Groups sibling record candidates inside `container` by template signature, merging
 * modifier-class variants (e.g. Sponsored `AdHolder` + Organic `s-result-item`) while
 * never pulling unrelated singletons like a table header row into the list.
 */
export function compatibleTemplateRuns(container: Element): Element[][] {
  const containerTag = container.tagName.toUpperCase();
  const rawChildren = Array.from(container.children);
  const candidateChildren = containerTag === "TBODY" || containerTag === "TABLE"
    ? excludeTableHeaderRows(rawChildren, container)
    : rawChildren;
  const exactGroups: Element[][] = [];
  const bySignature = new Map<string, Element[]>();
  for (const child of candidateChildren) {
    if (!isRecordItemTag(child.tagName)) continue;
    const signature = itemTemplateSignature(child);
    let group = bySignature.get(signature);
    if (!group) {
      group = [];
      bySignature.set(signature, group);
      exactGroups.push(group);
    }
    group.push(child);
  }
  if (exactGroups.length <= 1) return exactGroups;

  const merged: Element[][] = [];
  const consumed = new Set<Element[]>();
  for (const base of exactGroups) {
    if (consumed.has(base)) continue;
    consumed.add(base);
    const members = [...base];
    for (const other of exactGroups) {
      if (consumed.has(other)) continue;
      const anchor = base[0]!;
      const candidate = other[0]!;
      if (!sameBaseClassTemplate(anchor, candidate)) continue;
      if ((base.length < 2 || other.length < 2) && !sharesRecordStructure(anchor, candidate)) continue;
      consumed.add(other);
      members.push(...other);
    }
    // Preserve document order across merged template variants.
    const memberSet = new Set(members);
    merged.push(candidateChildren.filter((child) => memberSet.has(child)));
  }
  return merged;
}

/** Excludes `<thead>`/leading `<th>` header rows and pure-`<th>` subheader rows from table row runs when data rows exist. */
function excludeTableHeaderRows(rows: readonly Element[], container: Element): Element[] {
  const trRows = rows.filter((el) => el.tagName.toUpperCase() === "TR");
  if (trRows.length === 0) return [...rows];
  const table = container.tagName.toUpperCase() === "TABLE" ? container : container.closest("table");
  const grid = table ? cachedTableGrid(table) : undefined;
  const isHeader = (row: Element): boolean =>
    row.tagName.toUpperCase() === "TR" && (grid?.headerRows.has(row) === true || isPureHeaderRow(row));
  const dataRows = rows.filter((row) => !isHeader(row));
  return dataRows.some((row) => row.tagName.toUpperCase() === "TR") ? dataRows : [...rows];
}

function compatibleGroupMember(group: readonly Element[], candidate: Element): boolean {
  const anchor = group[0];
  if (!anchor) return false;
  if (itemTemplateSignature(anchor) === itemTemplateSignature(candidate)) return true;
  return sameBaseClassTemplate(anchor, candidate) && (group.length >= 2 && sharesRecordStructure(anchor, candidate));
}

export function sameBaseClassTemplate(anchor: Element, candidate: Element): boolean {
  if (anchor === candidate) return true;
  if (itemTemplateSignature(anchor) === itemTemplateSignature(candidate)) return true;
  if (!isRecordItemTag(candidate.tagName) || anchor.tagName !== candidate.tagName) return false;
  if ((anchor.getAttribute("role") ?? "").trim() !== (candidate.getAttribute("role") ?? "").trim()) return false;
  if (!compatibleTestIds(testIdFor(anchor), testIdFor(candidate))) return false;
  const anchorClasses = [...anchor.classList];
  const candidateClasses = [...candidate.classList];
  if (anchorClasses.length === 0 || candidateClasses.length === 0) return false;
  const anchorSet = new Set(anchorClasses);
  const candidateSet = new Set(candidateClasses);
  if (anchorClasses.every((name) => candidateSet.has(name)) || candidateClasses.every((name) => anchorSet.has(name))) return true;
  const shared = anchorClasses.filter((name) => candidateSet.has(name));
  if (shared.length === 0) return false;
  return hasLinkOrImage(anchor) && hasLinkOrImage(candidate) && sharesRecordStructure(anchor, candidate);
}

function hasLinkOrImage(element: Element): boolean {
  return element.querySelector("a[href], img") !== null;
}

function compatibleTestIds(left: string | undefined, right: string | undefined): boolean {
  if (left === undefined || right === undefined) return left === right;
  if (left === right) return true;
  const leftPrefix = left.replace(/\d+$/u, "");
  const rightPrefix = right.replace(/\d+$/u, "");
  return leftPrefix !== left && leftPrefix.length >= 2 && leftPrefix === rightPrefix;
}

/** Guard against merging a singleton header/summary row whose modifier class happens to extend the item base class. */
function sharesRecordStructure(left: Element, right: Element): boolean {
  if (left.childElementCount === 0 || right.childElementCount === 0) return false;
  if (left.querySelector("th") !== null || right.querySelector("th") !== null) return false;
  const marks = (root: Element): Set<string> => {
    const out = new Set<string>();
    for (const descendant of Array.from(root.querySelectorAll("*"))) {
      const tag = descendant.tagName.toLowerCase();
      if (tag === "a" && descendant.hasAttribute("href")) out.add("a[href]");
      else if (tag === "img") out.add("img");
      for (const cls of descendant.classList) out.add(`${tag}.${cls}`);
    }
    return out;
  };
  const leftMarks = marks(left);
  for (const mark of marks(right)) {
    if (leftMarks.has(mark)) return true;
  }
  return false;
}

/** The template an item is rendered from, as every grouping of siblings in this directory spells it. */
export function itemTemplateSignature(element: Element): string {
  return webAutomationItemSignature({
    tagName: element.tagName,
    role: element.getAttribute("role"),
    testId: testIdFor(element),
    classes: element.classList
  });
}

function isVisibleCandidate(element: Element): boolean {
  for (let current: Element | null = element; current; current = current.parentElement) {
    if (current.hasAttribute("hidden")) return false;
  }
  return isRenderedItem(element);
}

function isInlineSoupRun(run: readonly Element[]): boolean {
  if (run.length === 0 || !run.every((el) => INLINE_SOUP_TAGS.has(el.tagName.toUpperCase()))) return false;
  return !run.some(hasRecordSubstructure);
}

function hasRecordSubstructure(root: Element): boolean {
  const queue = Array.from(root.children);
  let visited = 0;
  while (queue.length > 0 && visited < 40) {
    const el = queue.shift()!;
    visited += 1;
    const tag = el.tagName.toUpperCase();
    if (tag === "A") {
      if (el.hasAttribute("href")) return true;
    } else if (RECORD_SUBSTRUCTURE_TAGS.has(tag)) {
      return true;
    }
    for (const child of Array.from(el.children)) queue.push(child);
  }
  return false;
}

/** The fields less any group of lines, which restates lines already measured (`line-group/`), so a group leaves the confidence as it was. */
function withoutLineGroups<T extends { spec: { lines?: boolean | undefined } }>(fields: readonly T[]): readonly T[] {
  const measured = fields.filter((field) => field.spec.lines !== true);
  return measured.length > 0 ? measured : fields;
}

function meanCoverage(fields: ReadonlyArray<{ coverage: number }>): number {
  return fields.reduce((total, field) => total + field.coverage, 0) / fields.length;
}
