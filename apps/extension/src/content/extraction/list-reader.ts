// Legacy logical rows, derived from the current loaded sources. Captured reads
// first retain every safe matched root, then apply visibility and the request's
// where/dedupe/order/answer limit. No infrastructure row limit applies.
// A source/policy/control watch remains open through the action's row capture.
// Captured reads never scroll, page or click to materialize more content.
// The direct non-command picker/legacy harness reader retains its own explicit
// materialization options; it cannot be an uncaptured Flow fallback.
import { type WebAutomationExtractionItemMark, type WebAutomationExtractionRejectionObservation, webAutomationExtractListSelectionIssue } from "@fluxiq-web-extension/domain/client";
import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import { listCapturePrivacyMasks, listCaptureSourceRoots, watchWebListCapture, type WebReadCapture } from "./read-capture";
import type { WebHierarchySourceWatch } from "./hierarchy";
import type { ExtractionCheckpoint } from "../../shared/extraction-continuation";
import type { WebAutomationExtractListPagination, WebAutomationExtractListRequest } from "../types";
import { filteredListAnswer, type ListExtractionConditionReport } from "./filtered-answer";
import { itemFilterFor } from "./item-filter";
import { assertDisclosed, contentKey, fieldReaders, rememberRejected, isRenderedItem, readRecord, recordGaps, wholeFields, type FieldReaders, type ItemRead } from "./item-record";
import { awaitListComplete, awaitPageComplete } from "./list-wait";
import { carriedConditionCounts, carriedCount, readCheckpoint } from "./continued-read";
import { listRowOrderFor, type ListExtractionOrderReport } from "./order-rows";
import { readPlace, type ExtractionPlace } from "./list-place";
import { listContinuesPast, type ListContinues } from "./read-coverage";
import { itemOfferMarks } from "./item-offer";
import { rejectedSamplesFor } from "./rejected-samples";
import { readDisclosing } from "./text-disclosure";
import { awaitListPresent, awaitPageRendered, type ListPresence, type ListWait } from "./page-render";
import {
  advancePage,
  BROWSER_PAGE_HOST,
  deadlineFor,
  pageRefusalOf,
  PaginationFault,
  paginationStopOf,
  RATE_LIMITED_STOP,
  refusedPageWaitMs,
  type PageRefusal,
  type PaginationProgress,
  type PaginationStop,
  type RefusedPageHost
} from "./pagination";

/** One record: each included field's value, or `null` for an optional field the page could not read. */
export type ExtractedListRecord = Record<string, string | null>;

