// The fields a record exposes, inferred from one item of a run (C4).
//
// Where a field comes from, in the order the page offers them:
// - a table row's cells are read by the header above them, as `column` fields,
//   so the proposal survives a column reorder exactly as a hand-written
//   `column:` field does;
// - otherwise the item's own `data-*` attributes, which are what a page states
//   *about* an item rather than inside it -- `data-ad-id` on a sponsored card,
//   `data-item-id` on a listing -- read as `attribute` fields off the item;
// - and each descendant that names itself or carries a value: an `<img>`
//   gives its `src` and its `alt`, an `<a href>` gives its words as `text`
//   under its path and its URL as a `link` under the path and "url"
//   (`link-words/` says why both, and when only the URL), a form control
//   gives its live `value`, an element with a test id gives its `text`, an
//   icon badge -- no words, but an accessible name -- gives that name
//   (`badge-name.ts`), and a remaining leaf with words in it gives its `text`.
//
// **A column labelled by its path says what it holds, and until 2026-09-29 it
// did not.** On the everything store's cart a live build asked for "item,
// quantity and price" and read `quantity` = `"on"` and `price` = `"1"` on
// every row (`lane-run-mum06sfc-f1d9403f.md`). The line's select checkbox was
// its only `value` column, and the quantity and the price were two text
// columns whose labels were paths through hashed class names. Now a control is
// labelled by its type (`(number control)`), an unvalued checkbox or radio
// button is not offered at all (`record-control.ts`), and a text column whose
// every value is a number or a currency amount says so (`value-shape.ts`).
//
// **A value the page draws twice is proposed once, as the page's own tightest
// statement of it.** The everything store's rating is
// `<span aria-hidden="true">3.7</span>` beside `<i><span>3.7 out of 5 stars
// </span></i>`: two text leaves, both covering every item, sitting next to each
// other under labels that are hashed class names, so a model choosing columns
// has nothing to tell them apart with. It chose the sentence, and a nine-node
// Flow that branched correctly and read every requested column matched zero
// rows because every rating read `3.7 out of 5 stars` where `3.7` was expected
// (`test-runs/instances/r5/run-mudwci8d-de88aa32`). A leaf the page states more
// tightly elsewhere is no longer offered at all, so the trap is not put in
// front of the model rather than being explained to it. What counts as the same
// value stated twice is the page's own `aria-hidden` mark and never a reading
// of the words; `value-statement.ts` holds that rule and why it has to be a
// mark.
//
// **Sources come from the run, not from one item of it, and until 2026-09-23
// they came from one.** A mark is a value only some items carry -- the ad label
// on a sponsored card, the "Sponsored" tag on a promoted tile -- and the item
// the walk starts from is the run's first, so a mark the first item happens not
// to carry was invisible: measured model-free, the bigbox retailer's results
// page puts its advertisements at the second, seventh and eleventh tiles, and
// its "Sponsored" tag appeared in no proposal at all, while the everything
// store's was proposed only because its first card is an advertisement. A
// column nothing proposes is a column the model cannot ask for, and with no
// column naming the mark there is no way to say which items a read wants (C5).
// So every item of the run offers its sources, each is kept once, and each sits
// at the position it had in the item that first offered it.
//
// **A label some items carry in the same words is a mark, offered alone and
// never glued into another column** (t1077): it is proposed as a `badge` mark,
// and a link whose words are a title span's once such labels are left out
// offers only its URL (`item-mark/word-mark.ts`, `link-words/`).
//
// Coverage is the share of the run's items the field resolves in, and a field
// that does not resolve in every item is proposed optional, so a record that
// lacks it carries `null` rather than failing the read (decision D16).
//
// **A field whose element is, or sits inside, a sensitive control is proposed
// `handling: "exclude"`** -- decision D12's pre-selection, which the user may
// change in the picker but inference never can. The rule asked is
// `isWithinSensitiveControl`, the ancestor-aware one, not `isSensitiveFormControl`
// alone: `field-reader.ts` refuses a read that resolves to anything inside a
// sensitive control (D2), so a field proposed `include` there would refuse the
// whole extraction rather than read one column.
//
// No label is a record value (decision D3). A label is a test id, a column
// header or semantic definition term -- page structure, not a sample value
// (D16) -- an attribute name, an element's path, or an icon badge's
// accessible name when every item that has the badge gives it the same one,
// which makes it chrome like a button's caption rather than any record's value
// (`badge-name.ts`). The key is derived from
// the label by the one domain key function, so every key is one Core's dataset
// schema accepts.
//
// **An element is named by its path from the item, and until 2026-09-23 it was
// not.** A field was named by the element's tag and its position among its
// *parent's* children -- `span:nth-of-type(3)` -- and then kept only if that
// named exactly one element in the whole item. On anything but a flat item that
// is almost never true, so almost every field was dropped: measured model-free
// on the everything-store's search results, a product card exposed five fields
// -- the image's `src` and `alt`, one stray span, the delivery date and the Add
// to cart button -- and **not its name, its price, its rating or its link**,
// which are the four columns the instruction asked for. The model is shown only
// the columns detection proposes and may only keep and rename them, so the
// answer it could build was wrong before it chose anything. A path anchored at
// the item (`:scope > div > h2 > a > span`) names one element by construction,
// so a nested value is a field like any other. Since 2026-10-01 an element whose
// own class or `itemprop` names it alone in the item is read by that, anywhere
// in the item, before its path, so a layout that moves it keeps the column
// (`selectorWithinItem`); the label is still the path.
//
// **A value the page draws in pieces is one column** -- a price written as
// sibling spans for its whole number, decimals and currency -- offered as the
// element that holds the pieces (`composed-value/composed-value.ts`).
//
// **A group of lines only a position can name is also offered whole** -- the
// lines read joined, beside each positional line -- since 2026-10-17
// (`line-group/`).
//
// **A column means one kind of element in every item** -- a positional one
// that met different kinds in different templates is split (`template-kind/`)
// -- and **a value an element states only in an attribute is a column too**
// (`stated-name/`), both since 2026-10-17.
//
// **A control only some rows carry is a column, wherever in the run those rows
// sit** (t752). A request can define its set by the person's relation to each
// row -- the rows they belong to, the items they hold -- and the page says so
// with a control only the other rows carry: a join, borrow or follow button.
// Until 2026-10-20 such a control was proposed only by luck. Sources were
// discovered on the run's first dozen items alone, discovery stopped once those
// had offered sixty-four, and the eight places held for partial columns went to
// the widest-covering ones. On a feed mixing templates the first rows offer far
// more than sixty-four partial columns, so a control first carried by a later
// row was never a candidate, and one carried by few rows lost its place to
// commoner marks. Now every rendered item offers its sources, once per shape
// past the first dozen (`item-shape/`), and partial controls have places of
// their own (`field-budget/`), so a control's presence is readable per row.

