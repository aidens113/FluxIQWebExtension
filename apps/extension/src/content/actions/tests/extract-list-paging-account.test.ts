// T1 coverage of why a paginated read stopped paging, as the extract-list verb
// reports it: the closed word rides on the summary as `paginationStop`, survives
// the domain's wire copy, and is said in the result's `actual`, which is what
// the model reading one result reads. A read that did not page says nothing new.
//
// Live run `run-mulwm2dc-0bd95f22` stopped on page one of fifty and its account
// said only `pagesRead: 1, truncated: false`. Real pages are
// `e2e/content/tests/extraction/tests/pagination-stop.spec.ts` and
// `job-board-listing.spec.ts`.

import assert from "node:assert/strict";
import test from "node:test";
import { WEB_AUTOMATION_EXTRACT_MAX_PAGES, webAutomationActionResultPayload } from "@fluxiq-web-extension/domain/client";
import { extractListAction } from "../extract";
import { capturedRead } from "./captured-read";
import type { ActionResultEvidence } from "../../action-runtime";
import type { ListExtractionOutcome } from "../../extraction";
import type { ContentActionDependencies } from "../types";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../types";

const COMMAND: BrowserActionCommand = {
  commandId: "cmd-paging-account",
  actionType: "web.dom.extract_list",
  extractList: { item: ".row", fields: { title: ".title" }, paginate: { next: ".next", maxPages: 50 }, minItems: 0 }
};

type Seen = { validation: BrowserActionValidation; evidence: ActionResultEvidence | undefined };

async function run(outcome: ListExtractionOutcome, command: BrowserActionCommand = COMMAND): Promise<Seen> {
  let seen: Seen | undefined;
  const built = (status: BrowserActionResult["status"]): BrowserActionResult => ({
    commandId: COMMAND.commandId,
    actionType: COMMAND.actionType,
    status,
    validation: { status: "none", reason: "evidence-only" },
    startedAt: 1,
    finishedAt: 2
  });
  const deps = {
    ...capturedRead(() => outcome),
    captureSnapshot: () => ({ url: "https://example.test/", title: "Example", viewport: { width: 1280, height: 720, scrollX: 0, scrollY: 0 }, interactiveElements: [] }),
    success: (_action: unknown, _startedAt: unknown, _message: unknown, validation: BrowserActionValidation, evidence: ActionResultEvidence | undefined) => {
      seen = { validation, evidence };
      return built("succeeded");
    },
    timedOut: (_action: unknown, _startedAt: unknown, _message: unknown, validation: BrowserActionValidation, evidence: ActionResultEvidence | undefined) => {
      seen = { validation, evidence };
      return built("timed_out");
    },
    failure: () => built("failed")
  } as unknown as ContentActionDependencies;
  await extractListAction(command, deps, 0);
  if (!seen) throw new Error("the verb built no result");
  return seen;
}

function outcome(extra: Partial<ListExtractionOutcome>): ListExtractionOutcome {
  return {
    records: [{ title: "Senior Rust Engineer" }, { title: "Settlement Systems Engineer" }],
    pagesRead: 1,
    truncated: false,
    timedOut: false,
    missingFields: [],
    filtered: 0,
    ...extra
  };
}

function actual(seen: Seen): string {
  const validation = seen.validation as { actual?: string };
  return validation.actual ?? "";
}

test("the page ignoring its Next is on the summary as list_unchanged, and said in the result", async () => {
  const seen = await run(outcome({ pageFault: true, paginationStop: "list_unchanged" }));
  const summary = (seen.evidence as { extraction?: unknown } | undefined)?.extraction;
  assert.equal((summary as { paginationStop?: string }).paginationStop, "list_unchanged");
  // It survives the domain's field-by-field wire copy, which drops anything undeclared.
  const wire = webAutomationActionResultPayload({
    commandId: COMMAND.commandId,
    actionType: COMMAND.actionType,
    status: "succeeded",
    validation: seen.validation,
    extraction: summary as NonNullable<BrowserActionResult["extraction"]>,
    startedAt: 1,
    finishedAt: 2
  });
  assert.equal((wire.extraction as { paginationStop?: string } | undefined)?.paginationStop, "list_unchanged");
  assert.match(actual(seen), /paging stopped because the page ignored its pagination control/u);
});