export type ListExtractionOutcome = {
  records: ExtractedListRecord[];
  /** Every qualified logical source row before intentional read dedupe/order/limit. */
  sourceRecords?: ExtractedListRecord[] | undefined;
  compatibilityIssue?: string | undefined;
  /** Private source lifecycle; action adapters close it only after the derived row capture finishes. */
  sourceWatch?: WebHierarchySourceWatch | undefined;
  datasetCaptures?: AutomationStudioDatasetCaptureReceipt[] | undefined;
  captureFailed?: boolean | undefined;
  /** Pages actually read, the first included. */
  pagesRead: number;
  /**
   * Whether the read stopped before the list ended: `maxItems` or the
   * pagination's bound, or a page advance that lost the list -- a page the
   * server kept refusing, or one that showed none of the list and no way on.
   * Until 2026-09-30 the last answered `false`, so a read cut short by a rate
   * limit looked complete (`run-munnhi5q-4867dabe`).
   */
  truncated: boolean;
  /** Whether the command's `timeoutMs` ran out before the list ended. */
  timedOut: boolean;
  /**
   * Items the read could not read at all, because reading them threw.
   *
   * A virtualized list recycles its rows while it is being read, and a page that
   * re-renders under a paginated read detaches the elements a field reader is
   * holding. Until 2026-09-26 one such throw ended the whole read: the loop had
   * no catch, `actions/extract-list.ts` reported `deps.failure`, and **every row
   * already read was discarded** -- the total-instead-of-partial failure this
   * repository has paid for repeatedly. The item is skipped and counted instead,
   * and the count is what stops the skip being silent.
   *
   * Absent for a read that skipped nothing, so the two are different facts.
   */
  itemFaults?: number | undefined;
  /**
   * Whether moving to the next page threw, which ends the read with the pages it
   * already has rather than with nothing. Not `timedOut`; `truncated` (t903) when the
   * fault says the list goes on -- a check or pause (`rate_limited`), or a control the read
   * cannot press -- as professional-network's read, stopped at a check on page 2 with 10
   * of 23 people, did not say. A control the page ignored proves no more rows, so it is not.
   */
  pageFault?: boolean | undefined;
  /** What stopped the paging, in the move's own words, for a read a page fault ended; absent otherwise. Never on the wire as a word. */
  pagingFault?: string | undefined;
  /** Whether the page ever showed the list at all (C2): `"never_appeared"` for a read whose `item` selector named nothing, and absent for a continued read, which waits for its predecessor's page rather than for a list. */
  listPresence?: ListPresence | undefined;
  /** What the wait for the list did, for a read that has to say why it found none: what it waited for, how long, and what ended it. Absent wherever `listPresence` is. */
  listWait?: ListWait | undefined;
  /** Required fields that at least one record did not yield, which is what fails the verb's post-condition. */
  missingFields: string[];
  /**
   * Items the `item` selector named, across every page and every document read,
   * before any condition, any duplicate and the item bound -- the count that
   * separates a selector which matched nothing from a page the conditions
   * emptied.
   *
   * It is the whole read's count, never one document's, because `recordCount` and
   * `pagesRead` beside it are the whole read's and a reader comparing them against
   * the last document alone would conclude the selector matched fewer items than
   * it did. A continued read therefore adds its own document's items to the count
   * its predecessor checkpointed.
   *
   * Absent only where it is genuinely unknown: a continuation resumed from a
   * checkpoint written by a page build that did not count items has no beginning
   * to add to, and says nothing rather than reporting its own document's items as
   * the read's.
   */
  itemsSeen?: number | undefined;
  /**
   * Fields at least one returned record carries as `null`: a column the page had
   * nowhere to read for some of its rows.
   *
   * A fact, never a failure. An optional field the page could not read is `null`
   * in its record (D16) and fails nothing, which is what keeps three ratingless
   * cards from destroying forty good rows -- and which would otherwise leave the
   * gap unsaid. `missingFields` cannot carry it: that list is the *required*
   * fields, and it is the one that fails the read.
   */
  blankFields?: string[] | undefined;
  /** Returned records short of at least one declared field, whether `null` or absent. A stated gap, never a failure. */
  incompleteRecords?: number | undefined;
  /** Returned records that yielded no declared field at all: the read found rows and every field read off the wrong element. */
  emptyRecords?: number | undefined;
  /**
   * Items the read named that the browser does not render: inside a closed menu,
   * panel or tab (t903). Sent only when there were any, beside `emptyRecords`, so
   * an empty read of hidden items says so rather than blaming the fields.
   */
  notRenderedItems?: number | undefined;
  /** Items of the run that a `where` condition left out, so they are not records (C5). */
  filtered: number;
  /** What the request's conditions did, in counts alone, or absent for a request that named none. */
  conditions?: ListExtractionConditionReport | undefined;
  /** Every row each condition rejected, one list per condition, only for a read asked for them (`rejected-samples.ts`). */
  rejectedSamples?: ExtractedListRecord[][] | undefined;
  /** Per condition, how many leading rows of its `rejectedSamples` list it removed alone; beside `rejectedSamples` only. */
  rejectedSamplesAlone?: number[] | undefined;
  rejectedObservations?: Array<Array<WebAutomationExtractionRejectionObservation | null>> | undefined;
  /** The marks each rejected item carries, aligned with `rejectedSamples` (`item-offer/`, t810). */
  rejectedMarks?: Array<Array<WebAutomationExtractionItemMark[] | null>> | undefined;
  /**
   * Why a read that pages stopped paging, or absent for a read that did not page.
   *
   * `truncated`, `timedOut` and `pageFault` each say one way a read can stop,
   * and none of them says the ordinary ones: a `next` control that named
   * nothing, one that was disabled, a page that came back as the page before.
   * Live run `run-mulwm2dc-0bd95f22` stopped on page one of fifty with all three
   * false-or-absent and nothing else to go on. Every exit of a paginated read
   * sets exactly one word (`pagination.ts` for the moves, this file for
   * `item_limit`, `page_repeated` and `list_vanished`).
   */
  paginationStop?: PaginationStop | undefined;
  /** Reloads the read made of pages the server refused, across every document, or absent for none (`pagination.ts`). */
  pageRetries?: number | undefined;
  /** The HTTP status (429, 503) of the refused page the read stopped on, or absent for a read that did not stop on one. */
  refusedStatus?: number | undefined;
  /** What `dedupe` and `sort` did, in counts alone, or absent for a request that named neither. */
  order?: ListExtractionOrderReport | undefined;
  /** Kept rows a `next` or numbered read left out as repeats of an earlier page's (the domain's `earlierPageRepeats`), across every document, as `itemsSeen` is; absent from any other read, and from a continued one whose checkpoint did not carry a count. */
  earlierPageRepeats?: number | undefined;
  /** How the list a read of one page read goes on past it, from the reader's own detection (`read-coverage/`); absent for a read that paged or a list that ended. */
  listContinues?: ListContinues | undefined;
  /** Where the page's pager says the read was (`list-place/`). */
  place?: ExtractionPlace | undefined;
  /** Rows whose own text-disclosure control this document's read pressed, present only once one was (`text-disclosure/`). */
  disclosedRows?: number | undefined;
};

