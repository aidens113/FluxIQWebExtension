// A detected repeating structure, as the model is shown it: an opaque
// extraction handle, and for each field a key, a label, what kind of read it is
// and how many items have it -- with how many items there are and how the list
// continues. No selector, ever (D3). Until 2026-10-06 no value either; each
// column now carries one short screened sample from the first item that has
// it, and a readable label where the page's is a generated class path
// (`./field-sample.ts`, live run `run-mux6nxst-c9bca37c`), because a model shown
// only class paths read the list over and over to learn its columns. No other
// value: never a form control's, never more than one per column.
//
// The page's detection arrives holding selectors; this module splits it in two,
// as `sanitize.ts` splits a snapshot. The packet goes to the model. The binding
// -- the `web.dom.extract_list` request the handle names -- goes to the handle
// store (`handles.ts`) and never leaves the domain. Both are cut from the same
// list of fields, so a handle never stands for a field the model was not shown.
//
// A field the page proposed `exclude` is a sensitive control (D12), and it is
// dropped from both halves outright, as the evidence packet drops a sensitive
// element rather than describing it. A run with nothing else is refused as
// `sensitive_value` by the caller.
//
// Every other field is listed, with its label whole (t200). Until 2026-09-30
// fields were popped from the end until the packet fit the call's byte budget,
// and the handle named only the fields that were left.
//
// **One record is a one-row table.** A list may have one item. A label/value
// receipt (a `<dl>` of Role, Company, Reference, Submitted) and a lone record
// on a page where nothing repeats arrive as the detection's proposal itself,
// with `itemCount: 1`, and pass through here as any list does. When the target
// sits outside the run the page found -- the reply card in a message thread,
// whose nearest run is the inbox's thread rows, which carry no price -- the
// page sends the card beside the run as `record`. It is split by the same rule
// into a second handle and binding, and the packet carries it as `record` with
// one closed sentence saying what it is and when to name it. Until 2026-10-01
// the model was shown only the thread rows, and no plan could read the card
// (t195 w19e, cause 1). A record's sensitive fields are dropped as a run's
// are. One with no field left (which the wire reader already refuses, in
// `extraction/structure-detection.ts`) would be left out, and the run answered
// alone.
//
// **A grid of grouped controls is also a list of its controls (t885, R2).** A
// timetable's days are the run, and each time in them was a positional column
// of its day's row, so no read could keep one time and not the next. Where the
// page sends the run's `cells` -- every control of one kind inside its items,
// each a row carrying its item's heading -- they are split by the same rule
// into a third handle and binding, and the packet carries them as `cells` with
// their marks and one closed sentence. The run is still the list.
//
// **A list whose section links to more says so.** Circleway's Friends home
// shows four of eight friend requests under a header whose "See all" opens the
// rest; the top bar's badge says 4, and the model read the four cards as the
// whole list (live run 36, `run-muq3uozx-3153564b`, cause 11). The page now
// sends that link beside the run as `continues`
// (`apps/extension/src/content/extraction/section-link/`), and the packet
// carries it with one closed sentence. The model already sees the link in the
// page view; the sentence tells it what the link means. It is never pagination:
// the handle's binding does not follow it.
//
// **A column says where it is in the page view.** On a site styled by atomic
// classes every label is a class path that means nothing
// (`div.x0531l50 > div.x1a4yqcp`), and a model shown seven of them mapped
// `mutual` to the Confirm button's column (live run 38, `run-muqilf9s-c3211328`,
// C2). Each field now carries `at`, the handle of its element in the first
// item that has the column, as the model was shown it (`./first-item/`), and
// the packet says once what `at` is. Until round 1002-M only the list's first
// item was looked in, so a column it lacked had no `at`: the "Request accepted"
// column only Amara's confirmed card had went unnamed, and the model filtered
// on the Delete column instead (`run-murwcaj0-40e56557`, R2). The page view
// prints that handle's words, so no value and no selector is added. A field
// whose element cannot be told has no `at`.
//
// **A control column's `at` names the one item it sits in (t504).** Lane D
// round 17 (`run-mv6lgt3s-c3aa6fac`) and round 15 both meant "the requests that
// qualify" and pressed the Confirm column's `at` -- the first row's Confirm,
// whose row did not qualify. The handle was printed apart from any row, so it
// read as the column's. A column whose element is a control (a button, a field,
// a link: anything the page view prints as one) now carries `atItem` beside
// `at`: the item as the page view marks it and that item's words
// (`item 1/8 (Ana Ruiz, Invoice for March)`, `./item-row.ts`). The handle is
// kept, rather than dropped for every row's handle: the page view already gives
// each row's control under its own marker, and without `at` a column of an
// atomic-class site is told by nothing (run 38 above). A text column carries
// no item: acting on it is not what it is for, and the packet then quotes no
// item's words but the samples it always had.
//
// **A list that continues is told as Next page on the same handle.** The read
// reads the page shown (S4, `read-list-collect-design.md` 6.1), so the
// packet no longer says how far a read would page: `paginationBound`, the
// detected read bound, is gone, and `pagination` says only how the list
// continues. Beside any pagination but `none`, `nextPageNote` says once, in
// this module's words, how every page is read: a Next page step naming this
// handle as `nextPage: {list}`, and a repeat on the read through it. The
// binding keeps the detected pagination, because Next page reads the way to
// the next page from it (`plan-resolution/next-page-slot.ts`).
//
// **Every packet says how its handle is read (t1020).** Live run
// `run-mwuuo3zk-75b482b3` was shown a list and its cells in one packet, each
// with its own handle and keys, and nothing said which keys went with which
// handle or how a new detection takes the place of a read the draft already
// held. It read the list's handle with the cells' keys (refused), then read
// the cells, and never put the list's columns into its read. `readNote` says
// once, around this handle: name it in `extractList` with keys from its own
// fields, a key under cells or record needs their handle, and a read the draft
// holds is replaced by running this read as a new step and dropping the old one.
//
// **A column says what kind of value it holds, and a list what its rows carry
// (t800, contracts CC1-CC3).** Each field with a sample, or a read that says
// it, carries `type` and its sample `parsed` as that type (`./column-type.ts`).
// A list whose page proposed marks -- a badge, a flag, a pressed, checked,
// selected or disabled state -- names them in `fieldMarks` by their field keys, with one
// closed sentence, `markNote`; a mark's field holds a value only on the rows
// that carry it, so `is: "present"` on it keeps exactly those rows. Where the
// detection's capture can answer, `rowIdentity` names the field that says
// which item a row is and `items` gives each item, in list order, its
// `itemKey` and its marks, with `itemsNote` (`./list-items/`). A detection with
// none of these gives none of them, and the packet is what it was.
//
// **Every packet declares each list's paging for Core (t1032).** `listPaging`
// names, per handle's binding, the `listKey` a read of that list carries and
// whether the binding kept a pager, so Core's result can say a step whose list
// shows no pager holds one page instead of its paging being not yet checked
// (`./list-paging.ts`).
//
// **Every column has a readable name a read keeps it under (t1038, D13).** A
// key the page's words gave is its own name; a class-path key gets one from
// what its element is and what of it is read (`./column-names.ts`), shown as
// the field's `name` and kept in the binding's `names`, so a read with no
// `fields` keeps every column under a name a person would use, and a read may
// name a column by its name or its key. `readNote` says so.

