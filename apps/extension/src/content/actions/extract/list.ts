// Command-bound list read: immutable safe loaded originals, then a complete
// private logical-row stream. Only neutral receipts/references, read counts
// and a metadata-only labelled preview leave this adapter. Full values never
// become an inline gateway array or model evidence. Explicit requested answer
// semantics remain derived; unfinished source/row capture fails the read.
import type {
  EnvironmentDataColumn,
  EnvironmentDataCondition,
  EnvironmentDataCoverage,
  EnvironmentDataList,
  EnvironmentDataResult
} from "@fluxiq/contracts/environment-nodes";
import type {
  BrowserActionCommand,
  BrowserActionResult,
  BrowserActionValidation,
  JsonValue,
  WebAutomationExtractListRequest
} from "../../types";
import {
  WEB_AUTOMATION_EXTRACT_MAX_PAGES,
  WEB_AUTOMATION_FAILURE_CODES,
  webAutomationFailureRecord,
  webAutomationReadSample,
  type WebAutomationExtractFieldSpec,
  type WebAutomationFailureCarrier,
  type WebAutomationFailureRecord
} from "@fluxiq-web-extension/domain/client";
import type { ContentActionDependencies } from "../types";
import type { AutomationStudioDatasetCaptureReceipt } from "fluxiq/automation";
import { activeFilterPlaceValue, enrichRecordWithSideChannel, paginationBound } from "../../extraction";
import { extractVerifiedSideChannel } from "../../environment-view";
import { parameterRef, resolveActionRef } from "../action-parameters";
import { environmentAttributeForRead, inferredListPlan, scopedListKey, type InferredListColumn } from "./inferred-list";

type Outcome = Awaited<ReturnType<ContentActionDependencies["extractList"]>>;
type ExtractionSummary = NonNullable<BrowserActionResult["extraction"]>;

const COVERAGE_REASON_RE = /^[a-z][a-z0-9_.-]{0,99}$/u;
const LIST_PLACE_RE = /^[a-z][a-z0-9_-]{0,31}=[A-Za-z0-9_.~-]{1,128}(?:&[a-z][a-z0-9_-]{0,31}=[A-Za-z0-9_.~-]{1,128}){0,3}$/u;

class ReadListRefusal extends Error implements WebAutomationFailureCarrier {
  readonly failure: WebAutomationFailureRecord;

  constructor(reason: string) {
    super(reason);
    this.name = "ReadListRefusal";
    this.failure = {
      ...webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.INVALID_PARAMETER, {
        expected: "a list ref or extractList request",
        actual: `${reason}; nothing was read`
      }),
      effect: "unacted"
    };
  }
}