/**
 * What the command adds to the request: how long the whole read may take, and,
 * when the worker carries the read across documents, where it goes on from and
 * where it hands its progress.
 */
export type ListExtractionOptions = {
  readCapture?: WebReadCapture | undefined;
  timeoutMs?: number | undefined;
  /** The read another document began, which this one continues. */
  resume?: ExtractionCheckpoint | undefined;
  /** Takes the read so far before each control is followed; the control is followed once it resolves. */
  checkpoint?: ((progress: ExtractionCheckpoint) => Promise<void>) | undefined;
  /** How the document says how it was served, and is waited on and reloaded: the browser's own unless a test stands it in. */
  pageHost?: RefusedPageHost | undefined;
  /** Keep every row each condition rejected, for the exploring model's own node run only (`rejected-samples.ts`). */
  sampleRejected?: boolean | undefined;
};

export async function extractList(request: WebAutomationExtractListRequest, options: ListExtractionOptions = {}): Promise<ListExtractionOutcome> {
  const item = request.item.trim();
  if (!item) throw new Error("An extract_list request needs an item selector.");
  const fields = fieldReaders(request.fields);
  let sourceWatch: ListExtractionOutcome["sourceWatch"];
  // Before anything on the page is read, as every field is: a condition the
  // page cannot honour refuses the read rather than emptying a list midway.
  const rejects = itemFilterFor(request, () => sourceWatch);
  const paginate = request.paginate;
  const maxItems = requestedItemLimit(request.selection?.limit ?? request.maxItems);
  // `dedupe` and `sort`, over the columns the read reads. A sort is over every
  // row read, so `maxItems` bounds its answer, and the read itself is bounded
  // only by the domain's record bound.
  const order = listRowOrderFor(request, fields.map(([name]) => name));
  const contentAware = paginate?.mode === "scroll";
  const resume = options.resume;
  const disclose = request.discloseText !== false;
  // The fields held to full text: a column kept but never asked for is read as it shows (t1033).
  const whole = wholeFields(request);
  let disclosedRows = 0;
  const captures: AutomationStudioDatasetCaptureReceipt[] = [];
  let captureFailed = false;
  let compatibilityIssue: string | undefined;

  const records: ExtractedListRecord[] = resume ? resume.records.map((record) => ({ ...record })) : [];
  // Every dedupe identity a kept row already has, the carried rows' included,
  // and how many kept rows this document left out for repeating one, or for
  // repeating, field for field, a record an earlier page yielded -- the second
  // added to the count a continued read was handed (`repeatsSoFar`).
  let earlierPageRepeats = 0;
  const missing = new Set<string>(resume?.missingFields ?? []);
  // The rows the conditions rejected, kept only so a read the conditions emptied
  // has something to answer with. They are bounded and deduplicated exactly as
  // the records are, and a read that kept anything at all never looks at them.
  const rejectedRows = rejects === undefined ? undefined : { records: [] as ExtractedListRecord[], missing: new Set<string>(), seen: new Set<string>(), truncated: false };
  // Every item already read, kept across pages, with its content key when
  // content counts (scroll mode) and "" when only the element does.
  const read = new Map<Element, string>();
  // The content of every record that must not be read again: each record an
  // earlier page yielded, in the modes that move to another page, and in every
  // mode each record a continued read carried here from another document.
  const pageByPage = movesToAnotherPage(paginate);
  const repeatsBefore = carriedCount(resume, "earlierPageRepeats");
  const repeatsSoFar = (): number | undefined => (pageByPage && repeatsBefore !== undefined ? repeatsBefore + earlierPageRepeats : undefined);
  const earlierPages = pageByPage || resume ? new Set(records.map((record) => contentKey(record, fields))) : undefined;
  const keyOf = (itemRead: ItemRead): string => (contentAware ? contentKey(itemRead.record, fields) : "");
  // An item the page does not show has not arrived for a reader (`item-record/rendered-item.ts`, t903).
  const hasUnreadItem = (): boolean => Array.from(document.querySelectorAll(item)).some((element) => {
    if (!isRenderedItem(element)) return false;
    const seen = read.get(element);
    return seen === undefined || (contentAware && seen !== keyOf(readRecord(element, fields, "visible")));
  });
  const progress: PaginationProgress = {
    item,
    shown: [],
    pagesRead: resume?.pagesRead ?? 0,
    scrolls: resume?.scrolls ?? 0,
    deadline: deadlineFor(options.timeoutMs),
    hasUnreadItem,
    listRetries: { pressed: 0 }
  };
  const checkpoint = options.checkpoint;
  // What the read has spent on refused pages, carried across documents, and the
  // status of the one it stopped on, if it stopped on one.
  const host = options.pageHost ?? BROWSER_PAGE_HOST;
  const spent = { retries: resume?.refusals?.retries ?? 0, rateLimits: resume?.refusals?.rateLimits ?? 0 };
  let refusedStatus: number | undefined;
  // The whole read so far, so the document this control loads goes on adding to it rather than starting over.
  if (checkpoint) {
    progress.beforeFollow = () => checkpoint(readCheckpoint({
      records, pagesRead: progress.pagesRead, scrolls: progress.scrolls, missing, filtered, itemsSeen: itemsSeen(),
      conditions: rejects === undefined ? undefined : { applied, kept, rejected: rejectedEach, seen: seenEach, alone: aloneEach },
      samples, refusals: spent, earlierPageRepeats: repeatsSoFar()
    }));
  }
  let truncated = false;
  let timedOut = false;
  // Whether the deadline cut a reveal short, so the page read was not all of its page (`list-wait.ts`).
  let revealCutShort = false;
  let paginationStop: PaginationStop | undefined;
  let listContinues: ListContinues | undefined;
  let place: ExtractionPlace | undefined;
  let itemsAtStart: Element[] = []; // the list before the read revealed more of it, and the first item returned (`list-place/`)
  let firstReturned: number | undefined;
  let stillGrowing = false; // whether a read of one page ran out of reveals while its list still grew (`list-wait.ts`)
  // In the modes that move to another page: the content of every item any
  // earlier page showed, kept or not, so a page that shows nothing else is known
  // for the repeat it is. A continued read starts from the records it carried,
  // which is all its checkpoint holds.
  const shownOnEarlierPages = pageByPage ? new Set(records.map((record) => contentKey(record, fields))) : undefined;
  // Items reading threw on, and whether the move to the next page did. Both are
  // absorbed rather than raised: the rows already read are the answer, and an
  // answer that is too small is worth more than no answer at all.
  const faultedItems = new Set<Element>();
  let pageFault = false;
  let pagingFault: string | undefined;
  // "Your item selector names nothing" and "the page holds nothing" are
  // different repairs, and a read of zero records cannot tell them apart (C2).
  let listPresence: ListPresence | undefined;
  // And neither can it say, of the first, whether it waited for the list at all.
  let listWait: ListWait | undefined;
  let filtered = resume?.filtered ?? 0;
  // Items the conditions were asked about, and how many of them each condition
  // rejected, across the whole read: a continued read starts from the counts its
  // predecessor checkpointed (`continued-read/`), as it starts from its
  // `filtered` and `itemsSeen`. Its rejected rows still do not travel, which is
  // `filtered-answer.ts`'s concern, not the count's.
  const carried = carriedConditionCounts(resume, request.where?.length ?? 0);
  let applied = carried.applied;
  let kept = carried.kept;
  const rejectedEach = [...carried.rejected];
  const seenEach = [...carried.seen]; // what each condition's own read found (`item-filter.ts`), carried like the counts
  // Per condition, the items only it rejected, which say whether it is right (`rejected-samples.ts`); carried like the counts.
  const aloneEach = [...carried.alone];
  // Per condition, a few values it read on rows every condition kept (`item-filter.ts`); this document's own, never carried.
  const keptValuesEach: string[][] = carried.rejected.map(() => []);
  // Every row each condition rejected, its alone rows first, carried across documents like the counts.
  const samples = rejectedSamplesFor(options.sampleRejected === true, rejects === undefined ? 0 : rejectedEach.length, resume?.rejectedSamples, resume?.rejectedSamplesAlone, resume?.rejectedObservations, resume?.rejectedMarks);

  // Items the selector named, counted once each, whichever page or scroll named
  // them: a set rather than a running sum, because a `loadMore` or `scroll` read
  // re-queries the same document and would otherwise count its first items again
  // on every pass. Counted before the bound and before any condition, so the
  // number says what the page held rather than what the read kept.
  //
  // The set can only hold this document's elements, so a continued read adds
  // what its predecessor counted, or says nothing where that is unknown
  // (`continued-read/carried-count.ts`).
  const namedItems = new Set<Element>();
  const itemsSeenBefore = carriedCount(resume, "itemsSeen");
  const itemsSeen = (): number | undefined => (itemsSeenBefore === undefined ? undefined : itemsSeenBefore + namedItems.size);

  /** The read as it stands, with `filtered-answer.ts` deciding which rows it answers with. */
  const outcome = (ended: { timedOut: boolean }): ListExtractionOutcome => {
    const answer = filteredListAnswer({
      kept: records,
      keptMissing: missing,
      rejected: rejectedRows?.records ?? [],
      rejectedMissing: rejectedRows?.missing ?? new Set(),
      rejectedTruncated: rejectedRows?.truncated ?? false
    }, truncated, options.readCapture === undefined ? request.answer : "kept");
    // Then dedupe, sort and the bound, over whichever rows the answer is. For
    // kept rows the dedupe is already done and finds nothing more; for the rows
    // a read the conditions emptied falls back to, it is the whole of it.
    const ordered = order?.apply(answer.records, maxItems);
    const answered = ordered?.rows ?? (maxItems === undefined ? answer.records : answer.records.slice(0, maxItems));
    const seen = itemsSeen();
    const repeats = repeatsSoFar();
    const hidden = [...namedItems].filter((element) => element.isConnected && !isRenderedItem(element)).length;
    return {
      records: answered,
      sourceRecords: answer.records,
      ...(compatibilityIssue === undefined ? {} : { compatibilityIssue }),
      ...(options.readCapture === undefined ? {} : { datasetCaptures: [...captures], sourceWatch, captureFailed }),
      pagesRead: progress.pagesRead,
      truncated: answer.truncated || options.readCapture === undefined && ((ordered?.cut ?? false) || maxItems !== undefined && answer.records.length > maxItems),
      timedOut: ended.timedOut,
      missingFields: fields.filter(([name, reader]) => reader.required && answered.some((record) => record[name] === undefined || record[name] === null)).map(([name]) => name),
      filtered,
      ...recordGaps(answered, fields),
      ...(hidden === 0 ? {} : { notRenderedItems: hidden }),
      ...(seen === undefined ? {} : { itemsSeen: seen }),
      ...(faultedItems.size === 0 ? {} : { itemFaults: faultedItems.size }),
      ...(pageFault ? { pageFault: true } : {}),
      ...(pagingFault === undefined ? {} : { pagingFault }),
      ...(listPresence === undefined ? {} : { listPresence }),
      ...(listWait === undefined ? {} : { listWait }),
      ...(rejects === undefined ? {} : { conditions: { applied, kept, rejected: [...rejectedEach], unfiltered: answer.unfiltered, seen: [...seenEach], alone: [...aloneEach], keptValues: keptValuesEach.map((values) => [...values]) } }),
      ...(samples === undefined ? {} : { rejectedSamples: samples.rows(), rejectedSamplesAlone: samples.alone(), ...(samples.observations() === undefined ? {} : { rejectedObservations: samples.observations() }), ...(samples.marks() === undefined ? {} : { rejectedMarks: samples.marks() }) }),
      ...(paginate === undefined || paginationStop === undefined ? {} : { paginationStop }),
      ...(spent.retries === 0 ? {} : { pageRetries: spent.retries }),
      ...(refusedStatus === undefined ? {} : { refusedStatus }),
      ...(ordered === undefined ? {} : { order: { duplicates: ordered.duplicates, unsortable: ordered.unsortable } }),
      ...(repeats === undefined ? {} : { earlierPageRepeats: repeats }),
      ...(listContinues === undefined ? {} : { listContinues }),
      ...(place === undefined ? {} : { place }),
      ...(disclosedRows > 0 ? { disclosedRows } : {})
    };
  };

  // A document a page advance loaded that the server refused, or that lost the
  // list with no status to say why, is waited out and reloaded while the read
  // can afford it (`pagination.ts`). Nothing was read here, so the checkpoint
  // the reload goes on from is the one this document was handed, plus what the
  // refusal spent. The reload takes this script with it; this returns only
  // when the read stops on the refused page instead, which is then truncation.
  const refusedDocument = async (refusal: PageRefusal, status: number | undefined): Promise<void> => {
    const remaining = progress.deadline === undefined ? undefined : progress.deadline - Date.now();
    const waitMs = refusedPageWaitMs(refusal, spent, remaining, checkpoint !== undefined && resume !== undefined);
    if (waitMs !== undefined && checkpoint && resume) {
      await host.pause(waitMs);
      spent.retries += 1;
      if (refusal !== "unavailable") spent.rateLimits += 1;
      await checkpoint({ ...resume, refusals: { ...spent } });
      await host.reload();
    }
    truncated = true;
    refusedStatus = refusal === "unexplained" ? undefined : status;
    paginationStop = refusal === "rate_limited" ? RATE_LIMITED_STOP : "list_vanished";
  };

  // A document continuing a read was reached by the control the last one
  // followed, so it is waited on as that control's page would have been --
  // unless the server refused it, which no wait for a list can change.
  if (options.readCapture !== undefined && (resume !== undefined || paginate !== undefined)) throw new Error("source.explicit_paging_required: rebuild this read with separate paging Flow actions");
  try {
  if (resume && paginate) {
    const status = host.status();
    const refusal = status === undefined ? undefined : pageRefusalOf(status);
    if (refusal !== undefined) {
      await refusedDocument(refusal, status);
      return outcome({ timedOut: false });
    }
    if (await awaitPageRendered(paginate, progress) === "timed_out") {
      paginationStop = "deadline";
      return outcome({ timedOut: true });
    }
  }
  // The page this read starts on gets the same wait as every page it moves to
  // (`page-render.ts`): a read dispatched at a page still rendering its list
  // used to read the empty one and report it as a clean read of nothing. It is
  // a ceiling, not a sleep -- a page that already holds its items is read at
  // once -- and what it waits for is what the request said the page must hold.
  if (!resume) {
    // Three waits, in this order, and the order is the point. First the list is
    // there and has stopped arriving on its own -- a paginated read waits only
    // for its first item, since the rest may legitimately be on a later page
    // and `pagination.ts` waits for each of those. Then the end of the list is
    // revealed until nothing more comes (`list-wait.ts`) -- here for a read of
    // one page, and at the top of the loop for each page a `next` or numbered
    // read reads: the results a page loads only once its bottom is scrolled
    // to are the rest of this page, not another one, and no live Flow has ever
    // carried a scroll node before its extraction. Only then is the request's
    // own minimum waited for, because before the reveal a page one scroll from
    // holding sixteen items holds twelve, and waiting there spends the whole
    // command on a sixteenth that was never going to come.
    const required = requiredItems(request.minItems);
    listWait = await awaitListPresent(item, 1, paginate === undefined && options.readCapture === undefined, progress);
    listPresence = listWait.presence;
    if (paginate === undefined && options.readCapture === undefined) {
      // `maxItems` bounds records rather than items, so only a read with no
      // condition can tell from the page that it has already seen every item it
      // could keep -- which is how the picker's five-row preview is read
      // without scrolling the page a person is looking at.
      // Nor can a read that dedupes or sorts: a duplicate takes no place under
      // the bound, and a sort has to see every row.
      itemsAtStart = Array.from(document.querySelectorAll(item));
      const completion = await awaitListComplete(item, maxItems, progress.deadline, progress.listRetries);
      revealCutShort = completion === "timed_out";
      stillGrowing = completion === "growing";
      if (required > 1) {
        // Two waits on one page, reported as one: the second's answer, and both
        // their time, so the account's `waitedMs` is what the read actually
        // spent looking for this list rather than the last leg of it.
        const again = await awaitListPresent(item, required, false, progress);
        listWait = { ...again, waitedMs: listWait.waitedMs + again.waitedMs };
        listPresence = again.presence;
      }
    }
  }

  for (;;) {
    // Each page of a `next` or numbered read, reached however it was, is the
    // whole of its page before it is read, bounded as the read of one page is.
    if (pageByPage) {
      const want = { everything: maxItems === undefined || rejects !== undefined || order !== undefined, records: maxItems === undefined ? 0 : maxItems - records.length, taken: (element: Element) => read.has(element) };
      revealCutShort = await awaitPageComplete(item, want, progress.deadline, progress.listRetries) === "timed_out";
    }
    const shown = Array.from(document.querySelectorAll(item));
    if (options.readCapture !== undefined) {
      const roots = listCaptureSourceRoots(shown, request);
      const masks = listCapturePrivacyMasks(shown, request);
      const watched = options.readCapture.watch(roots, masks);
      sourceWatch = watchWebListCapture(shown, roots, request, watched);
      sourceWatch.check("phase");
      const receipt = await options.readCapture.hierarchy(roots, masks);
      captures.push(receipt);
      sourceWatch.check("phase");
      if (receipt.state !== "complete") { captureFailed = true;
          return outcome({ timedOut: false }); }
      compatibilityIssue = webAutomationExtractListSelectionIssue(request);
      if (compatibilityIssue !== undefined) return outcome({ timedOut: false });
    }
    // A list no wait saw but the read does -- a later page's, or one drawn between the two -- still appeared.
    if (listPresence === "never_appeared" && shown.length > 0) {
      listPresence = "appeared";
      // The account has to agree with the field taken from it, and what ended
      // the wait is unchanged by the list turning up after it.
      if (listWait !== undefined) listWait = { ...listWait, presence: "appeared" };
    }
    progress.shown = shown;
    progress.pagesRead += 1;
    for (const element of shown) namedItems.add(element);
    const thisPage: string[] = [];
    // Every item this page showed that was read, by content, for the repeat check below.
    const shownThisPage: string[] = [];
    for (const [itemOrdinal, element] of shown.entries()) {
      sourceWatch?.check();
      // Reading one item is where the page can fail under the read: a
      // virtualized list recycles the row a field reader is holding, and a
      // re-render detaches it. The item is skipped and counted; the rows already
      // read are still the answer. A row that faulted is remembered so a
      // re-queried document does not fault on it again and again.
      if (faultedItems.has(element)) continue;
      // An item the page does not show is not read, nor marked read: a person opens what holds it first, and
      // once it shows, this same read takes it. One still hidden at the end is counted, never answered empty (t903).
      if (!isRenderedItem(element)) continue;
      try {
        const seen = read.get(element);
        if (seen !== undefined && !contentAware) continue;
        // The row read and judged; unless `discloseText: false`, again after each press
        // of a control the disclosure check refused it over (see the header).
        const judge = () => {
          const itemRead = readRecord(element, fields, rejects ? "visible" : "complete", whole, sourceWatch);
          const key = keyOf(itemRead);
          if (seen === key) return undefined;
          const observations: WebAutomationExtractionRejectionObservation[] = [];
          const rejectedBy = rejects?.(element, itemRead.record, seenEach, samples ? { observations, page: progress.pagesRead, item: itemOrdinal + 1 } : undefined, keptValuesEach) ?? [];
          if (rejects) assertDisclosed(element, fields, rejectedBy.length > 0 ? rejectedBy.map((index) => request.where?.[index]?.field) : undefined, whole, sourceWatch);
          return { itemRead, key, observations, rejectedBy };
        };
        // Captured reads never change the source. Existing explicit/default true
        // remains compatible when judge succeeds without opening anything.
        const judged = disclose && options.readCapture === undefined ? await readDisclosing(element, judge, progress.deadline, conditionNotes(seenEach, keptValuesEach)) : { value: judge(), pressed: 0 };
        if (judged.value === undefined) continue;
        const { itemRead, key, observations, rejectedBy } = judged.value;
        if (judged.pressed > 0 && seen === undefined) disclosedRows += 1;
        if (shownOnEarlierPages) shownThisPage.push(contentKey(itemRead.record, fields));
        // An item a condition rejects is not a record: it is remembered as read
        // so a growing list still knows it has been looked at. It is kept aside
        // only so a read the conditions emptied has something to answer with,
        // and a read that kept anything never returns it.
        if (rejects) {
          if (seen === undefined) applied += 1;
          if (rejectedBy.length > 0) {
            if (seen === undefined) {
              filtered += 1;
              // Each index is a position in `where`, which is what `rejectedEach`
              // was sized from, so the fallback is for the compiler rather than
              // for a case that happens.
              for (const index of rejectedBy) rejectedEach[index] = (rejectedEach[index] ?? 0) + 1;
              const only = rejectedBy.length === 1 ? rejectedBy[0] : undefined;
              if (only !== undefined) aloneEach[only] = (aloneEach[only] ?? 0) + 1;
              samples?.note(rejectedBy, itemRead.record, observations, itemOfferMarks(element));
              rememberRejected(rejectedRows, itemRead, fields, earlierPages !== undefined);
            }
            read.set(element, key);
            continue;
          }
          if (seen === undefined) kept += 1;
        }
        const content = earlierPages ? contentKey(itemRead.record, fields) : "";
        if (earlierPages?.has(content)) {
          if (pageByPage) earlierPageRepeats += 1;
          read.set(element, key);
          continue;
        }
        read.set(element, key);
        records.push(itemRead.record);
        firstReturned ??= itemOrdinal;
        thisPage.push(content);
        for (const name of itemRead.missing) missing.add(name);
      } catch (error) {
        // A refusal is not a fault the page caused: a field that resolved to a
        // sensitive control refuses the whole read (decision D2), and an
        // `encrypt` field refuses it until the column is built. Both carry a
        // failure record, and absorbing them as a skipped item would return the
        // rows around a secret as a successful read.
        if (isRefusal(error)) throw error;
        faultedItems.add(element);
      }
    }
    if (pageByPage) for (const content of thisPage) earlierPages?.add(content);
    // A page the deadline stopped revealing was read in part, so the read ends
    // there as out of time rather than calling that part the page.
    if (revealCutShort && !truncated) {
      timedOut = true;
      if (paginate) paginationStop = "deadline";
      break;
    }
    // The non-command picker/harness may deliberately stop its explicit
    // materialization at a requested limit. Captured Flow reads retain all rows.
    if (options.readCapture === undefined && maxItems !== undefined && order?.sorts !== true && (order?.apply(records, maxItems).rows.length ?? records.length) >= maxItems) truncated = true;
    if (truncated || !paginate) {
      if (truncated && paginate) paginationStop = "item_limit";
      break;
    }
    // A page a control reached that shows only what earlier pages showed is the
    // same page again, as a Next leading back to its own page loads: the read
    // ends here, cut short where the pager showed a later one (`pagination.ts`).
    if (shownOnEarlierPages) {
      const repeated = progress.pagesRead > 1 && shownThisPage.length > 0 && shownThisPage.every((content) => shownOnEarlierPages.has(content));
      for (const content of shownThisPage) shownOnEarlierPages.add(content);
      if (repeated) {
        paginationStop = "page_repeated";
        truncated = progress.laterPageShown === true;
        break;
      }
    }

    // Moving to the next page can throw for the same reasons: the control was
    // detached, or the document was replaced while it was being pressed. The read
    // ends here with the pages it has rather than discarding them, and says so.
    let advance: Awaited<ReturnType<typeof advancePage>>;
    try {
      advance = await advancePage(paginate, progress);
    } catch (error) {
      pageFault = true;
      paginationStop = paginationStopOf(error);
      // A fault that says the list goes on makes an incomplete read, which says so (see `pageFault`).
      truncated = paginationStop === RATE_LIMITED_STOP || paginationStop === "control_not_clickable";
      if (error instanceof PaginationFault) pagingFault = error.message;
      break;
    }
    if (advance.outcome === "advanced") continue;
    truncated = advance.outcome === "truncated";
    timedOut = advance.outcome === "timed_out";
    // A page a control led to that showed no item of the list at all, and
    // nothing to go on with, did not end the list: it lost it -- a rate limit,
    // a check page, an error. The word says so rather than calling it the end,
    // the read is truncated, and the page is not counted as one read. Where it
    // is the first page of a document an advance loaded and the browser gave no
    // status, it is most likely a refusal, and is retried as one.
    const lostTheList = progress.pagesRead > 1 && shown.length === 0 && (advance.stop === "control_absent" || advance.stop === "no_following_page");
    if (!lostTheList) {
      paginationStop = advance.stop;
      break;
    }
    progress.pagesRead -= 1;
    const status = host.status();
    const refusal = resume !== undefined && progress.pagesRead === resume.pagesRead ? pageRefusalOf(status) : undefined;
    if (refusal !== undefined) await refusedDocument(refusal, status);
    truncated = true;
    paginationStop ??= "list_vanished";
    break;
  }

  // A read of one page says whether its list visibly goes on past what it read (`read-coverage/`).
  if (paginate === undefined) {
    const run = Array.from(document.querySelectorAll(item));
    listContinues = listContinuesPast(run, stillGrowing);
    place = readPlace({ item, run, listContinues: listContinues?.kind, itemsAtStart, firstReturned, whole: !resume && order?.sorts !== true });
  }
  sourceWatch?.check("phase");
  return outcome({ timedOut });
  } catch (error) { sourceWatch?.close();
    throw error; }
}