import {
  webAutomationExtractionFieldKey,
  type WebAutomationExtractFieldKind,
  type WebAutomationExtractionProposalField,
  type WebAutomationExtractionProposalFieldSpec
} from "@fluxiq-web-extension/domain/client";
import { testIdFor } from "../describe-element";
import { isWithinSensitiveControl, textOutsideSensitiveControls } from "../sensitive-text";
import { styleMemo } from "../style-memo";
import { normalizeTitleKey, type VerifiedProductSummary, type VerifiedSideChannelSummary } from "../environment-view/side-channel";
import { badgeNaming, constantBadgeName } from "./badge-name";
import { wordMarkBadgeLabel } from "./field-label";
import { pathWithinItem as rawPathWithinItem, selectorWithinItem as rawSelectorWithinItem, type ElementName } from "./field-naming";
import { composesValue, isComposedPiece, isSingleCharInlinePiece, isSingleCharInlineRun } from "./composed-value";
import { readField } from "./field";
import { fieldElement } from "./field-element";
import { isExtractionHidden } from "./hidden-element";
import { itemAttributeSources } from "./item-attributes";
import { offersOwnLink } from "./item-link";
import { ownStateMarkSources, stateMarkSources, wordMarks, type WordMarks } from "./item-mark";
import { isTextLeaf, offersOwnText } from "./link-words";
import { pruneEquivalentFieldPaths } from "./path-equivalence";
import { keptSources } from "./field-budget";
import { itemShape } from "./item-shape";
import { positionalLine } from "./line-group";
import { recordControlType } from "./record-control";
import { statedAttributes } from "./stated-name";
import { separateKinds } from "./template-kind";
import { hasCurrencyPriceValues, valueShape } from "./value-shape";
import { cachedTableGrid, isPureHeaderRow, withTableGridCache, type TableGrid } from "./table-grid";
import { collectCompanionFieldSources } from "./table-stride";
import { hasPairedValue, statedMoreTightly } from "./value-statement";
import { definitionAssociations, definitionFieldSources } from "./definition-field";

/**
 * One place a record's value comes from, before it is keyed and measured. The
 * label and every selector here are page structure; no field of this type ever
 * holds a record value. A semantic definition term names its association.
 */