export async function extractListAction(action: BrowserActionCommand, deps: ContentActionDependencies, startedAt: number): Promise<BrowserActionResult> {
  const isEnvironmentReadList = action.actionType === "web-automation.read_list";
  const resolvedPlan = resolveListRequest(action, deps, isEnvironmentReadList);
  if (!resolvedPlan.ok) return deps.failure(action, resolvedPlan.error, startedAt);
  const { request, listKey, inferredColumns } = resolvedPlan;
  const capture = deps.readCapture;
  if (!capture && !isEnvironmentReadList) return deps.failure(action, new Error("source.capture_required"), startedAt);
  let source: Outcome["sourceWatch"];
  let datasetCaptures: AutomationStudioDatasetCaptureReceipt[] = [];
  try {
    const outcome = await deps.extractList(request, {
      timeoutMs: action.timeoutMs,
      ...(capture ? { readCapture: capture } : {})
    });
    source = outcome.sourceWatch;
    datasetCaptures = [...(outcome.datasetCaptures ?? [])];
    if (capture && !source) throw new Error("source.guard_missing");
    source?.check("phase");
    const minItems = minimumItems(request.minItems);
    const fieldNames = includedFieldNames(request);
    const columns = buildDeclaredColumns(request, inferredColumns);
    const onPage = countsItemsSeen(request);
    const expected = onPage
      ? `at least ${count(minItems, "item")} on the page, each kept record carrying ${fieldNames.join(", ")}`
      : `at least ${count(minItems, "record")}, each carrying ${fieldNames.join(", ")}`;
    if (outcome.sourceRecords === undefined) throw new Error("source.complete_rows_missing");
    const preview = { ...webAutomationReadSample(outcome.sourceRecords, "logical_rows"), selectedCount: outcome.records.length };
    const evidence = {
      ...(capture ? { datasetCaptures } : {}),
      extraction: summaryOf(outcome, fieldNames),
      ...(isEnvironmentReadList ? {} : { snapshot: deps.captureSnapshot() }),
      readPreview: preview
    };
    if (outcome.compatibilityIssue !== undefined) return deps.success(action, startedAt, "This saved read needs an explicit selection declaration.", { status: "failed", expected: "an unambiguous authored read selection", actual: outcome.compatibilityIssue }, evidence);
    if (capture && (outcome.captureFailed || datasetCaptures.length === 0 || datasetCaptures.some((receipt) => receipt.state !== "complete" && receipt.state !== "incomplete"))) {
      return deps.success(action, startedAt, "Original capture is incomplete.", { status: "failed", expected: "complete durable original capture", actual: "source capture did not complete" }, evidence);
    }

    const baseDataFields = {
      columns,
      coverage: buildCoverage(outcome),
      ...(listKey !== undefined ? { list: buildListDescriptor(listKey, outcome) } : {}),
      ...buildConditions(request, outcome, columns)
    };

    if (!capture) {
      const projectedRows = projectDeclaredRows(outcome.records, columns);
      const { rows: enrichedRows, columns: finalColumns } =
        isEnvironmentReadList && typeof document !== "undefined"
          ? enrichSymbolicReadRows(projectedRows, columns, document)
          : { rows: projectedRows, columns };
      const data: EnvironmentDataResult = {
        ...baseDataFields,
        columns: finalColumns,
        rows: enrichedRows
      };
      if (outcome.timedOut) {
        return deps.timedOut(action, startedAt, `Timed out extracting the list after ${count(outcome.pagesRead, "page")}.`, {
          status: "failed",
          expected,
          actual: `${readSummary(outcome, request.paginate)}; the time ran out before the list ended`
        }, { ...evidence, data: data as unknown as JsonValue });
      }
      const validation = validationFor(outcome, { minItems, onPage }, expected, request.paginate);
      return deps.success(
        action,
        startedAt,
        extractionMessageFor(validation),
        validation,
        { ...evidence, data: data as unknown as JsonValue }
      );
    }

    const gaps = outcome.timedOut || (outcome.itemFaults ?? 0) > 0 || outcome.pageFault ? ["source.derived_incomplete"] : [];
    const rows = await capture.records(outcome.sourceRecords, source!.check, gaps);
    datasetCaptures.push(rows);
    source!.check("phase");
    const recordsCapture = { version: 1 as const, captureId: rows.captureId, datasetId: rows.datasetId };
    const data: EnvironmentDataResult = {
      ...baseDataFields,
      recordsCapture
    };
    if (outcome.timedOut) {
      return deps.timedOut(action, startedAt, `Timed out extracting the list after ${count(outcome.pagesRead, "page")}.`, {
        status: "failed",
        expected,
        actual: `${readSummary(outcome, request.paginate)}; the time ran out before the list ended`
      }, { ...evidence, recordsCapture, data: data as unknown as JsonValue });
    }
    if (rows.state !== "complete" && rows.state !== "incomplete") return deps.success(action, startedAt, "Logical row capture is incomplete.", { status: "failed", expected: "complete durable logical rows", actual: rows.state }, evidence);
    const validation = validationFor(outcome, { minItems, onPage }, expected, request.paginate);
    return deps.success(
      action,
      startedAt,
      extractionMessageFor(validation),
      validation,
      { ...evidence, recordsCapture, data: data as unknown as JsonValue }
    );
  } catch (error) {
    return deps.failure(action, error, startedAt, datasetCaptures.length ? { datasetCaptures } : undefined);
  } finally { source?.close(); }
}

/** User-facing summary aligned with validation status so failed 0-item extractions never report "List extracted.". */
function extractionMessageFor(validation: ReturnType<typeof validationFor>): string {
  if (validation.status !== "failed") return "List extracted.";
  return validation.actual ? `List extraction did not satisfy expectation: ${validation.actual}.` : "No matching list items were extracted.";
}

/** The request's minimum, or 1 when it names none: a list that matched nothing is not a success unless the author said so. */
function minimumItems(requested: number | undefined): number {
  return typeof requested === "number" && Number.isFinite(requested) ? Math.max(0, Math.trunc(requested)) : 1;
}