import {
  WEB_AUTOMATION_EXTRACT_MAX_PAGES,
  type WebAutomationExtractFieldKind,
  type WebAutomationExtractFieldSpec,
  type WebAutomationExtractListPagination
} from "../../../actions/extraction";
import type { WebAutomationExtractionProposal, WebAutomationStructureDetection } from "../../../extraction";
import { present } from "../present";
import { screenedPageText } from "../withheld";
import type { WebLlmEvidenceElement } from "../elements";
import { webLlmViewTraits } from "../page-view";
import { webLlmColumnType, type WebLlmColumnType } from "./column-type";
import { webLlmReadableColumnNames } from "./column-names";
import { webLlmShownColumn } from "./field-sample";
import { webLlmCaptureWalk, webLlmFirstItemElements, webLlmFirstItemHandles, webLlmFirstItemLines, type WebLlmFirstItemPages } from "./first-item";
import type { WebLlmExtractionBinding } from "./handles";
import { webLlmItemRow } from "./item-row";
import { webLlmStructureListPaging } from "./list-paging";
import { webLlmListItems, type WebLlmStructureItem, type WebLlmStructureMark } from "./list-items";
import { webLlmStoredColumnLabel } from "./stored-label";
import { webLlmUniqueStoredLabels } from "./stored-labels";