export type FieldSource = {
  kind: WebAutomationExtractFieldKind;
  /** What the picker shows: structural naming, including definition terms and a badge's constant accessible name; never a record value. */
  label: string;
  /** Where inside the item the value is read; absent, the item itself. Not used by `column`. */
  selector?: string | undefined;
  /** Exact structural definition term and whether this field reads the term or its associated value. */
  definition?: WebAutomationExtractionProposalFieldSpec["definition"];
  /** The attribute an `attribute` field reads. */
  attribute?: string | undefined;
  /** The header text a `column` field reads under. */
  header?: string | undefined;
  /** The header's position among the row's cells, which is how coverage is counted. */
  columnIndex?: number | undefined;
  /** Whether the element the field reads is, or sits inside, a sensitive control. */
  sensitive: boolean;
  /**
   * Whether the label is the element's path through the item rather than a
   * name the page's author wrote (a test id). Only a path label is completed
   * with what the element holds (`describedLabel`).
   */
  pathLabel?: boolean | undefined;
  /**
   * Whether the source reads an element with no words of its own by its
   * accessible name -- an icon badge -- so its label becomes that name when the
   * name is the same in every item that has the element (`badge-name.ts`).
   */
  accessibleName?: boolean | undefined;
  /** Whether the source reads its element as a container of lines, each child's words joined (`field-reader.ts`). */
  lines?: true | undefined;
  /** For a line named by its position among its siblings: the selector of the container offered whole beside it. */
  lineOf?: string | undefined;
  /** Whether the source reads, by its words, a control a person presses -- a button -- which only some rows may carry (see the header). */
  pressable?: true | undefined;
  /** The mark the source reads (CC2): a flag or a state as offered (`item-mark/`); a badge once its name is the same in every item. */
  mark?: WebAutomationExtractionProposalFieldSpec["mark"];
};

/** Inline text containers whose direct text nodes hold data beside child inline labels (`<span><span>Label:</span> 123</span>`). */
const INLINE_DATA_HOST_TAGS = new Set(["span", "small", "strong", "em", "b", "i", "mark", "code", "time", "abbr", "cite", "data"]);
const BLOCK_CHILD_TAGS = new Set([
  "div", "p", "ul", "ol", "dl", "table", "thead", "tbody", "tfoot", "tr", "td", "th",
  "section", "article", "aside", "nav", "header", "footer", "main", "form", "fieldset",
  "h1", "h2", "h3", "h4", "h5", "h6", "li", "dd", "dt", "blockquote", "pre", "figure"
]);
const ALPHANUMERIC = /[\p{L}\p{N}]/u;

function hasOwnDataText(element: Element): boolean {
  if (!INLINE_DATA_HOST_TAGS.has(element.tagName.toLowerCase())) return false;
  if (element.children.length === 0 || element.children.length > 4) return false;
  for (const child of Array.from(element.children)) {
    if (BLOCK_CHILD_TAGS.has(child.tagName.toLowerCase())) return false;
  }
  const ownWords = textOutsideSensitiveControls(element, "own").replace(/\s+/gu, " ").trim();
  return ALPHANUMERIC.test(ownWords);
}

/** Vue/Svelte scoped attributes carry generated hashes with no record-field semantics. */
const SCOPED_FRAMEWORK_ATTRIBUTE = /^(?:data-v-(?:app|[a-f0-9]+)|data-svelte-[a-z0-9]+)$/iu;

function isScopedFrameworkAttribute(name: string | undefined): boolean {
  return name !== undefined && SCOPED_FRAMEWORK_ATTRIBUTE.test(name);
}

/** The form controls whose live value a record can read. */
const VALUE_TAGS = new Set(["input", "textarea", "select"]);

/** How many sources one item offers before coverage is measured. Bounds the walk on a large item. */
const MAX_CANDIDATE_FIELDS = 64;

/** How many of a run's items a text column's shape is read from (`value-shape.ts`). */
const MAX_SHAPE_SAMPLES = 24;

/** How many of a run's items a source's own name is checked against (`ownName`) and whose labels vote (`mostGiven`). Every item is still walked and counts toward coverage. */
const MAX_SCANNED_ITEMS = 12;

/** How deep inside an item a field may sit. Past this the path is longer than it is worth reading. */
const MAX_PATH_STEPS = 12;

/** At most this many of an element's classes enter a path step, as the item signature caps its own. */
const MAX_STEP_CLASSES = 3;

const FIELD_NAMING_BOUNDS = { maxPathSteps: MAX_PATH_STEPS, maxStepClasses: MAX_STEP_CLASSES };
const pathWithinItem = (item: Element, element: Element) => rawPathWithinItem(item, element, FIELD_NAMING_BOUNDS);
const selectorWithinItem = (item: Element, element: Element, peers: readonly Element[]) => rawSelectorWithinItem(item, element, peers, FIELD_NAMING_BOUNDS);