/** Whether `minItems` counts the items the page showed rather than the rows kept: a read that answers only what it kept (see the header). */
function countsItemsSeen(request: WebAutomationExtractListRequest): boolean {
  return request.answer === "kept";
}

/**
 * What the minimum is measured against. For a read that answers what it kept,
 * the items the page showed; a continued read that carried no item count falls
 * back to its rows, which never overstates the list.
 */
function measured(outcome: Outcome, onPage: boolean): number {
  return onPage ? Math.max(outcome.itemsSeen ?? 0, outcome.records.length) : outcome.records.length;
}

/** The declared field keys, in declaration order, with every `handling: "exclude"` field left out (D12). */
function includedFieldNames(request: WebAutomationExtractListRequest): string[] {
  return Object.entries(request.fields)
    .filter(([, field]) => typeof field === "string" || field?.handling !== "exclude")
    .map(([name]) => name);
}

/**
 * The read's account of itself: counts, a flag and declared field keys, and
 * no page values. Full rows remain in the verified private capture.
 *
 * `itemsSeen` and `emptyRecords` are the two counts a zero read is diagnosed by,
 * and they are sent only when the page counted them, because the domain's copy
 * treats them as optional precisely so an older extension build still sends a
 * summary that arrives whole (`domain/src/actions/extraction/summary.ts`).
 *
 * **`listWait` is the third, and it is a field rather than a phrase because a
 * phrase cannot be counted.** The wait's account has been in the comparison text
 * since the wait was fixed, and that reads well and tallies to nothing: the
 * regression it describes was found by arithmetic on `durationMs` across ten
 * bundles, and a scan looking for `stoppedOn: "page_settled"` beside
 * `recordCount: 0` has to group by a field. The presence is not repeated inside
 * it -- `listPresence` is that fact, and two copies of one fact can disagree.
 */
function summaryOf(outcome: Outcome, fieldNames: readonly string[]): ExtractionSummary {
  return {
    recordCount: outcome.records.length,
    pagesRead: outcome.pagesRead,
    truncated: outcome.truncated,
    missingFields: [...outcome.missingFields],
    fieldNames: [...fieldNames],
    ...(outcome.itemsSeen === undefined ? {} : { itemsSeen: outcome.itemsSeen }),
    ...(outcome.emptyRecords === undefined ? {} : { emptyRecords: outcome.emptyRecords }),
    ...(outcome.notRenderedItems === undefined ? {} : { notRenderedItems: outcome.notRenderedItems }),
    ...(outcome.listPresence ? { listPresence: outcome.listPresence } : {}),
    ...(outcome.listWait ? { listWait: { stoppedOn: outcome.listWait.stoppedOn, waitedMs: outcome.listWait.waitedMs, waitedFor: outcome.listWait.waitedFor } } : {}),
    // `alone` is each condition's rejections that every other condition held of: counts, sent on every read, a playback's included.
    ...(outcome.conditions ? { conditions: conditionsOf(outcome.conditions) } : {}),
    ...(outcome.paginationStop ? { paginationStop: outcome.paginationStop } : {}),
    // What dedupe and sort took -- the repeats left out and the rows a sort key
    // could not read -- so a sort over a column the page states as prose is
    // visible to the verifier rather than looking like page order.
    ...(outcome.order ? { order: { duplicates: outcome.order.duplicates, unsortable: outcome.order.unsortable } } : {}),
    // The kept rows a page-by-page read left out as repeats of an earlier page's,
    // so kept rows above stored ones say why (`extraction/list-reader.ts`).
    ...(outcome.earlierPageRepeats === undefined ? {} : { earlierPageRepeats: outcome.earlierPageRepeats }),
    // Whether a read of one page saw its list go on past it: two closed words (`extraction/read-coverage/`).
    ...(outcome.listContinues ? { listContinues: { kind: outcome.listContinues.kind, evidence: outcome.listContinues.evidence } } : {}),
    // Where the pager says the read was in its list: a page, offset or cursor, never counted from rows (`extraction/list-place/`).
    ...(outcome.place ? { place: { kind: outcome.place.kind, value: outcome.place.value } } : {}),
    // The kept rows whose own collapsed text the read opened itself (`discloseText`, t752).
    ...(outcome.disclosedRows === undefined ? {} : { disclosedRows: outcome.disclosedRows })
  };
}