export const WEB_LLM_STRUCTURE_SCHEMA_VERSION = "web-llm-structure.v1" as const;

/**
 * How the list continues past what the page shows now, in words a model can
 * act on: `next_link` and `numbered_pages` are controls that move to another
 * page, `load_more_button` appends to this one, `infinite_scroll` appends as
 * the page scrolls, and `none` means nothing was detected. Each but `none` is
 * followed by Next page, whatever the control (`nextPageNote`).
 */
export const WEB_LLM_STRUCTURE_PAGINATION_MODES = ["none", "next_link", "load_more_button", "infinite_scroll", "numbered_pages"] as const;

export type WebLlmStructurePaginationMode = (typeof WEB_LLM_STRUCTURE_PAGINATION_MODES)[number];

/** What the packet says of a `record`: domain text, never the page's. */
const RECORD_NOTE = "record is the one item you aimed at, read as a one-row table; name its handle in extractList when the instruction is about that item";

/** What the packet says of `cells`: domain text, never the page's. */
const CELLS_NOTE = "cells is the same list read one row per control inside its items, each row with its item's heading as group heading; name its handle in extractList when the instruction is about those controls one by one, and keep the rows it wants with where on group heading and the row's own fields";

/** What the packet says of `at`, once, when a field carries one: domain text. */
const AT_NOTE = "a field's at is the handle of that column's element in the first item that has it, never of the whole column; its line in the page view shows what the column holds. at is that item's own element, so acting on it acts on that item only -- for a control, the item its atItem names by place and words; to act on the rows a listing keeps, use the control inside one of the rows it keeps";

/** What the packet says of `fieldMarks`, once, when the list has any: domain text. */
const MARK_NOTE = "fieldMarks are the fields that mark a row by being there or not -- a badge, a flag, a pressed, checked, selected or disabled state -- each named by its field key as id; a mark's field holds a value only on the rows that carry it, so where {field: id, is: \"present\"} keeps the rows that carry it and is: \"absent\" the rows that do not";

/** What the packet says of `items`, once, when the list has them: domain text. */
const ITEMS_NOTE = "items are the list's items in page order, the first being item 1: itemKey is the item's identity read from the rowIdentity fields, the same each time the page is read, and marks says of each mark id whether the item carries it (on) or not (off)";

/**
 * What the packet says of a list that continues: domain text around the
 * list's own handle, so the step that moves it names the same list the read
 * names. No control, selector or page value: Next page finds its way from the
 * handle's binding.
 */
function nextPageNote(handle: string): string {
  return `this list goes on past this page, and a read reads this page only; for every page, add Next page with nextPage: {list: "${handle}"} after the read, then repeat the read through Next page while it succeeds`;
}

/**
 * How this list is read, and how its read takes the place of one the draft holds (t1020, header): domain text
 * around the list's own handle. No key, sample or page word: the keys are the packet's own fields.
 */
function readNote(handle: string): string {
  return `read this list by naming "${handle}" in extractList; it keeps every field above, each under its name (its key where it has no name), `
    + "and fields, written as {your name: name or key}, is optional and only picks the columns you ask for; "
    + "a key is read only through the handle it is listed under, so a key under cells or record needs that handle. "
    + "To replace a read the draft already holds, run this read as a new step and drop the old read step";
}

/** What the packet says of a section's link to more: domain text around the link's closed-phrase label. */
function continuesNote(label: string): string {
  return `this section links to more items ("${label}"); the list here may be partial -- open it to read every item`;
}