/**
 * The fields the run exposes, keyed and measured, in the order the page offers
 * them. Empty when the item exposes nothing a record could read.
 */
export function inferFields(item: Element, run: readonly Element[], companionOffsets: readonly number[] = []): WebAutomationExtractionProposalField[] {
  return styleMemo.run(() => withTableGridCache(() => inferFieldsInPass(item, run, companionOffsets)));
}

function inferFieldsInPass(item: Element, run: readonly Element[], companionOffsets: readonly number[]): WebAutomationExtractionProposalField[] {
  // Coverage, after a few places for partial controls and marks, decides which
  // sources survive the bound, not the order the page offers them in: an item's
  // first descendants are its chrome and its value is further down. The kept
  // ones return to document order (`field-budget/`).
  // A state column's selector names its element only while on, so the split by kind, which widens selectors, never sees it (`item-mark/`).
  const marks = wordMarks(run);
  const found = fieldSources(item, run, marks);
  const sources: FieldSource[] = [
    ...separateKinds(found.filter((source) => source.mark !== "state"), run, (owner, element) => pathWithinItem(owner, element)?.label),
    ...found.filter((source) => source.mark === "state"),
    ...collectCompanionFieldSources(run, companionOffsets, {
      collect: (first, companions) => fieldSources(first, companions, wordMarks(companions)),
      rewrite: (discovered, companions) => {
        const companionMarks = wordMarks(companions);
        const split = separateKinds(discovered.filter((source) => source.mark !== "state"), companions, (owner, element) => pathWithinItem(owner, element)?.label);
        const marked = split.map((source) => {
          const badge = source.mark === undefined ? wordMark(source, companionMarks) : undefined;
          return badge === undefined ? source : { ...source, mark: badge };
        });
        return [...marked, ...discovered.filter((source) => source.mark === "state")];
      }
    })
  ];
  const tableGrids = new WeakMap<Element, TableGrid>();
  const measured = sources.map((source, position) => ({ source, position, coverage: coverageOf(source, run, tableGrids) }));
  const kept = keptSources(measured);
  const taken = new Set<string>();
  return kept.map(({ source, coverage }) => {
    const inferredMark = source.accessibleName === true ? undefined : source.mark ?? wordMark(source, marks);
    const label = describedLabel(source, run, inferredMark);
    const key = webAutomationExtractionFieldKey(label, taken);
    taken.add(key);
    // A badge is a mark only under a name every item gives it; one named per item is that item's data (`badge-name.ts`).
    const mark = source.accessibleName === true ? (label === source.label ? undefined : "badge" as const) : inferredMark;
    return { key, label, spec: proposedFieldSpec({ ...source, mark }, coverage), coverage };
  });
}

/** `"badge"` for a plain text column carrying the same chrome words across some items (`item-mark/word-mark.ts`). */
function wordMark(source: FieldSource, marks: WordMarks): "badge" | undefined {
  const plain = source.kind === "text" && !source.sensitive && source.lines !== true && source.definition === undefined && source.pressable !== true;
  return plain && source.selector !== undefined && marks(source.selector) ? "badge" : undefined;
}

/** Resolves a field's display label: constant badge chrome, value-shape suffix `(number)` / `(currency amount)`, or path label. */
function describedLabel(source: FieldSource, run: readonly Element[], mark?: WebAutomationExtractionProposalFieldSpec["mark"]): string {
  if (source.accessibleName === true) return badgeLabel(source, run);
  if (source.kind !== "text" || source.pathLabel !== true || source.sensitive) return source.label;
  if (mark === "badge" && source.selector !== undefined) {
    const namedBadge = wordMarkBadgeLabel(constantBadgeName(run, source.selector, undefined), source.label);
    if (namedBadge !== undefined) return namedBadge;
  }
  const reader = { kind: "text" as const, ...(source.selector === undefined ? {} : { selector: source.selector }),
    ...(source.definition === undefined ? {} : { definition: { term: source.definition.term, part: source.definition.part } }), required: false };
  const samples = run.slice(0, MAX_SHAPE_SAMPLES).map((item) => readField(item, source.label, reader) ?? "");
  const shape = valueShape(samples);
  if (shape === "currency amount" || (shape === undefined && hasCurrencyPriceValues(samples))) {
    const hasPriceWord = /\b(?:price|cost|amount)\b/iu.test(source.label);
    return hasPriceWord ? (shape === "currency amount" ? `${source.label} (currency amount)` : source.label) : `${source.label} (price)`;
  }
  return shape === undefined ? source.label : `${source.label} (${shape})`;
}