/** The condition report copied, each list its own array. */
function conditionsOf(report: NonNullable<Outcome["conditions"]>): NonNullable<ExtractionSummary["conditions"]> {
  return {
    applied: report.applied,
    kept: report.kept,
    rejected: [...report.rejected],
    unfiltered: report.unfiltered,
    ...(report.alone ? { alone: [...report.alone] } : {})
  };
}

/**
 * Whether the post-condition held, and the phrase that says why.
 *
 * **A column some rows had nothing in is not a shortfall.** Only a field the
 * author wrote `required: true` on is, and `outcome.missingFields` is that list
 * (`extraction/field-spec.ts`). Until 2026-09-26 the string grammar asserted
 * `required` for every field, so a page where three cards of forty-three carried
 * no rating failed here -- `output_not_observed`, a failed node, nothing stored
 * where forty good rows existed. A default that turns a wide answer into an empty
 * one is the shape this product does not take.
 *
 * **What replaces the failure is a stated gap**, and it is stated whether the
 * read passed or failed, because a read that answers with forty rows and says
 * nothing about the three that are short reads as complete. `blankFields` names
 * the columns and `incompleteRecords` counts the rows, so the answer is wide,
 * visibly imperfect, and repairable -- which is what the loop converges on.
 */
function validationFor(outcome: Outcome, minimum: { minItems: number; onPage: boolean }, expected: string, paginate: WebAutomationExtractListRequest["paginate"]): BrowserActionValidation {
  const gap = recordGap(outcome);
  const { minItems, onPage } = minimum;
  const short = measured(outcome, onPage) < minItems;
  if (!short && outcome.missingFields.length === 0 && !everyRecordEmpty(outcome)) {
    return { status: "passed", expected, actual: `${readSummary(outcome, paginate)}; ${gap ?? "every declared field present"}` };
  }
  const hidden = outcome.notRenderedItems ?? 0;
  const shortfalls = [
    ...(short ? [onPage ? `fewer than the ${count(minItems, "item")} required on the page` : `fewer than the ${minItems} required`] : []),
    // Items the list holds that the page does not show are not read (t903), and are said, never answered empty.
    ...(short && hidden > 0 ? [`${count(hidden, "item")} of the list ${hidden === 1 ? "is" : "are"} not shown on the page: inside something closed, which a hover or a click on what opens it may show`] : []),
    ...(outcome.missingFields.length > 0 ? [`required fields missing from some records: ${outcome.missingFields.join(", ")}`] : []),
    ...(gap ? [gap] : [])
  ];
  return { status: "failed", expected, actual: `${readSummary(outcome, paginate)}; ${shortfalls.join("; ")}` };
}

/** Whether rows came back and not one declared field of any of them read anything (see the header). */
function everyRecordEmpty(outcome: Outcome): boolean {
  return outcome.records.length > 0 && (outcome.emptyRecords ?? 0) === outcome.records.length;
}

/**
 * The columns some returned rows had nothing in, and how many rows those were,
 * or nothing at all for a read whose every row is whole. Field keys and counts
 * only: no page text.
 */
function recordGap(outcome: Outcome): string | undefined {
  const blank = outcome.blankFields ?? [];
  const incomplete = outcome.incompleteRecords ?? 0;
  if (blank.length === 0 && incomplete === 0) return undefined;
  const rows = `${count(incomplete, "record")} short of a declared field`;
  const empty = outcome.emptyRecords ?? 0;
  const whole = empty > 0 && everyRecordEmpty(outcome)
    ? ", and every returned record is empty, so the fields were read off the wrong element"
    : "";
  return blank.length === 0 ? `${rows}${whole}` : `${rows}, blank in ${blank.join(", ")}${whole}`;
}

