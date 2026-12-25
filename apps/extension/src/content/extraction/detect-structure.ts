// Structure detection on request: the picker's inference, reached by the
// domain's authoring runtime rather than by a person's click
// (`domain/src/extraction/structure-detection.ts`).
//
// Given a selector, the run is inferred from the element it names, exactly as a
// pick of that element would infer it. Given none, the page's runs are tried
// largest first (`largest-runs.ts`) and the inference that reads the most items
// wins, fewer fields and then lower confidence losing a tie. Either way the
// answer is the picker's own proposal, which holds selectors, labels built from
// structure, counts and coverage -- never a value read from the page (D3).
//
// Sensitive regions are refused the way every reader here refuses them, by the
// one shared rule (`sensitive-text.ts`): a selector naming an element that is,
// or sits inside, a sensitive control is `sensitive_region`, and so is a run
// whose every proposed field is excluded (D12) or whose items sit inside one.
// A run with some sensitive fields is still proposed, with those fields marked
// `exclude`, and the domain drops them before the model sees anything.
//
// `infiniteScroll` is reported only for a run whose page declares a feed and
// offers no pagination control (`feed-signal.ts`).
//
// `continues` is reported for a run whose own section links to more of it
// outside its items and its pagination -- a "See all" over a home page's four
// friend requests of eight (`section-link/`, t195 w22e). It is a hint beside
// the proposal and never pagination the read follows.
//
// **A page that has not drawn its list yet has no repeating run, and saying so
// is worse than waiting.** `detectStructureWhenPresent` is the same bounded
// wait the read makes (`page-render.ts`), for the same reason and with the same
// ceiling: it polls until a run is there and answers the moment one is, so a
// page that already has one costs nothing. Only the two refusals that a moment
// later could stop being true are waited on -- `no_repeating_run`, and a
// `target_not_found` for an element the page has not rendered yet. A sensitive
// region and an ambiguous target are facts about the page as authored, so they
// are answered at once.
//
// **Nor has a page that is still drawing its list as skeletons.** A run found
// while a larger run of empty placeholders stands elsewhere on the page is
// whatever else the page holds, not the list it is drawing
// (`placeholder-run/`): on the Spain hubs' results the grid is nineteen
// skeletons for 600 ms after load and the sidebar's five filter groups were
// answered at once, as final (t194 G3). Such an answer is waited on within the
// same window, and the run that fills in then outranks the sidebar. When the
// window closes first, the last answer stands, as for a refusal. Placeholders
// inside the detected items or beside them are that list filling in, and
// settle nothing either way.
//
// Live, this ended a build rather than spoiling an answer: on `company-website`
// the model detected one moment too early, was told `no_repeating_structure`,
// asked again five times and was answered `already_answered` by the loop's
// repeat cache each time, then completed with a Flow that had no extract node
// at all (`run-mudrimhl-47dee201`). A refusal a caller cannot usefully retry
// has to be right the first time.
//
// **A target is where to start looking, not the only place to look.** Until
// 2026-09-28 a detection aimed at an element with no run around it refused
// `no_repeating_run`, so a model had to aim at exactly an element inside a row
// to find anything. On the everything store's cart the model aimed at the
// heading, the subtotal, the rows and the buttons for a dozen decisions and was
// refused every time (`run-mulum3x7-18ceeb75`,
// `docs/working/language-driven-flow-loop-plan/reports/cart-extraction.md`). Now
// a target with no list around it searches outward -- the regions enclosing it,
// nearest first -- and answers with the nearest readable list, which for "what
// is in my cart" aimed at the cart's heading is the cart's lines.
//
// **A record's own controls are not the list.** A run whose items hold at most
// one value of their own (`content-fields.ts`) -- a line's Delete, Save for
// later, Compare and Share links; a card's rating stars -- is "thin". Aimed at
// one, the outward search is tried first and a rich list enclosing it wins; the
// page-wide search ranks every rich run above every thin one. A thin run is
// still answered when it is all there is.
//
// **A list mixing templates holds data too** (t752). The data a run holds was
// counted from the fields every item has, and a feed of posts, shared posts,
// suggestions and advertisements has none: at its start state its five rows
// happened to share some, but once more rows were drawn it held "no data", and
// a card carousel nested inside one row -- six cards of five values -- was
// answered instead of the feed. A field now counts when more than half the run's
// items have it.
//
// **A target that is a record on its own is answered as one, beside the list
// and never instead of it** (`single-record/lone-record.ts`). Some answers are
// one record with nothing of its template around it -- the product card a shop
// sends in a message thread, beside three message bubbles -- and the outward
// search answered the inbox's thread rows past it, which hold no price
// (`docs/working/language-driven-flow-loop-plan/reports/t195-w19e-audit-moon-jar.md`,
// cause 1). When the target is not
// inside an item of the answered run, the record around it is computed too and
// sent as `record` beside the run. With no run at all it is the answer; but a
// page may still be drawing its list, so a detection that waits keeps waiting
// for a run and answers the lone record only when its window closes. A lone
// record never displaces a run: on the everything store's cart, a model aimed
// at the subtotal must still be answered the cart's lines
// (`run-mulum3x7-18ceeb75`).
//
// **A run whose items group controls is also answered as its cells** (t885,
// R2): a timetable's day columns are the run, and its times, one row each with
// the day's heading, are sent beside it as `cells` (`cell-run/`). Only the
// answer given is looked at for them, once, never each run judged on the way.