export type WebLlmStructureField = {
  /** The record field key the handle's extraction writes this column under (D16). */
  key: string;
  /**
   * The readable name a read keeps this column under when its `fields` does not name it (`./column-names.ts`, t1038):
   * present only where the key is a generated class path, and then a read may name the column by either.
   */
  name?: string;
  /**
   * What the column is called: a test id, a column header, an attribute name,
   * or an icon badge's accessible name when every item that has the badge gives
   * it the same one (`apps/extension/src/content/extraction/badge-name.ts`).
   * Page structure; where that is a generated class path, what the element is
   * and its sample instead (`link: 'Tom Becker'`, `./field-sample.ts`).
   * That readable label is the model's alone: the handle's stored schema labels
   * the column by the page's words or its key, never a sample (`./stored-label.ts`, t997).
   */
  label: string;
  kind: WebAutomationExtractFieldKind;
  /** The share of items that have the field, from 0 to 1. Below 1, a record without it carries `null`. */
  coverage: number;
  /**
   * The page-view handle of the field's element in the first item that has it, as the
   * model was last shown the page (`./first-item/`). Absent when that element
   * cannot be told or was not shown.
   */
  at?: string;
  /**
   * Only beside the `at` of a control (a button, a field, a link): the one item
   * that control sits in, as the page view marks it, with that item's words --
   * `item 1/8 (Ana Ruiz, Invoice for March)` (`./item-row.ts`, t504). Absent for
   * a text column, a control in no item of a list of several, or no `at`.
   */
  atItem?: string;
  /**
   * The field's value in the first item that has it, screened, one line and
   * short (`./field-sample.ts`). Absent for a form control's value, a withheld
   * one, or an element that cannot be told.
   */
  sample?: string;
  /** What kind of value the column holds (CC1, `./column-type.ts`); absent where it cannot be said. */
  type?: WebLlmColumnType;
  /** The sample read as `type`: a number, or a day or instant that does not depend on when it is read. */
  parsed?: number | string;
};

/** The run's own section linking to more of it, outside its items and its pagination. */
export type WebLlmStructureContinues = {
  /** The link's label, one of a closed set of phrases ("See all", "View more"). */
  label: string;
  /** The link's path on the page's origin, when it is a link. */
  path?: string;
  /** What the link means. A sentence of this module around the label. */
  note: string;
};

/** The one item the detection was aimed at, beside the run it found outward, under its own handle. */
export type WebLlmStructureRecord = {
  /** The opaque handle that names this one-item list. Copy it exactly into `extractList`. */
  handle: string;
  itemCount: number;
  fields: WebLlmStructureField[];
  /** What the record is and when to name it. A constant of this module. */
  note: string;
};

/** The list's controls, one row each with its item's heading, under their own handle (t885, R2). */
export type WebLlmStructureCells = {
  /** The opaque handle that names this list of controls. Copy it exactly into `extractList`. */
  handle: string;
  itemCount: number;
  fields: WebLlmStructureField[];
  /** The fields that mark a row by being there or not, as the list's own `fieldMarks`; absent when there are none. */
  fieldMarks?: WebLlmStructureMark[];
  /** What the cells are and when to name them. A constant of this module. */
  note: string;
};