/**
 * What the read did, in one phrase. The items a `where` condition left out are
 * said as well as the records kept: a read that answered with sixteen rows
 * because four of the twenty items on the page were advertisements has done
 * something different from one that found sixteen items, and the number of rows
 * alone cannot tell the two apart.
 *
 * **A read whose `item` selector named nothing says so first**, because a read
 * of zero records reads exactly like a page that held nothing, and the two want
 * different repairs: one changes the selector, the other the instruction.
 * Nothing else in the phrase can say which happened, and the wait that would
 * have found the list has already given up by the time this is written
 * (`extraction/page-render.ts`). It is said and the read still succeeds: an
 * empty page is a legitimate answer, so this adds a fact rather than a verdict.
 *
 * **And it says what the wait for the list did**, because "no records" with no
 * account of the waiting is a duration to be interpreted rather than a fact to
 * be read. On 2026-09-25 a wait that ended on two seconds of page stillness
 * turned four live reads into zero-record answers on pages whose lists were
 * four to eight seconds away, and establishing that from the bundles took a day
 * of matching durations against constants, because the only thing published
 * about the wait was that it had happened. So the phrase names how many items
 * were waited for, how long it took, and which of four things ended it
 * (`ListWait`). The same three facts are declared on the wire summary as
 * `listWait` (`domain/src/actions/extraction/summary.ts`) and the two are not
 * redundant: the field is what a scan over a run's bundles can group by, and the
 * phrase is what a model reading one failure's evidence actually reads, since
 * `client/gateway-mapping.ts` carries the comparison text as "the only place the
 * evidence for a failure lives". `summaryOf` sends the field; this says it in
 * words, and both are built from the same `ListWait`, so they cannot disagree.
 *
 * **A read whose conditions kept nothing says so next**, because that is the
 * one thing about such a read worth reading. It answers with the rows they rejected
 * rather than with none (`extraction/list-reader.ts`), so without the phrase the
 * result would look like a plain unfiltered read that happened to match
 * everything -- and on 2026-09-24 the empty version of the same mistake cost a
 * whole run before anyone could see which of two things had gone wrong
 * (`run-mug3tnti-9ab80b85`).
 */
function readSummary(outcome: Outcome, paginate: WebAutomationExtractListRequest["paginate"]): string {
  const read = `${count(outcome.records.length, "record")} from ${count(outcome.pagesRead, "page")}${outcome.truncated ? ", truncated" : ""}${faultAccount(outcome)}${pagingAccount(outcome, paginate)}`;
  if (outcome.listPresence === "never_appeared") {
    return `${read}; the item selector named nothing on the page, so the list never appeared${waitAccount(outcome.listWait)} -- change the selector rather than the fields or the conditions`;
  }
  const report = outcome.conditions;
  if (report?.unfiltered) {
    return `${read}, but where kept none of the ${count(report.applied, "item")} it was applied to, so the rows it rejected were returned unfiltered${culprits(report)} -- narrow the conditions rather than trusting these rows`;
  }
  return `${read}${outcome.filtered > 0 ? `, ${count(outcome.filtered, "item")} left out by where` : ""}`;
}

/**
 * What the read could not get, for a read the page faulted under.
 *
 * It says the shortfall rather than hiding it, and that is the whole point of
 * absorbing the fault at all: a read that skipped four rows because the page
 * recycled them, or that stopped after three pages because the next control
 * threw, is answering with less than it was asked for, and an answer that does
 * not say so is worse than a failure. The rows it *did* get are still returned
 * (`extraction/list-reader.ts`), which is what this repository's worst failures
 * did not do -- one detached node used to discard forty good rows.
 *
 * Nothing is said for a read that faulted nowhere, so a clean read's phrase is
 * unchanged.
 */
function faultAccount(outcome: Outcome): string {
  const items = outcome.itemFaults ?? 0;
  // A refused page the read waited out and reloaded is recovered, and still
  // said: the recovery is a fact about the site. One it stopped on is said by
  // `pagingAccount` instead.
  const retries = outcome.refusedStatus === undefined ? outcome.pageRetries ?? 0 : 0;
  const parts = [
    ...(items > 0 ? [`${count(items, "item")} could not be read and were skipped`] : []),
    ...(outcome.pageFault ? ["the move to the next page failed, so the read ends with the pages it has"] : []),
    ...(retries > 0 ? [`the server refused a page and the read waited and reloaded it (${count(retries, "time")}) and went on`] : [])
  ];
  return parts.length === 0 ? "" : `, and ${parts.join(", and ")}`;
}

/**
 * Why a read that pages stopped paging, in words, so the model reading one
 * result can act on it without knowing the closed set -- and the same word is
 * on the summary as `paginationStop` for a scan to group by. Nothing for a read
 * that did not page, so an unpaginated read's phrase is unchanged.
 *
 * **The list ending in the ordinary way is not said.** A pager that ran out, a
 * disabled last Next, a feed scrolled to its bottom: that is the read doing
 * what was asked, and the word on the summary is enough. The deadline is not
 * said either, because a timed-out read already says the time ran out. What is
 * said is every stop a Flow can do something about.
 *
 * `control_absent` on page one is said as what it most often is, a control
 * selector that names nothing, because a request that asked to page and read
 * one page with no control in sight is far likelier to be pointing at the wrong
 * element than at a list of one page.
 */