import type {
  WebAutomationExtractionProposal,
  WebAutomationStructureDetection,
  WebAutomationStructureDetectionRequest
} from "@fluxiq-web-extension/domain/client";
import { isWithinSensitiveControl } from "../sensitive-text";
import { cellRunProposal } from "./cell-run";
import { contentFieldCount } from "./content-fields";
import { isDeclaredFeed } from "./feed-signal";
import { inferListFromElement } from "./infer-list";
import { largestRunsFirst } from "./largest-runs";
import { waitUntil } from "./list-wait";
import { largestPlaceholderRunApartFrom } from "./placeholder-run";
import { sectionContinuation } from "./section-link";
import { querySelectorAllDeep, querySelectorDeep } from "./shadow-query";
import { loneRecordAround } from "./single-record";

type Refusal = Extract<WebAutomationStructureDetection, { ok: false }>;
type Detected = Extract<WebAutomationStructureDetection, { ok: true }>;

/** An answer, and whether waiting for the page could still improve it; see the header. */
type Attempt = { answer: WebAutomationStructureDetection; improvable: boolean };

/**
 * How long a detection waits for a page to draw a list before answering that
 * it has none.
 *
 * Shorter than the read's own window: a read that waits has somewhere to put
 * the time, while a detection that waits spends part of a build's deadline on a
 * page that may genuinely hold no list. Long enough for the render delays the
 * campaign's own fixtures keep -- 700 ms for a results grid, a batch of cards
 * behind skeletons -- with room over.
 */
const STRUCTURE_WINDOW_MS = 5_000;
const STRUCTURE_POLL_MS = 100;

/** The refusals a moment later could stop being true. The rest are facts about the page as authored. */
const WORTH_WAITING_FOR: ReadonlySet<string> = new Set(["no_repeating_run", "target_not_found"]);

/** Detect the structure the request names, or the page's largest readable one, as the page stands now. */
export function detectStructure(request: WebAutomationStructureDetectionRequest): WebAutomationStructureDetection {
  return withCells(attempt(request).answer);
}

function attempt(request: WebAutomationStructureDetectionRequest): Attempt {
  return request.selector === undefined ? attemptOf(detectLargest()) : detectAround(request.selector);
}

/**
 * The same detection, waiting for the page to draw a list first; see the
 * header. Answers the moment there is one, and answers the page's own refusal,
 * or the lone record around the target, when the window closes on it.
 */