export type WebLlmRepeatingStructure = {
  schemaVersion: typeof WEB_LLM_STRUCTURE_SCHEMA_VERSION;
  trust: "untrusted-page-evidence";
  /** The page it was detected on: origin and path. */
  location: string;
  /** The opaque handle that names this structure. Copy it exactly; it addresses nothing by itself. */
  extraction: string;
  /** The observed target the detection started from, when the call named one. */
  target?: string;
  /**
   * What the page calls the list, when it says so: the container's accessible
   * name, a table's caption, or the heading straight before it (`./list-name.ts`).
   * Page structure, screened, never a value read inside an item. The chat names
   * the detection by it (R2-U-9).
   */
  list?: string;
  itemCount: number;
  fields: WebLlmStructureField[];
  pagination: WebLlmStructurePaginationMode;
  /** How this handle is read and how its read replaces one the draft holds. A sentence of this module around the handle (t1020). */
  readNote: string;
  /** How every page of a list that continues is read: Next page on this handle, and a repeat. A sentence of this module; absent when `pagination` is `none`. */
  nextPageNote?: string;
  /** Per list a handle here names, its `listKey` as a read of it carries one and whether it shows a way to another page, for Core's result (`./list-paging.ts`, t1032). */
  listPaging?: ReturnType<typeof webLlmStructureListPaging>;
  /** How sure the detection is, from 0 to 1. */
  confidence: number;
  /** The one item the target belongs to, when it lies outside the list above. */
  record?: WebLlmStructureRecord;
  /** The list's controls one row each, when its items group controls into a grid. */
  cells?: WebLlmStructureCells;
  /** The section's link to more items, when the list here may be partial. */
  continues?: WebLlmStructureContinues;
  /** What a field's `at` is. A constant of this module, present when any field, the record's included, has one. */
  atNote?: string;
  /** The fields that mark a row by being there or not (CC2), by field key; absent when the page proposed none. */
  fieldMarks?: WebLlmStructureMark[];
  /** What `fieldMarks` are and how a read keeps the rows that carry one. A constant of this module. */
  markNote?: string;
  /** The field whose value says which item a row is (CC3); absent where the capture proves none. */
  rowIdentity?: string[];
  /** Each item in list order, with its key and its marks (CC2, CC3); absent where the capture answers neither. */
  items?: WebLlmStructureItem[];
  /** What `items` are. A constant of this module, present with them. */
  itemsNote?: string;
};

/** A detection split into what the model sees and what each handle keeps. */
export type WebLlmStructureSplit = {
  packet: WebLlmRepeatingStructure;
  binding: WebLlmExtractionBinding;
  /** The record's binding, under `recordHandle`; absent when there is no record or none of its fields is readable. */
  recordBinding: WebLlmExtractionBinding | undefined;
  /** The cells' binding, under `cellsHandle`; absent when there are no cells or none of their fields is readable. */
  cellsBinding: WebLlmExtractionBinding | undefined;
};

type DetectedStructure = Extract<WebAutomationStructureDetection, { ok: true }>;

export type WebLlmStructurePacketInput = {
  detection: DetectedStructure;
  handle: string;
  /** The handle reserved for `detection.record`; ignored when the detection carries none. */
  recordHandle: string | undefined;
  /** The handle reserved for `detection.cells`; ignored when the detection carries none. */
  cellsHandle?: string | undefined;
  location: string;
  target: string | undefined;
  /** What the page calls the list (`./list-name.ts`); absent when it gives no name. */
  list?: string | undefined;
  frameId: number | undefined;
  /** The pathname of the child frame's document the list was detected in (`./handles.ts`). */
  frameUrlPath: string | undefined;
  /** The captures each field's `at` is found with; `undefined` gives no field one. */
  firstItem: WebLlmFirstItemPages | undefined;
};

/** A field a handle may read: `shown` is the model's, `stored` the label its stored schema keeps (`./stored-label.ts`). */
type ReadableField = { key: string; spec: WebAutomationExtractFieldSpec; coverage: number; shown: WebLlmStructureField; stored: string; name: string };

/**
 * The packet and the bindings, or `undefined` when no field of the run is left
 * once the sensitive ones are dropped. Each half is cut from the same list, so
 * a handle names exactly the fields the model was shown.
 */