function pagingAccount(outcome: Outcome, paginate: WebAutomationExtractListRequest["paginate"]): string {
  const stop = outcome.paginationStop;
  if (stop === undefined) return "";
  const refused = outcome.refusedStatus;
  if (refused !== undefined) {
    const answer = refused === 429 ? "429, too many requests" : `${refused}, unavailable`;
    const retried = (outcome.pageRetries ?? 0) > 0 ? ` and went on refusing after the read waited and reloaded it (${count(outcome.pageRetries ?? 0, "time")})` : "";
    return `; paging stopped because the server refused the next page (HTTP ${answer})${retried} -- the list goes on past these records, so the read is incomplete`;
  }
  // A fault that left the list going on, in the move's own words: a check a person must answer is not a server refusing pages.
  if (outcome.pageFault && outcome.truncated && outcome.pagingFault !== undefined) return `; paging stopped: ${outcome.pagingFault} -- the list goes on past these records, so the read is incomplete`;
  const firstPageMiss = stop === "control_absent" && outcome.pagesRead <= 1;
  if (!firstPageMiss && (ORDINARY_END.has(stop) || stop === "deadline" || (stop === "page_fault" && outcome.pageFault))) return "";
  if (firstPageMiss) {
    return "; paging stopped on the first page because the pagination control named nothing there -- check the control's selector, unless the list has only one page";
  }
  if (stop === "page_limit" && paginate !== undefined) {
    const key = paginate.mode === "scroll" ? "maxScrolls" : "maxPages";
    const bound = paginationBound(paginate);
    // `paginate: true` reads to the domain's bound (C1); a larger bound is refused, so none is offered.
    if (bound >= WEB_AUTOMATION_EXTRACT_MAX_PAGES) {
      return `; paging stopped because extractList.paginate.${key} = ${bound}, the most one read may take, was reached while the list went on; the read is incomplete -- narrow the list on the page (a search or filter) to read the rest`;
    }
    return `; paging stopped because extractList.paginate.${key} = ${bound} was reached while the list went on; the read is incomplete -- rerun with input: {extractList: {paginate: {${key}: N}}} to read more`;
  }
  return `; paging stopped because ${PAGING_STOPPED[stop]}`;
}

/** The stops that are the list ending as lists end, which the phrase leaves to the summary's word. */
const ORDINARY_END: ReadonlySet<NonNullable<Outcome["paginationStop"]>> = new Set(["control_absent", "control_disabled", "no_following_page", "scrolled_to_end"]);

// `rate_limited` is named ahead of the domain's closed set admitting it
// (`extraction/pagination.ts`, `RATE_LIMITED_STOP`), so the phrase is ready the
// day the word is sent.
const PAGING_STOPPED: Record<NonNullable<Outcome["paginationStop"]> | "rate_limited", string> = {
  control_absent: "the pagination control was no longer on the page, which is the list ending",
  control_disabled: "the pagination control was disabled, which is the list ending",
  no_following_page: "the pager showed no page after the current one, which is the list ending",
  scrolled_to_end: "scrolling to the bottom brought nothing new, which is the list ending",
  list_vanished: "the page the control led to showed none of the list and no way on -- a rate limit, a check page or an error, not the list ending -- so the read is incomplete",
  rate_limited: "the server kept refusing the next page as too many requests -- the list goes on past these records, so the read is incomplete",
  page_limit: "the paging bound was reached while the list went on; the read is incomplete -- rerun with input: {extractList: {paginate: {maxPages: N}}}, or maxScrolls for a feed, to read more",
  item_limit: "maxItems was reached while the list went on -- raise it to read more",
  deadline: "the command's timeout ran out",
  list_unchanged: "the page ignored its pagination control: pressing it, and going to the address it links to, left the list unchanged",
  page_repeated: "the page the control led to held only records earlier pages already had, so the control leads back rather than on",
  control_not_clickable: "the pagination control is not an element that can be pressed",
  page_fault: "the move to the next page failed"
};