export async function detectStructureWhenPresent(
  request: WebAutomationStructureDetectionRequest,
  timeoutMs?: number
): Promise<WebAutomationStructureDetection> {
  let current = attempt(request);
  if (!current.improvable) return withCells(current.answer);
  const deadline = typeof timeoutMs === "number" && Number.isFinite(timeoutMs) && timeoutMs > 0 ? Date.now() + timeoutMs : undefined;
  await waitUntil(
    () => {
      current = attempt(request);
      return !current.improvable;
    },
    STRUCTURE_WINDOW_MS,
    STRUCTURE_POLL_MS,
    deadline
  );
  return withCells(current.answer);
}

/** The answer with its run's cells beside it, where its items group controls into a grid (header, `cell-run/`). */
function withCells(answer: WebAutomationStructureDetection): WebAutomationStructureDetection {
  if (!answer.ok) return answer;
  const container = queryOne(answer.proposal.container);
  const cells = container === null ? undefined : cellRunProposal(queryAll(answer.proposal.item), container, answer.proposal);
  return cells === undefined ? answer : { ...answer, cells };
}

/**
 * The answer, improvable when waiting could still change it: a refusal a moment
 * later could stop being true, or a run beside which a larger list is still
 * being drawn as placeholders (see the header).
 */
function attemptOf(answer: WebAutomationStructureDetection): Attempt {
  if (!answer.ok) return { answer, improvable: WORTH_WAITING_FOR.has(answer.refused) };
  const drawing = document.body === null ? 0 : largestPlaceholderRunApartFrom(queryAll(answer.proposal.item), document.body);
  return { answer, improvable: answer.proposal.itemCount < drawing };
}

/**
 * The run around what the selector names. A snapshot's own selectors now name
 * one element each (`selector/unique-selector.ts`), but a selector sent here
 * need not be one of them -- `[data-testid="product-link"]` names every card's
 * link -- and for a read that is fine as long as every match sits in the one
 * run: the answer is the same whichever match was meant. Matches spread over
 * different runs, or over a run and something outside it, are
 * `ambiguous_target`.
 *
 * With no rich run around the target, the search goes outward (see the
 * header). A target outside every item of the run answered is also given the
 * one record around it, if it has one, as `record`; with no run anywhere that
 * record is the answer, which waiting for a run may still improve on. Only a
 * page with neither is `no_repeating_run`.
 */
function detectAround(selector: string): Attempt {
  const elements = queryAll(selector);
  const first = elements[0];
  if (!first) return attemptOf(refused("target_not_found"));
  if (elements.some(isWithinSensitiveControl)) return attemptOf(refused("sensitive_region"));
  const run = runAround(first, elements);
  if (run && !run.ok) return attemptOf(run);
  if (run) {
    const items = queryAll(run.proposal.item);
    if (allInsideItems([first], items) || allContainersOf([first], items)) return attemptOf(run);
  }
  const lone = loneRecordAround(first);
  const record = lone && allInsideItems(elements, queryAll(lone.item)) ? detected(lone) : undefined;
  const readable = record?.ok === true ? record.proposal : undefined;
  if (run) return { answer: readable ? withRecord(run, readable) : run, improvable: false };
  return readable ? { answer: { ok: true, proposal: readable }, improvable: true } : attemptOf(refused("no_repeating_run"));
}

/** The run the target belongs to or the nearest rich run past it, a refusal for a target that names no one run, or `undefined` when the page holds no readable run. */
function runAround(first: Element, elements: readonly Element[]): WebAutomationStructureDetection | undefined {
  const inferences = freshInferences();
  const proposal = inferListFromElement(first, inferences.runs);
  if (proposal) {
    if (elements.length > 1 && !allInsideItems(elements, queryAll(proposal.item))) return refused("ambiguous_target");
    const answer = detected(proposal);
    if (!answer.ok || !isThin(proposal)) return answer;
  }
  return nearestRichRun(first, inferences) ?? (proposal ? detected(proposal) : undefined);
}

/** The run's answer with the target's own record beside it. */
function withRecord(run: Detected, record: WebAutomationExtractionProposal): Detected {
  return { ...run, record };
}