/**
 * The spec a source proposes. Pure: `required` follows from coverage, and a
 * sensitive source is `handling: "exclude"` whatever else it says (D12).
 */
export function proposedFieldSpec(source: FieldSource, coverage: number): WebAutomationExtractionProposalFieldSpec {
  return {
    kind: source.kind,
    ...(source.selector === undefined ? {} : { selector: source.selector }),
    ...(source.attribute === undefined ? {} : { attribute: source.attribute }),
    ...(source.header === undefined ? {} : { header: source.header }),
    ...(source.lines === true ? { lines: true } : {}),
    ...(source.kind === "text" && source.definition !== undefined ? { definition: { term: source.definition.term, part: source.definition.part } } : {}),
    ...(source.mark === undefined || source.sensitive ? {} : { mark: source.mark }),
    required: coverage >= 1,
    ...(source.sensitive ? { handling: "exclude" as const } : {})
  };
}

/**
 * A table row reads its cells by header; anything else reads what the run's
 * items offer -- their own marks and their descendants.
 *
 * A source is kept once, under the position it had in the item that first
 * offered it, and the sort is stable, so a mark that is an item's first child
 * sorts to the front of the proposal wherever in the run it was found, while
 * values two items share keep the order the page draws them in. The item the
 * caller named is walked first, so a run whose items are all alike proposes
 * exactly what it proposed before this existed.
 *
 * A source read by the element's own name (`ownName`) is offered by items
 * whose paths to it differ -- an advertisement with a "Sponsored" row above
 * the title, a layout that moves the price -- and is labelled with the path
 * most of the walked items have, so its label, and the key derived from it,
 * are the ones the run's usual item gives rather than whichever item came
 * first.
 */
function fieldSources(item: Element, run: readonly Element[], marks: WordMarks): FieldSource[] {
  const columns = columnSources(item, run);
  if (columns.length > 0) return columns;
  const collected = new Map<string, { source: FieldSource; position: number; labels: Map<string, number> }>();
  // `peers` check a field's own name (`ownName`), are walked first and vote on
  // labels; every other item is then walked once per shape for sources they
  // lack (see the header), each bounded by `elementSources`.
  const peers = [item, ...run.slice(0, MAX_SCANNED_ITEMS).filter((candidate) => candidate !== item)];
  const walkedShapes = new Set<string>();
  for (const candidate of [...peers, ...run.filter((other) => !peers.includes(other))]) {
    const voting = peers.includes(candidate);
    if (!voting) {
      // Equal markup can carry different semantic terms; those are different
      // record fields even beyond the initial label-voting sample.
      const shape = JSON.stringify([itemShape(candidate), definitionAssociations(candidate).map((pair) => pair.term)]);
      if (walkedShapes.has(shape)) continue;
      walkedShapes.add(shape);
    }
    let position = 0;
    const attrs = itemAttributeSources(candidate, run).filter((source) => !isScopedFrameworkAttribute(source.attribute));
    const offered: FieldSource[] = [...ownLinkSources(candidate), ...attrs, ...ownStateMarkSources(candidate), ...elementSources(candidate, peers, marks)];
    for (const source of offered) {
      position += 1;
      const identity = JSON.stringify([source.kind, source.selector ?? "", source.attribute ?? "", source.header ?? "", source.lines === true,
        source.definition?.term, source.definition?.part]);
      const seen = collected.get(identity);
      if (seen) {
        if (voting) seen.labels.set(source.label, (seen.labels.get(source.label) ?? 0) + 1);
        continue;
      }
      collected.set(identity, { source, position, labels: new Map([[source.label, 1]]) });
    }
  }
  const sources = [...collected.values()]
    .sort((left, right) => left.position - right.position)
    .map(({ source, labels }) => ({ ...source, label: mostGiven(labels) }));
  return pruneEquivalentFieldPaths(sources, run.includes(item) ? run : [item, ...run]);
}

/** The label the most items gave a source, the first given on a tie. */
function mostGiven(labels: ReadonlyMap<string, number>): string {
  let best = "";
  let count = 0;
  for (const [label, given] of labels) {
    if (given > count) {
      best = label;
      count = given;
    }
  }
  return best;
}

/**
 * An item that is itself a link offers its own address (`item-link/`), before
 * its own `data-*` attributes (`item-attributes/`, which says why they are
 * columns and when one is a flag mark).
 */