/** What ended the wait for the list, in words, so no reader has to know a constant to read the phrase. */
const STOPPED_ON: Record<NonNullable<Outcome["listWait"]>["stoppedOn"], string> = {
  list_present: "the list arriving",
  page_settled: "the page holding still with the list already part drawn",
  window_elapsed: "the read's own render window running out",
  deadline_passed: "the command's timeout running out"
};

/**
 * How long the read waited for the list, for how many items, and what ended the
 * wait. Absent for a continued read, which waits for its predecessor's page
 * rather than for a list and has no such account to give.
 */
function waitAccount(wait: Outcome["listWait"]): string {
  if (!wait) return "";
  return `, after waiting ${wait.waitedMs}ms for ${count(wait.waitedFor, "item")} and stopping on ${STOPPED_ON[wait.stoppedOn]}`;
}

/**
 * The conditions that rejected every item they were asked about, named by their
 * position in `where`. One of them is what emptied the read, and saying which
 * is the difference between a repair that can act and a repair that guesses
 * among four conditions. Nothing is said when every condition rejected only
 * some items and it was their combination that left nothing.
 */
function culprits(report: NonNullable<Outcome["conditions"]>): string {
  const all = report.rejected.flatMap((rejected, index) => (report.applied > 0 && rejected === report.applied ? [index] : []));
  if (all.length === 0) return "; no one condition rejected them all, so it was the conditions together";
  return `; ${all.map((index) => `where[${index}]`).join(" and ")} rejected every one`;
}

function count(value: number, noun: string): string {
  return `${value} ${noun}${value === 1 ? "" : "s"}`;
}

type ResolvedListPlan =
  | {
    readonly ok: true;
    readonly request: WebAutomationExtractListRequest;
    readonly listKey: string | undefined;
    readonly inferredColumns: readonly InferredListColumn[] | undefined;
  }
  | { readonly ok: false; readonly error: Error };

function resolveListRequest(
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  isEnvironmentReadList: boolean
): ResolvedListPlan {
  if (action.extractList) {
    const trimmed = action.extractList.item.trim();
    const documentUrl = typeof document !== "undefined" ? document.URL : undefined;
    return {
      ok: true,
      request: action.extractList,
      listKey: trimmed ? scopedListKey(trimmed, documentUrl) : undefined,
      inferredColumns: undefined
    };
  }
  if (!isEnvironmentReadList) {
    return { ok: false, error: new Error("web.dom.extract_list needs extractList parameters.") };
  }
  const listRef = parameterRef(action, "list") ?? parameterRef(action, "target");
  if (!listRef) {
    return { ok: false, error: new ReadListRefusal("web-automation.read_list needs a list ref.") };
  }
  const listElement = resolveActionRef(action, deps, listRef).element;
  const controlRef = parameterRef(action, "control");
  const controlElement = controlRef ? resolveActionRef(action, deps, controlRef).element : undefined;
  const plan = inferredListPlan(listElement, controlElement);
  return {
    ok: true,
    request: plan.extractList,
    listKey: plan.listKey,
    inferredColumns: plan.columns
  };
}

function buildDeclaredColumns(
  request: WebAutomationExtractListRequest,
  inferredColumns: readonly InferredListColumn[] | undefined
): EnvironmentDataColumn[] {
  const byKey = new Map((inferredColumns ?? []).map((column) => [column.key, column]));
  const columns: EnvironmentDataColumn[] = [];
  const seen = new Set<string>();
  for (const [key, spec] of Object.entries(request.fields)) {
    const trimmedKey = key.trim();
    if (!trimmedKey || seen.has(trimmedKey)) continue;
    if (typeof spec !== "string" && spec?.handling === "exclude") continue;
    seen.add(trimmedKey);
    const meta = byKey.get(trimmedKey);
    const attribute = meta?.attribute ?? attributeForFieldSpec(spec);
    columns.push({
      key: trimmedKey,
      ...(meta?.label ? { label: meta.label } : {}),
      ...(attribute ? { attribute } : {})
    });
  }
  return columns;
}

function attributeForFieldSpec(spec: string | WebAutomationExtractFieldSpec): string | undefined {
  if (typeof spec === "string") {
    const at = spec.lastIndexOf("@");
    if (at >= 0) {
      const attr = spec.slice(at + 1).trim();
      return attr ? environmentAttributeForRead(attr) : undefined;
    }
    return undefined;
  }
  if (spec.kind === "link") return "link";
  if (spec.kind === "attribute" && spec.attribute?.trim()) return environmentAttributeForRead(spec.attribute);
  return undefined;
}