/**
 * The best rich run in the nearest region enclosing `target` that holds one,
 * or `undefined` when no region up to the page's body does. Inferences are
 * shared between regions, since a region's runs are its inner region's runs
 * and more.
 */
function nearestRichRun(target: Element, inferred: Inferences): Detected | undefined {
  for (let region: Element | null = target; region && region !== document.documentElement; region = region.parentElement) {
    const best = bestRunUnder(region, inferred).best;
    if (best && !isThin(best.proposal)) return best;
  }
  return undefined;
}

/** Whether every target element encloses the run's items (`t781` `<tbody>` or `t536` `#contents` container target). */
function allContainersOf(elements: readonly Element[], items: readonly Element[]): boolean {
  return items.length > 0 && elements.every((element) => items.every((item) => element.contains(item)));
}

/** Whether every element is one of the items, or sits inside one. */
function allInsideItems(elements: readonly Element[], items: readonly Element[]): boolean {
  const itemSet = new Set(items);
  return elements.every((element) => {
    for (let current: Element | null = element; current; current = current.parentElement) {
      if (itemSet.has(current)) return true;
    }
    return false;
  });
}

function detectLargest(): WebAutomationStructureDetection {
  const { best, sensitiveSeen } = bestRunUnder(document.body, freshInferences());
  return best ?? refused(sensitiveSeen ? "sensitive_region" : "no_repeating_run");
}

/**
 * The best readable run under `root`, by `outranks`, and whether a sensitive
 * one was passed over. `inferred` memoizes each starting item's inference, so a
 * caller trying nested regions pays for each run once.
 */
function bestRunUnder(
  root: Element | null,
  inferred: Inferences
): { best: Detected | undefined; sensitiveSeen: boolean } {
  let best: Detected | undefined;
  let sensitiveSeen = false;
  const tried = new Set<string>();
  for (const first of largestRunsFirst(root)) {
    if (isWithinSensitiveControl(first)) {
      sensitiveSeen = true;
      continue;
    }
    if (!inferred.starts.has(first)) inferred.starts.set(first, inferListFromElement(first, inferred.runs));
    const proposal = inferred.starts.get(first);
    // The walk outward can land two starting items on one run; it is judged once.
    // A run whose items sit outside the region is not the region's.
    if (!proposal || tried.has(proposal.item) || !withinRegion(proposal, root)) continue;
    tried.add(proposal.item);
    const answer = detected(proposal);
    if (!answer.ok) {
      sensitiveSeen = true;
      continue;
    }
    if (isFormNotData(answer.proposal)) continue;
    if (best === undefined || outranks(answer.proposal, best.proposal)) best = answer;
  }
  return { best, sensitiveSeen };
}

/**
 * What one detection has already inferred: each starting item's answer, and
 * each run's proposal under the run's first item. Many starting items walk
 * outward to the same run, and a run's fields are read from every one of its
 * items (`infer-fields.ts`), so each run is judged once per detection. Made
 * fresh for every attempt, since the page may change between attempts.
 */
type Inferences = {
  starts: Map<Element, WebAutomationExtractionProposal | undefined>;
  runs: Map<Element, WebAutomationExtractionProposal | undefined>;
};

function freshInferences(): Inferences {
  return { starts: new Map(), runs: new Map() };
}

/** Whether the run's items all sit inside `root`. The inference walks outward, so a run it lands on may enclose the region instead. */
function withinRegion(proposal: WebAutomationExtractionProposal, root: Element | null): boolean {
  if (!root) return false;
  const items = queryAll(proposal.item);
  return items.length > 0 && items.every((item) => root.contains(item));
}

/**
 * The share of a run's items a field must be in to count toward the data the
 * run holds: more than half of them (coverage is rounded to hundredths, so
 * 0.51 is the least share above a half). Every item was the rule until t752,
 * and a feed mixing templates -- posts, shared posts, suggestions,
 * advertisements -- has no value every row holds, so once more of it was drawn
 * it held "no data" and a small run nested inside one row outranked it; see
 * the header. Exactly half is not enough: in a pair it is one item, and a
 * pair's one-sided fields then outranked a whole table's rows.
 */