function ownLinkSources(item: Element): FieldSource[] {
  return offersOwnLink(item) ? [{ kind: "link" as const, label: `item ${LINK_LABEL_SUFFIX}`, sensitive: isWithinSensitiveControl(item) }] : [];
}

/**
 * One `column` source per header cell of the table the item is a row of, in
 * header order. Empty for an item that is not a row, or a row in a table with
 * no header row -- there the cells have no names, and reading them by position
 * is what a column reorder breaks.
 */
function columnSources(item: Element, run: readonly Element[]): FieldSource[] {
  if (item.tagName !== "TR") return [];
  const table = item.closest("table");
  if (!table) return [];
  const grid = cachedTableGrid(table);
  if (grid.columns.length === 0) return [];
  const sample = grid.headerRows.has(item) || isPureHeaderRow(item)
    ? run.find((row) => row.tagName === "TR" && !grid.headerRows.has(row) && !isPureHeaderRow(row))
    : item;
  if (!sample) return [];
  return grid.columns.map(({ colIndex, header, headerCell }) => {
    const bodyCell = grid.cellAt(sample, colIndex);
    return {
      kind: "column" as const,
      label: header,
      header,
      columnIndex: colIndex,
      sensitive: isWithinSensitiveControl(headerCell) || (bodyCell !== undefined && isWithinSensitiveControl(bodyCell))
    };
  });
}

/** What the item's descendants offer, in document order, one source per element but for an image. */
function elementSources(item: Element, peers: readonly Element[], marks: WordMarks): FieldSource[] {
  const sources: FieldSource[] = [];
  const definitions = definitionFieldSources(item, peers);
  // Each container of positional lines met in this item, with the selector it
  // is offered by, or `undefined` once it is known not to be offered.
  const containers = new Map<Element, string | undefined>();
  for (const element of item.querySelectorAll("*")) {
    if (sources.length >= MAX_CANDIDATE_FIELDS) break;
    if (insideHiddenSubtree(item, element)) continue;
    const tag = element.tagName.toLowerCase();
    // Definition-list text belongs to its semantic pair. Offering its leaves
    // again by an ordinal path would let a later row substitute another term.
    const definition = definitions.sources.get(element);
    if (definition !== undefined) sources.push(definition);
    if (definitions.owns(element)) continue;
    // What is inside a form control belongs to the control: a `<select>`'s
    // options are what its value may be rather than values of the record, and
    // the control itself is already a `value` source below. Scanning the whole
    // run made this visible -- a run of three labels, each holding a different
    // control, proposed the select's three options as text columns and so
    // stopped reading as the form it is (`detect-structure.ts`,
    // `isFormNotData`).
    if (withinValueControl(item, element)) continue;
    // A piece of a value the page draws in pieces is that value's, which its
    // parent offers whole (`composed-value/composed-value.ts`).
    if (isComposedPiece(item, element) || isSingleCharInlinePiece(item, element)) continue;
    const named = selectorWithinItem(item, element, peers);
    if (named === undefined) continue;
    const { selector, label } = named;
    const pathLabel = named.path;
    const sensitive = isWithinSensitiveControl(element);
    const offered = sources.length;
    if (tag === "img") {
      sources.push({ kind: "attribute", label: `${label} src`, selector, attribute: "src", sensitive });
      sources.push({ kind: "attribute", label: `${label} alt`, selector, attribute: "alt", sensitive });
    } else if (tag === "a" && element.getAttribute("href") !== null) {
      // A span inside the link that is a word mark over the run is no part of the link's own words (`link-words/`).
      const marked = (leaf: Element): boolean => {
        const leafName = selectorWithinItem(item, leaf, peers);
        return leafName !== undefined && marks(leafName.selector);
      };
      if (offersOwnText(item, element, marked)) sources.push({ kind: "text", label, selector, sensitive, pathLabel });
      sources.push({ kind: "link", label: `${label} ${LINK_LABEL_SUFFIX}`, selector, sensitive });
    } else if (VALUE_TAGS.has(tag)) {
      // A control is offered under what kind of control it is, and not at all
      // when its value is never the record's: an unvalued checkbox reads the
      // constant "on" (`record-control.ts`). A sensitive one is still offered,
      // excluded, so a run of nothing but secrets is refused as one (D12).
      const control = recordControlType(element);
      if (control !== undefined) sources.push({ kind: "value", label: pathLabel ? `${label} (${control} control)` : label, selector, sensitive, pathLabel });
      else if (sensitive) sources.push({ kind: "value", label, selector, sensitive, pathLabel });
    } else if (testIdFor(element) !== undefined || isSingleCharInlineRun(element)) {
      if (!statedMoreTightly(item, element)) {
        sources.push({ kind: "text", label, selector, sensitive, pathLabel, ...pressableMark(element) });
      }
    } else if (definitions.isListContainer(element)) {
      sources.push({ kind: "text", label, selector, sensitive, pathLabel, lines: true });
    } else {
      // An icon badge has no words, so it is never a text leaf, and a text
      // leaf is never a badge: the two branches cannot both apply.
      const badge = badgeSource(item, element, named, sensitive, peers);
      if (badge !== undefined) sources.push(badge);
      else if ((isTextLeaf(element) || hasOwnDataText(element) || composesValue(element) || hasPairedValue(element) || drawsShadowText(item, element, selector, label, sensitive)) && !statedMoreTightly(item, element)) {
        const line = positionalLine(item, element, selector, (container) => selectorWithinItem(item, container, peers), containers);
        if (line?.group !== undefined) sources.push({ kind: "text", ...line.group, sensitive: false, lines: true });
        sources.push({ kind: "text", label, selector, sensitive, pathLabel, ...(line === undefined ? {} : { lineOf: line.lineOf }), ...pressableMark(element) });
      }
    }
    // What an element that is a column states only in an attribute (`stated-name/`).
    if ((sources.length > offered || tag === "time") && tag !== "img" && !VALUE_TAGS.has(tag)) {
      for (const attribute of statedAttributes(element, selector, peers)) {
        if (!isScopedFrameworkAttribute(attribute)) sources.push({ kind: "attribute", label: `${label} ${attribute}`, selector, attribute, sensitive });
      }
    }
    // A control's pressed, checked, selected or disabled state, read only while it is on (`item-mark/`).
    sources.push(...stateMarkSources(element, named, sensitive));
  }
  return sources;
}