function projectDeclaredRows(
  records: ReadonlyArray<Record<string, string | null>>,
  columns: readonly EnvironmentDataColumn[]
): Record<string, string | null>[] {
  const keys = columns.map((column) => column.key);
  return records.map((record) => {
    const projected: Record<string, string | null> = {};
    for (const key of keys) {
      if (Object.hasOwn(record, key)) projected[key] = record[key] ?? null;
    }
    return projected;
  });
}

function enrichSymbolicReadRows(
  rows: Record<string, string | null>[],
  columns: readonly EnvironmentDataColumn[],
  doc: Document
): { rows: Record<string, string | null>[]; columns: readonly EnvironmentDataColumn[] } {
  const sideChannel = extractVerifiedSideChannel(doc);
  if (sideChannel.byHref.size === 0 && sideChannel.byNormalizedTitle.size === 0) {
    return { rows, columns };
  }
  const baseUrl = doc.URL && doc.URL !== "about:blank" ? doc.URL : undefined;
  const knownKeys = new Set(columns.map((col) => col.key));
  const extraKeys = new Set<string>();
  const enriched = rows.map((row) => {
    const next = enrichRecordWithSideChannel(row, sideChannel, baseUrl);
    for (const key of Object.keys(next)) {
      if (!knownKeys.has(key) && next[key] !== null && next[key] !== "") extraKeys.add(key);
    }
    return next;
  });
  if (extraKeys.size === 0) return { rows: enriched, columns };
  const extraCols: EnvironmentDataColumn[] = [...extraKeys].map((key) => ({ key, label: key }));
  return { rows: enriched, columns: [...columns, ...extraCols] };
}

function buildCoverage(outcome: Outcome): EnvironmentDataCoverage {
  const complete = !outcome.truncated && !outcome.timedOut && !outcome.captureFailed && !outcome.pageFault && !outcome.coveredByOverlay;
  const more = outcome.truncated || outcome.listContinues !== undefined ? true : undefined;
  const rawReason = outcome.timedOut
    ? "timed_out"
    : outcome.pageFault
      ? "page_fault"
      : outcome.coveredByOverlay
        ? "covered_by_overlay"
        : outcome.paginationStop ?? (outcome.truncated ? "truncated" : undefined);
  const reason = rawReason && COVERAGE_REASON_RE.test(rawReason) ? rawReason : undefined;
  return {
    complete,
    ...(more ? { more } : {}),
    ...(reason && !complete ? { reason } : {})
  };
}

function buildListDescriptor(listKey: string, outcome: Outcome): EnvironmentDataList {
  const activeTab = outcome.activeTab ?? activeFilterPlaceValue();
  const basePlace = outcome.place
    ? `${outcome.place.kind}=${String(outcome.place.value).replace(/[^A-Za-z0-9_.~-]/gu, "_")}`
    : undefined;
  const candidates: string[] = [];
  if (activeTab !== undefined && basePlace !== undefined) candidates.push(`tab=${activeTab}&${basePlace}`);
  else if (activeTab !== undefined) candidates.push(`tab=${activeTab}`);
  if (basePlace !== undefined) candidates.push(basePlace);
  const place = candidates.find((candidate) => LIST_PLACE_RE.test(candidate));
  return {
    key: listKey,
    ...(place !== undefined ? { place } : {})
  };
}

function buildConditions(
  request: WebAutomationExtractListRequest,
  outcome: Outcome,
  columns: readonly EnvironmentDataColumn[]
): { conditions?: { tested: readonly EnvironmentDataCondition[]; leftOut: readonly [] } } {
  const clauses = request.where ?? [];
  if (clauses.length === 0) return {};
  const columnKeys = new Set(columns.map((column) => column.key));
  const tested: EnvironmentDataCondition[] = clauses.map((clause, index) => {
    const keptValues = outcome.conditions?.keptValues?.[index];
    return {
      ...(clause.field && columnKeys.has(clause.field) ? { column: clause.field } : {}),
      ...(keptValues !== undefined ? { keptValues } : {})
    };
  });
  return tested.length > 0 ? { conditions: { tested, leftOut: [] } } : {};
}