test("a control that named nothing on page one is said as a selector to check, not as the list ending", async () => {
  const seen = await run(outcome({ paginationStop: "control_absent" }));
  assert.match(actual(seen), /paging stopped on the first page because the pagination control named nothing there -- check the control's selector/u);
  // Past page one the same word is the list ending as lists end: on the summary, not in the phrase.
  const later = await run(outcome({ pagesRead: 3, paginationStop: "control_absent" }));
  assert.doesNotMatch(actual(later), /paging stopped/u);
  assert.equal((later.evidence as { extraction?: { paginationStop?: string } }).extraction?.paginationStop, "control_absent");
});

test("every stop a Flow can act on has a phrase, the ordinary endings have none, and a read that did not page says nothing new", async () => {
  const said = ["list_vanished", "page_limit", "item_limit", "list_unchanged", "page_repeated", "control_not_clickable", "page_fault"] as const;
  for (const word of said) {
    const seen = await run(outcome({ pagesRead: 2, paginationStop: word }));
    assert.match(actual(seen), /; paging stopped because \S/u, word);
    assert.doesNotMatch(actual(seen), /undefined/u, word);
  }
  for (const word of ["control_absent", "control_disabled", "no_following_page", "scrolled_to_end", "deadline"] as const) {
    const seen = await run(outcome({ pagesRead: 2, paginationStop: word }));
    assert.doesNotMatch(actual(seen), /paging stopped/u, word);
    assert.equal((seen.evidence as { extraction?: { paginationStop?: string } }).extraction?.paginationStop, word);
  }
  const unpaged = await run(outcome({}));
  assert.doesNotMatch(actual(unpaged), /paging stopped/u);
  assert.equal((unpaged.evidence as { extraction?: { paginationStop?: string } }).extraction?.paginationStop, undefined);
});

// Live run `run-muqk713g`: 12 rows passed every condition, 10 were stored, and
// the two repeats of an earlier page were said nowhere.
test("the rows a page-by-page read left out as repeats of an earlier page ride on the summary and survive the wire copy", async () => {
  const seen = await run(outcome({ pagesRead: 3, paginationStop: "control_disabled", earlierPageRepeats: 2 }));
  const summary = (seen.evidence as { extraction?: { earlierPageRepeats?: number } }).extraction;
  assert.equal(summary?.earlierPageRepeats, 2);
  const wire = webAutomationActionResultPayload({
    commandId: COMMAND.commandId,
    actionType: COMMAND.actionType,
    status: "succeeded",
    validation: seen.validation,
    extraction: summary as NonNullable<BrowserActionResult["extraction"]>,
    startedAt: 1,
    finishedAt: 2
  });
  assert.equal((wire.extraction as { earlierPageRepeats?: number } | undefined)?.earlierPageRepeats, 2);
  // A read that did not count them sends nothing, never a zero it did not count.
  const uncounted = await run(outcome({}));
  assert.equal("earlierPageRepeats" in ((uncounted.evidence as { extraction?: object }).extraction ?? {}), false);
});

test("a one-page truncated read names its bound and exact nested override; an ended list does not", async () => {
  const command: BrowserActionCommand = { ...COMMAND, extractList: { ...COMMAND.extractList!, paginate: { next: ".next", maxPages: 1 } } };
  const incomplete = await run(outcome({ pagesRead: 1, truncated: true, paginationStop: "page_limit" }), command);
  assert.match(actual(incomplete), /extractList\.paginate\.maxPages = 1/u);
  assert.match(actual(incomplete), /incomplete/u);
  assert.match(actual(incomplete), /paginate: \{maxPages: N\}/u);
  const ended = await run(outcome({ pagesRead: 1, paginationStop: "control_disabled" }), command);
  assert.doesNotMatch(actual(ended), /incomplete|raise|paging stopped/u);
});

test("scroll truncation names the actual clamped scroll bound and nested scroll override", async () => {
  const command: BrowserActionCommand = { ...COMMAND, extractList: { ...COMMAND.extractList!, paginate: { mode: "scroll", maxScrolls: 3 } } };
  const incomplete = await run(outcome({ pagesRead: 4, truncated: true, paginationStop: "page_limit" }), command);
  assert.match(actual(incomplete), /extractList\.paginate\.maxScrolls = 3/u);
  assert.match(actual(incomplete), /paginate: \{maxScrolls: N\}/u);
  assert.doesNotMatch(actual(incomplete), /paginate\.maxPages/u);
});

test("page-limit feedback uses the reader's clamped bound rather than an oversized requested number", async () => {
  const command: BrowserActionCommand = { ...COMMAND, extractList: { ...COMMAND.extractList!, paginate: { next: ".next", maxPages: 100_000 } } };
  const incomplete = await run(outcome({ pagesRead: WEB_AUTOMATION_EXTRACT_MAX_PAGES, truncated: true, paginationStop: "page_limit" }), command);
  assert.ok(actual(incomplete).includes(`extractList.paginate.maxPages = ${WEB_AUTOMATION_EXTRACT_MAX_PAGES}`));
  assert.doesNotMatch(actual(incomplete), /100000/u);
});

// `paginate: true` now reads up to the domain's bound (C1, `run-mustvzvg-99695308`).
// A read stopped there cannot be told to raise it -- a larger bound is refused
// -- so it says the bound is the most one read may take, and how to get the rest.
test("a read stopped at the domain's own bound says so, and does not offer a larger bound it would refuse", async () => {
  for (const paginate of [{ next: ".next", maxPages: WEB_AUTOMATION_EXTRACT_MAX_PAGES }, { mode: "scroll", maxScrolls: WEB_AUTOMATION_EXTRACT_MAX_PAGES }] as const) {
    const command: BrowserActionCommand = { ...COMMAND, extractList: { ...COMMAND.extractList!, paginate } };
    const incomplete = await run(outcome({ pagesRead: WEB_AUTOMATION_EXTRACT_MAX_PAGES, truncated: true, paginationStop: "page_limit" }), command);
    const key = "mode" in paginate ? "maxScrolls" : "maxPages";
    assert.ok(actual(incomplete).includes(`extractList.paginate.${key} = ${WEB_AUTOMATION_EXTRACT_MAX_PAGES}`), actual(incomplete));
    assert.match(actual(incomplete), /the most one read may take/u);
    assert.match(actual(incomplete), /incomplete/u);
    assert.doesNotMatch(actual(incomplete), /: N\}|to read more/u);
  }
  // Below the domain's bound the exact nested override is still offered.
  const command: BrowserActionCommand = { ...COMMAND, extractList: { ...COMMAND.extractList!, paginate: { next: ".next", maxPages: WEB_AUTOMATION_EXTRACT_MAX_PAGES - 1 } } };
  const below = await run(outcome({ pagesRead: WEB_AUTOMATION_EXTRACT_MAX_PAGES - 1, truncated: true, paginationStop: "page_limit" }), command);
  assert.match(actual(below), /input: \{extractList: \{paginate: \{maxPages: N\}\}\}/u);
});

// t903: professional-network's read stopped at a check on page 2 and answered `succeeded` with
// 10 of 23 people, `truncated: false`, and an account that blamed a server refusing pages. A
// read a paging fault ended is truncated (`../../extraction/list-reader.ts`), and says the fault
// in the move's own words.
test("a read a paging fault ended is truncated on its summary, and says what stopped it", async () => {
  const said = "The page stopped the list at a check only a person can answer (a session check, a password or a robot check). The list has not ended.";
  const seen = await run(outcome({ pageFault: true, truncated: true, paginationStop: "rate_limited", pagingFault: said }));
  const summary = (seen.evidence as { extraction?: { truncated?: boolean } } | undefined)?.extraction;
  assert.equal(summary?.truncated, true);
  assert.match(actual(seen), /paging stopped: The page stopped the list at a check only a person can answer/u);
  assert.match(actual(seen), /the read is incomplete/u);
  assert.doesNotMatch(actual(seen), /server kept refusing/u);
});