export function splitDetectedStructure(input: WebLlmStructurePacketInput): WebLlmStructureSplit | undefined {
  const proposal = input.detection.proposal;
  const readable = readableFields(proposal, input.firstItem);
  if (readable.length === 0) return undefined;
  const infiniteScroll = input.detection.infiniteScroll === true;
  const record = input.detection.record;
  const recordReadable = record === undefined || input.recordHandle === undefined ? [] : readableFields(record, input.firstItem);
  const recordBinding = record === undefined || input.recordHandle === undefined || recordReadable.length === 0
    ? undefined
    : boundList(input, input.recordHandle, record, recordReadable, boundPagination(record.pagination, false), true);

  const cells = cellsOf(input);
  const paginate = boundPagination(proposal.pagination, infiniteScroll);
  const pagination = paginationMode(proposal.pagination, infiniteScroll);
  const rows = webLlmListItems(
    proposal.itemCount,
    readable.map((field) => ({ key: field.key, label: field.shown.label, spec: field.spec, coverage: field.coverage })),
    input.firstItem === undefined ? undefined : webLlmCaptureWalk(proposal, input.firstItem.detected)
  );
  // A primary proposal of one item with no way to continue is a record by
  // construction: a list needs a run of three or a record pair, so only the
  // label/value receipt and a lone record are sent with one item.
  const binding = boundList(input, input.handle, proposal, readable, paginate, proposal.itemCount === 1 && paginate === undefined, rows.rowIdentity);
  const packet = present<WebLlmRepeatingStructure>({
    schemaVersion: WEB_LLM_STRUCTURE_SCHEMA_VERSION,
    trust: "untrusted-page-evidence",
    location: input.location,
    extraction: input.handle,
    target: input.target,
    list: input.list,
    itemCount: proposal.itemCount,
    fields: readable.map((field) => field.shown),
    pagination,
    readNote: readNote(input.handle),
    nextPageNote: pagination === "none" ? undefined : nextPageNote(input.handle),
    listPaging: webLlmStructureListPaging([binding, recordBinding, cells?.binding]),
    confidence: proposal.confidence,
    record: recordBinding === undefined ? undefined : {
      handle: recordBinding.handle,
      itemCount: recordBinding.itemCount,
      fields: recordReadable.map((field) => field.shown),
      note: RECORD_NOTE
    },
    cells: cells?.shown,
    continues: continuesOf(input.detection.continues),
    atNote: [...readable, ...(recordBinding === undefined ? [] : recordReadable)].some((field) => field.shown.at !== undefined) || cells?.shown.fields.some((field) => field.at !== undefined) === true ? AT_NOTE : undefined,
    fieldMarks: rows.fieldMarks,
    markNote: rows.fieldMarks === undefined && cells?.shown.fieldMarks === undefined ? undefined : MARK_NOTE,
    rowIdentity: rows.rowIdentity,
    items: rows.items,
    itemsNote: rows.items === undefined ? undefined : ITEMS_NOTE
  });
  return { packet, binding, recordBinding, cellsBinding: cells?.binding };
}

/**
 * The cells as the model is shown them and the binding their handle keeps, or
 * `undefined` when the page sent none or none of their fields is readable. They
 * continue as the run does, so their binding keeps its pagination.
 */
function cellsOf(input: WebLlmStructurePacketInput): { shown: WebLlmStructureCells; binding: WebLlmExtractionBinding } | undefined {
  const cells = input.detection.cells;
  if (cells === undefined || input.cellsHandle === undefined) return undefined;
  const readable = readableFields(cells, input.firstItem);
  if (readable.length === 0) return undefined;
  const binding = boundList(input, input.cellsHandle, cells, readable, boundPagination(cells.pagination, false), false);
  const marks = webLlmListItems(cells.itemCount, readable.map((field) => ({ key: field.key, label: field.shown.label, spec: field.spec, coverage: field.coverage })), undefined).fieldMarks;
  return { shown: present<WebLlmStructureCells>({ handle: binding.handle, itemCount: binding.itemCount, fields: readable.map((field) => field.shown), fieldMarks: marks, note: CELLS_NOTE }), binding };
}

/** The section link as the model is shown it, or `undefined` when the page sent none or its label screens to nothing. */
function continuesOf(continues: DetectedStructure["continues"]): WebLlmStructureContinues | undefined {
  if (continues === undefined) return undefined;
  const label = screenedPageText(continues.label);
  if (label === undefined) return undefined;
  return present<WebLlmStructureContinues>({ label, path: continues.path, note: continuesNote(label) });
}

/**
 * The proposal's fields a model may be shown and a handle may read: every one
 * not proposed `exclude`, each with its element's handle where it can be told.
 */