/** `{ pressable: true }` for a button -- a `<button>` or an element whose role is one -- and nothing otherwise (see the header). */
function pressableMark(element: Element): { pressable?: true } {
  const roles = (element.getAttribute("role") ?? "").split(/\s+/u);
  return element.tagName.toLowerCase() === "button" || roles.includes("button") ? { pressable: true } : {};
}

/**
 * An icon badge as a source (`badge-name.ts`): its naming attribute read as an
 * `attribute` field, or an `<svg>`'s `<title>` read as text. Labelled by its
 * path until `describedLabel` has the whole run to judge whether its name is
 * the same in every item.
 */
function badgeSource(item: Element, element: Element, name: ElementName, sensitive: boolean, peers: readonly Element[]): FieldSource | undefined {
  const naming = badgeNaming(element);
  if (naming === undefined) return undefined;
  if ("attribute" in naming) {
    return { kind: "attribute", label: `${name.label} ${naming.attribute}`, selector: name.selector, attribute: naming.attribute, sensitive, accessibleName: true };
  }
  const title = selectorWithinItem(item, naming.title, peers);
  if (title === undefined) return undefined;
  return { kind: "text", label: title.label, selector: title.selector, sensitive, pathLabel: title.path, accessibleName: true };
}

/** A badge's label: the name every item that has it gives it, or its path when there is no such name. A sensitive one is never read. */
function badgeLabel(source: FieldSource, run: readonly Element[]): string {
  if (source.sensitive || source.selector === undefined) return source.label;
  return constantBadgeName(run, source.selector, source.kind === "attribute" ? source.attribute : undefined) ?? source.label;
}

/**
 * What a link's URL column is labelled after its path, beside the link's text
 * column, which carries the path alone. The two read the same element, so the
 * label is the only thing a model choosing columns can tell them apart by.
 */
const LINK_LABEL_SUFFIX = "url";

/** Whether the element sits inside a form control of this item, whose contents are the control's own. */
function withinValueControl(item: Element, element: Element): boolean {
  for (let current: Element | null = element.parentElement; current; current = current.parentElement) {
    if (VALUE_TAGS.has(current.tagName.toLowerCase())) return true;
    if (current === item) return false;
  }
  return false;
}

function insideHiddenSubtree(item: Element, element: Element): boolean {
  return isExtractionHidden(element, item);
}

/**
 * Whether the element is a leaf whose words the page draws in an open shadow
 * root rather than in its light DOM, so `isTextLeaf` sees it empty.
 *
 * **Until 2026-09-30 such an element was never offered.** The professional
 * network draws each sent invitation's age with a childless `gl-time-ago`
 * whose words exist only in its shadow root, so no column held the age and
 * "withdraw every request a month or more old" had nothing to filter on
 * (`t195-w9-row-age-in-shadow.md`). The host is the deepest element a selector
 * can name, so it is the column. Its words are read once, through the field
 * reader, only to decide this, and never carried anywhere; a sensitive host is
 * never read at all.
 */