const DATA_FIELD_COVERAGE = 0.51;

/** How many values of their own the run's items hold between them, counting a field only where more than half the items have it. */
function dataHeld(proposal: WebAutomationExtractionProposal): number {
  return proposal.itemCount * contentFieldCount(proposal.fields, DATA_FIELD_COVERAGE);
}

/** A run whose items hold at most one value of their own: a record's controls or decorations; see the header. */
function isThin(proposal: WebAutomationExtractionProposal): boolean {
  return contentFieldCount(proposal.fields) <= 1;
}

/**
 * A run whose only readable fields are live control values is a form's rows of
 * labels and inputs, not a list of records. Nobody asked for it, so the
 * page-wide search passes it over; a caller that names an element inside one
 * still gets the picker's answer for it.
 */
function isFormNotData(proposal: WebAutomationExtractionProposal): boolean {
  return proposal.fields.every((field) => field.spec.handling === "exclude" || field.spec.kind === "value");
}

/**
 * A rich run before a thin one; then the run holding more data -- its items
 * times the values of their own more than half its items hold; then more items; then more
 * readable fields; then the surer inference.
 *
 * Data before length because length alone picked the wrong list on the
 * everything store's cart: Saved for later holds three items of a title, a
 * price and two links, the cart two lines of a dozen values each, and "the
 * largest list" was the one the instruction did not ask about.
 */
function outranks(candidate: WebAutomationExtractionProposal, incumbent: WebAutomationExtractionProposal): boolean {
  if (isThin(candidate) !== isThin(incumbent)) return isThin(incumbent);
  const data = dataHeld(candidate) - dataHeld(incumbent);
  if (data !== 0) return data > 0;
  if (candidate.itemCount !== incumbent.itemCount) return candidate.itemCount > incumbent.itemCount;
  const fields = readableFieldCount(candidate) - readableFieldCount(incumbent);
  if (fields !== 0) return fields > 0;
  return candidate.confidence > incumbent.confidence;
}

/** The proposal as an answer: refused when nothing in it may be read, with the feed signal and the section's link to more beside it otherwise. */
function detected(proposal: WebAutomationExtractionProposal): Detected | Refusal {
  const items = queryAll(proposal.item);
  if (readableFieldCount(proposal) === 0 || items.some(isWithinSensitiveControl)) return refused("sensitive_region");
  const holder = items[0]?.parentElement ?? null;
  const continues = holder === null ? undefined : sectionContinuation(items, holder, paginationControls(proposal.pagination));
  const feed = proposal.pagination === undefined && isDeclaredFeed(items, queryOne(proposal.container));
  return {
    ok: true,
    proposal,
    ...(feed ? { infiniteScroll: true as const } : {}),
    ...(continues === undefined ? {} : { continues })
  };
}

/** What the run's own pagination control names, which a section link never is. */
function paginationControls(pagination: WebAutomationExtractionProposal["pagination"]): Element[] {
  if (pagination === undefined || pagination.mode === "scroll") return [];
  if (pagination.mode === "loadMore") return queryAll(pagination.control);
  if (pagination.mode === "numbered") return queryAll(pagination.pages);
  return queryAll(pagination.next);
}

/** The fields a read may read, less any group of lines, which restates lines already counted (`line-group/`). */
function readableFieldCount(proposal: WebAutomationExtractionProposal): number {
  return proposal.fields.filter((field) => field.spec.handling !== "exclude" && field.spec.lines !== true).length;
}

function refused(reason: Refusal["refused"]): Refusal {
  return { ok: false, refused: reason };
}

/** The element a selector names here, or `null` when there is none or the browser cannot parse it. */
function queryOne(selector: string): Element | null {
  try {
    return querySelectorDeep(selector);
  } catch {
    return null;
  }
}

function queryAll(selector: string): Element[] {
  try {
    return querySelectorAllDeep(selector);
  } catch {
    return [];
  }
}