function readableFields(proposal: WebAutomationExtractionProposal, firstItem: WebLlmFirstItemPages | undefined): ReadableField[] {
  const at = firstItem === undefined ? new Map<string, string>() : webLlmFirstItemHandles(proposal, firstItem);
  // Each column's element in the first item that has it, in the detection's own capture: its sample and readable label (`./field-sample.ts`).
  const elements = firstItem === undefined ? new Map<string, WebLlmEvidenceElement>() : webLlmFirstItemElements(proposal, firstItem.detected);
  // A `lines` column's sample is its container's lines joined, as the page reads it.
  const lines = firstItem === undefined ? new Map<string, readonly WebLlmEvidenceElement[]>() : webLlmFirstItemLines(proposal, firstItem.detected);
  const fields = proposal.fields
    .filter((field) => field.spec.handling !== "exclude")
    .map((field) => {
      const column = webLlmShownColumn(screenedPageText(field.label) ?? field.key, elements.get(field.key), field.spec, lines.get(field.key), firstItem?.detected.evidence.elements);
      const handle = at.get(field.key);
      const typed = webLlmColumnType(field.label, field.spec, column.sample);
      return {
        key: field.key,
        spec: field.spec,
        coverage: field.coverage,
        shown: shownField(field.key, column.label, field.spec.kind, field.coverage, handle, controlItem(firstItem, handle), column.sample, typed),
        stored: webLlmStoredColumnLabel(field.key, field.label),
        page: field.label
      };
    });
  // Each column's readable name, unique within this list and never another column's key (`./column-names.ts`).
  const names = webLlmReadableColumnNames(fields.map((field) => ({ key: field.key, pageLabel: field.page, shownLabel: field.shown.label, spec: field.spec })));
  return fields.map((field): ReadableField => {
    const name = names[field.key] ?? field.key;
    const was = field.shown;
    const shown = name === field.key ? was : present<WebLlmStructureField>({ key: was.key, name, label: was.label, kind: was.kind, coverage: was.coverage, at: was.at, atItem: was.atItem, sample: was.sample, type: was.type, parsed: was.parsed });
    return { key: field.key, spec: field.spec, coverage: field.coverage, shown, stored: field.stored, name };
  });
}

/**
 * The item a control column's `at` sits in, as the page the model was shown
 * marks it, with its words (`./item-row.ts`, header); `undefined` for a column
 * the page view prints as text, or an `at` in no item of a list of several.
 */
function controlItem(firstItem: WebLlmFirstItemPages | undefined, handle: string | undefined): string | undefined {
  const shown = firstItem?.shown;
  if (shown === undefined || handle === undefined) return undefined;
  const element = shown.evidence.elements.find((candidate) => candidate.target === handle);
  if (element === undefined || webLlmViewTraits(element).lineRole !== "control") return undefined;
  return webLlmItemRow(shown.evidence, handle);
}

/** The binding one handle keeps: the proposal's item, the readable fields under the keys shown, and its pagination. */
function boundList(
  input: WebLlmStructurePacketInput,
  handle: string,
  proposal: WebAutomationExtractionProposal,
  readable: ReadableField[],
  paginate: WebAutomationExtractListPagination | undefined,
  oneRecord: boolean,
  rowIdentity?: readonly string[]
): WebLlmExtractionBinding {
  // The page's column words or the key, never the readable label the model is shown, which may quote a value (t997).
  const labels = webLlmUniqueStoredLabels(readable.map((field) => ({ id: field.key, label: field.stored })));
  return present<WebLlmExtractionBinding>({
    handle,
    location: input.location,
    frameId: input.frameId,
    frameUrlPath: input.frameUrlPath,
    extractList: present<WebLlmExtractionBinding["extractList"]>({
      item: proposal.item,
      itemElement: undefined,
      fields: Object.fromEntries(readable.map((field) => [field.key, readableSpec(field.spec)])),
      paginate,
      maxItems: undefined,
      selection: undefined,
      minItems: undefined,
      answer: undefined,
      // A detection describes a list; which of its items a read wants is the
      // plan's to say, and `plan-resolution/extraction/conditions.ts` writes it there (C5).
      where: undefined,
      // Likewise which duplicates to drop and what order to return.
      dedupe: undefined,
      sort: undefined,
      // Whether the read opens each kept row's own collapsed text is the plan's to say too (t752).
      discloseText: undefined,
      // Which of the detected columns the read is asked for is the plan's to say too (t1033).
      askedFields: undefined,
      // The run's moment relative dates are read against is the dispatch's to fill (t800, K1), never a detection's.
      now: undefined
    }),
    itemCount: proposal.itemCount,
    // The readable name a read keeps each column under, where it is not the key (`./column-names.ts`).
    names: namesOf(readable),
    recordSchema: present<NonNullable<WebLlmExtractionBinding["recordSchema"]>>({
      schemaVersion: "0.1",
      fields: readable.map((field, index) => present<NonNullable<WebLlmExtractionBinding["recordSchema"]>["fields"][number]>({
        id: field.key,
        label: labels[index]!,
        valueType: "string",
        semanticType: field.shown.type,
        mark: field.spec.mark,
        required: undefined,
        handling: undefined
      })),
      primaryKey: rowIdentity?.length ? [...rowIdentity] : undefined
    }),
    oneRecord: oneRecord ? true : undefined
  });
}