function drawsShadowText(item: Element, element: Element, selector: string, label: string, sensitive: boolean): boolean {
  if (sensitive || element.shadowRoot === null || element.children.length > 0) return false;
  return (readField(item, label, { kind: "text", selector, required: false }) ?? "") !== "";
}

/** The share of the run's items the field resolves in, from 0 to 1. */
function coverageOf(source: FieldSource, run: readonly Element[], tableGrids: WeakMap<Element, TableGrid>): number {
  if (run.length === 0) return 0;
  const found = run.filter((item) => resolvesIn(source, item, tableGrids)).length;
  if (found === run.length) return 1;
  return Math.min(0.99, Math.round((found / run.length) * 100) / 100);
}

/**
 * Whether the field would read something from this item. Presence only: no
 * value is read, and a `text` field resolves wherever its element is, because
 * an element with no words still gives the record an empty string.
 */
function resolvesIn(source: FieldSource, item: Element, tableGrids: WeakMap<Element, TableGrid>): boolean {
  if (source.kind === "text" && source.definition !== undefined) {
    return definitionAssociations(item, source.selector).some((pair) => pair.term === source.definition!.term);
  }
  if (source.kind === "column") {
    if (source.columnIndex === undefined) return false;
    const table = item.closest("table");
    if (!table) return false;
    let grid = tableGrids.get(table);
    if (!grid) {
      grid = cachedTableGrid(table);
      tableGrids.set(table, grid);
    }
    return grid.cellAt(item, source.columnIndex) !== undefined;
  }
  const element = fieldElement(item, source.selector);
  if (!element) return false;
  if (source.kind === "attribute") return source.attribute !== undefined && element.hasAttribute(source.attribute);
  if (source.kind === "link") return element.getAttribute("href") !== null;
  return true;
}

/**
 * Fills missing canonical product fields (`price`, `brand`, `availability`, `rating`, `sku`)
 * on an extracted row from a verified structured-metadata side channel, matching by `url`/`href`
 * first and then normalized `title`, without overwriting non-empty rendered values.
 */
export function enrichRecordWithSideChannel(
  record: Record<string, string | null>,
  sideChannel: VerifiedSideChannelSummary,
  baseUrl?: string
): Record<string, string | null> {
  const entity = matchVerifiedEntity(record, sideChannel, baseUrl);
  if (!entity) return record;
  const out: Record<string, string | null> = { ...record };
  const formattedPrice = entity.price
    ? (entity.currency && !entity.price.toUpperCase().includes(entity.currency) ? `${entity.price} ${entity.currency}` : entity.price)
    : undefined;
  const entries: ReadonlyArray<readonly [string, string | undefined]> = [
    ["price", formattedPrice],
    ["brand", entity.brand],
    ["availability", entity.availability],
    ["rating", entity.rating],
    ["sku", entity.sku]
  ];
  for (const [key, value] of entries) {
    if (!value) continue;
    const existing = out[key];
    if (existing === undefined || existing === null || existing.trim() === "") {
      out[key] = value;
    }
  }
  return out;
}

function matchVerifiedEntity(
  record: Record<string, string | null>,
  sideChannel: VerifiedSideChannelSummary,
  baseUrl?: string
): VerifiedProductSummary | undefined {
  const resolvedBase = baseUrl ?? (typeof location !== "undefined" ? location.href : undefined);
  const base = resolvedBase && URL.canParse(resolvedBase) ? new URL(resolvedBase) : undefined;
  for (const hrefField of ["url", "href"] as const) {
    const raw = record[hrefField];
    if (typeof raw !== "string" || !raw.trim()) continue;
    const trimmed = raw.trim();
    const direct = sideChannel.byHref.get(trimmed);
    if (direct) return direct;
    if (URL.canParse(trimmed, base)) {
      const parsed = new URL(trimmed, base);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        const normPath = parsed.pathname.length > 1 && parsed.pathname.endsWith("/")
          ? parsed.pathname.slice(0, -1).toLowerCase()
          : parsed.pathname.toLowerCase();
        const byExact = sideChannel.byHref.get(`${parsed.origin}${normPath}${parsed.search}`);
        if (byExact) return byExact;
        if (normPath.length > 1 && (!base || parsed.origin === base.origin)) {
          const byPath = sideChannel.byHref.get(normPath);
          if (byPath) return byPath;
        }
      }
    }
  }
  const title = record.title;
  if (typeof title === "string" && title.trim()) {
    return sideChannel.byNormalizedTitle.get(normalizeTitleKey(title));
  }
  return undefined;
}