/** What a judged row writes into the conditions' `seen` and kept values, and how to put it back before the row is judged again. */
function conditionNotes(seen: (string | null)[], kept: string[][]): () => void {
  const seenBefore = [...seen];
  const keptBefore = kept.map((values) => [...values]);
  return () => {
    seen.splice(0, seen.length, ...seenBefore);
    for (const [index, values] of keptBefore.entries()) kept[index] = [...values];
  };
}

/** Whether a throw is a refusal of the whole read, which carries its own failure record, rather than a page fault. */
function isRefusal(error: unknown): boolean {
  return error instanceof Error && (/^source\./u.test(error.message) || typeof (error as { failure?: unknown }).failure === "object" && (error as { failure?: unknown }).failure !== null);
}

/** Whether the read moves from page to page -- replaced in place or loaded anew -- rather than growing one list. */
function movesToAnotherPage(paginate: WebAutomationExtractListPagination | undefined): boolean {
  return paginate !== undefined && (paginate.mode === undefined || paginate.mode === "next" || paginate.mode === "numbered");
}

/**
 * How many items the request says the page must hold, which is what the first
 * read waits for. It is `extract-list.ts`'s own `minItems` rule -- 1 when the
 * request names none, so a list that matched nothing is not a success -- read
 * here so the wait and the post-condition cannot disagree.
 */
function requiredItems(requested: number | undefined): number {
  return typeof requested === "number" && Number.isFinite(requested) ? Math.max(0, Math.trunc(requested)) : 1;
}

/** The request's `maxItems` held to the domain's record bound, which is also the bound when it names none. */
function requestedItemLimit(requested: number | undefined): number | undefined {
  return typeof requested === "number" && Number.isSafeInteger(requested) && requested >= 0 ? requested : undefined;
}