/** The names of the columns whose name is not their key, by key; `undefined` when every column's key is its name. */
function namesOf(readable: readonly ReadableField[]): Record<string, string> | undefined {
  const renamed = readable.filter((field) => field.name !== field.key);
  return renamed.length === 0 ? undefined : Object.fromEntries(renamed.map((field) => [field.key, field.name]));
}

function shownField(
  key: string,
  label: string,
  kind: WebAutomationExtractFieldKind,
  coverage: number,
  at: string | undefined,
  atItem: string | undefined,
  sample: string | undefined,
  typed: { type?: WebLlmColumnType; parsed?: number | string }
): WebLlmStructureField {
  return present<WebLlmStructureField>({
    key,
    // Its readable name is given once every column of the list is known (`readableFields`).
    name: undefined,
    // A label is page structure, but it is still page text: one line,
    // screened, and the key when nothing readable is left of it.
    label: screenedPageText(label) ?? key,
    kind,
    coverage: Math.round(coverage * 100) / 100,
    at,
    atItem,
    sample,
    type: typed.type,
    parsed: typed.parsed
  });
}

/** The spec the handle keeps: the proposal's, with the handling left at its default, since every kept field is read. */
function readableSpec(spec: WebAutomationExtractFieldSpec): WebAutomationExtractFieldSpec {
  return present<WebAutomationExtractFieldSpec>({
    kind: spec.kind,
    selector: spec.selector,
    group: spec.group,
    attribute: spec.attribute,
    header: spec.header,
    definition: spec.definition === undefined ? undefined : { term: spec.definition.term, part: spec.definition.part },
    required: spec.required,
    handling: undefined,
    lines: spec.lines,
    identity: spec.identity,
    mark: spec.mark,
    shown: spec.shown,
    element: undefined
  });
}

function paginationMode(pagination: WebAutomationExtractListPagination | undefined, infiniteScroll: boolean): WebLlmStructurePaginationMode {
  if (pagination === undefined) return infiniteScroll ? "infinite_scroll" : "none";
  if (pagination.mode === "loadMore") return "load_more_button";
  if (pagination.mode === "numbered") return "numbered_pages";
  if (pagination.mode === "scroll") return "infinite_scroll";
  return "next_link";
}

/**
 * The pagination the handle keeps, which Next page reads its way from and the
 * read never does. A detected control keeps what the page proposed. A feed the page only declared keeps a scroll bounded like the
 * picker bounds a control the page advertises no count for: by the domain's
 * own page bound, which the page-side reader stops short of when the feed ends.
 * A record is one item and continues nowhere, so the feed is never its.
 */
function boundPagination(pagination: WebAutomationExtractListPagination | undefined, infiniteScroll: boolean): WebAutomationExtractListPagination | undefined {
  if (pagination !== undefined) return structuredClone(pagination);
  return infiniteScroll ? { mode: "scroll", maxScrolls: WEB_AUTOMATION_EXTRACT_MAX_PAGES } : undefined;
}
