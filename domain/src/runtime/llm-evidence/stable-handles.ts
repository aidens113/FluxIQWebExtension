// A target handle names one control, on one page, for as long as one Flow is
// being authored -- and no other control on that page or any other.
//
// The sanitizer numbers a packet's elements positionally --
// `t${index + 1}` -- because it sees one snapshot and has no memory. That
// was fine while the model only read. It stopped being fine the moment a Flow
// could act, twice over.
//
// **Across a recapture of one page.** A handle the model read out of one packet
// is written into a plan that is resolved against the *newest* packet for that
// page (`plan-resolution/target-packets.ts`), and an ordinary recapture -- what
// `web.press_control` does on success, and what a second inspect does --
// renumbers everything after any element that appeared or disappeared.
// Measured: with the page `[banner, beds, band, search]`, `t2` resolved
// to the Bedrooms select; the banner was dismissed, the page recaptured, and
// the same `t2` resolved to the Price-band select, with no refusal and
// nothing to tell anybody anything had moved. Live, a created Flow chose
// `t2` for its first filter and the run failed with `expected a select
// element to choose value "5" in, actual the target is a <button>`
// (`run-mu6btt9u-8ba762fd`).
//
// **Across pages.** Until 2026-09-21 every page numbered its own controls from
// `t1`, and a handle meant nothing off its page. But the Flow script
// format has the model write a step's target bare, `target: t7`
// (`fluxiq` `flow-script-format.ts`), and an exploration visits several pages:
// the store's front page, its results, a product. Every page had a
// `t7`, so a bare handle named a different control on each page the
// exploration had seen, and the plan resolver -- correctly -- refused it as
// `web.handle.ambiguous`. That was the build's end in 6 of E1 lane B's 12
// builds on the realistic stores (`core.decision_unusable` with
// `web.handle.ambiguous`), and three refusals in a row ended one outright
// (`run-mubrnb6e-3f2862cb`). The model had done nothing wrong: it copied the
// handle it was shown, exactly as it is told to.
//
// So a number is now spent for the whole Flow, not for one page. The same
// control keeps its number across every capture of its page; a control on
// another page -- even one with the same selector, such as the header's search
// box -- is another page's control and has a number of its own; and a number,
// once given, is never given to anything else while the Flow is being
// authored. A bare handle therefore names exactly one element, and a
// `location` beside it only confirms what the handle already says.
//
// **Across a layer that comes and goes.** A selector is positional where a
// tag repeats among siblings, so a popup, a dialog or a cookie banner that the
// page puts beside its main column -- one more `div` under `body` -- turns
// `body > div > header ...` into `body > div:nth-of-type(1) > header ...`, or
// shifts every `nth-of-type` after it. Keyed on the selector alone, every
// handle on the page changed each time such a layer opened or closed: the
// store button was `target.7` with the privacy overlay up and `target.339`
// without it, and a handle the model had just been shown was refused
// `handle_not_in_packet` the moment a timed email popup opened
// (`run-mup2i28c-6c7fc209`, C1). So an element whose exact address is new is
// matched to the control it was before by what does not move: the same
// selector with its positions taken out, its tag, its record, and its words
// (`rebound` below). It is matched only where that is unambiguous; anything
// else is a new control with a new number, as before.
//
// **Across a reload that rewrites a selector's shape.** A page that mints its
// element ids on every load -- the way a front-end framework does -- gives the
// extension an id it quotes in a selector on one load (`#fb1x9kq2 > div > div`)
// and judges machine-made, and so climbs past, on the next (`main > div > div`).
// That is not a position moving: the selector's shape changed, so its loose
// address changed with it, and every tier missed. Live, 7-in-1 was `t985` on
// one load of the item page and `t1194` on the next; a rerun puts its page back
// by reloading it and then sends the handle the model read before the reload,
// and two reruns of that step were refused `handle_not_in_packet`
// (`run-musq0b1m-0472cfa0`, Cause 4). So, last, an element is matched by what
// a reload does not rewrite at all -- its page, frame, record, tag and words --
// where exactly one element of the capture and exactly one number of the Flow
// have them, and that number's control is not still standing at its own
// address (`rebound`, tier 4).
//
// **Never within one document.** Tier 4 is for a reload, and only a reload.
// While the page has not loaded anew, a control that vanished is gone and a
// control that appeared is new, however alike their tag and words. Live, the
// model clicked a pop-up's close `div "×"` inside a widget's shadow root as
// `t1841`; the panel the next step opened had a close `div "×"` of its own in
// the light document. The clicked close had dropped out of the capture, the
// panel's was the one element with that place and those words, and `t1841`
// moved to it -- so the saved step named a control that appears only after a
// later step, and at playback three hidden look-alikes tied for it
// (`run-mv9v3u68-6efbd7ae`, t642).
// So tier 4 never hands a number to an element of the document it was last
// seen in (`navigation.timeOrigin`, `Seen.document`), and a control's place
// says how deep in shadow roots it sits, which no reload changes (`placesOf`).
//
// **Never to another element of the same document, by any tier (t897).** Tier 3
// keeps a number on the one element left at a loose address whose words
// changed, so "Add to cart" that now reads "Added" keeps its handle. But a press
// on social-network-feed's composer prompt first closed "Turn on
// notifications?", and the composer's dialog opened where it had stood: one
// dialog left at that loose address, one number given under it, and the
// composer took the closed dialog's `t335`. The press's change walk then read
// one dialog that now reads "Create post", Core took that as a press that
// changed something that stays, and the composer's prompt was held as done on
// every later attempt (`run-mwb5cnxg-003415b4`). The capture now says which
// element of its document each one is (`DomElementDescriptor.nodeToken`, a
// serial the content script keeps per element). A layer -- a dialog, or what
// covers the page -- is mounted and taken away whole, so within one document a
// layer's number goes only to the layer it was last seen as: a dialog whose own
// title changes keeps its node and its number, and a dialog that took a closed
// one's place is new. Only a layer: a page redraws the controls a person reads
// as the same one on new nodes all the time (auction's header lists after a
// Watch, whose count rose; a job board's field cloned on input; local
// classifieds' Apply cloned), and their numbers are what tells a later step it
// is the same control. Across documents the serials mean nothing, and the
// tiers stand as they were.
//
// **The same element keeps its number for the whole run (t1036, D2).** The
// model now gets a page once whole and then only what changed, keyed by handle
// (`./page-view/keyed-line.ts`), and a diff means something only if an element
// keeps its handle from capture to capture. Two gaps remained: 38 of 136 page
// handles the model used in the 2026-11-24 bigbox runs named a handle no longer
// on the page, and all failed -- in `run-mwuuo3zk` the model named `t1446` 20
// times after a filter changed the address and the page numbered the same cards
// afresh (t1035 audit, "Handles"). So:
//
// - *Within one document, the element itself* (tier 0). The capture says which
//   element of its document each one is (`nodeToken`, a serial the content
//   script keeps per element while it lives). In the same document, an element
//   with the serial a number was last seen with keeps that number -- through an
//   insertion above it, a change of its words, or a filter the page applied
//   without loading anew -- as long as it is still the same kind of element at
//   the same loose address (its record included, so a node a list recycles for
//   another item is not the item it showed). The top frame only: the capture
//   names the top document, and a child frame's serials are its own.
// - *Across pages of one path, an unambiguous match* (tier 2b). The loose
//   address and the place name the page by its document path -- origin, path
//   and a route fragment -- not its whole address, so the same card under
//   another query (a filter, a sort, a search's second page of the same list)
//   is found again by its loose address and its words. Only where exactly one
//   element of the capture has them and exactly one number last seen under
//   another query has them: two look-alikes, or two candidate numbers, get a
//   new number, never a guess. The tiers above it stay within one address, as
//   before; a control on another path is another page's control.
//
// A number is never given to another element: each tier only ever hands a
// number to the element it last named, and a match it cannot make alone is a
// new number.
//
// Handles were spelled `target.N` until t223, which is how the runs above
// recorded them.
//
// What this is not. It never invents a handle for something the capture did
// not describe; it only chooses the number an element already described is
// given. And it does not reach across Flows: each project and Flow has its own
// numbers, exactly as the packet store keys them.

import { createHash } from "node:crypto";
import type { WebLlmEvidenceElement } from "./elements";
import type { WebLlmEvidenceBlocker, WebLlmEvidenceDialog } from "./page-evidence";
import { present } from "./present";
import type { WebLlmPageEvidence, WebLlmSnapshotBinding } from "./sanitize";

/**
 * The handle numbers one Flow's authoring may issue, as
 * `plan-resolution/handle-tokens.ts` matches them: `t1` to `t999999`.
 *
 * A capture now describes every element of the page (t200), not forty, so a
 * page of a few thousand elements spends a few thousand numbers on its first
 * look. Six digits holds a thousand such captures of entirely new elements,
 * which no exploration comes near: a recapture of a page reuses the numbers its
 * elements already have. Numbers are spent lowest first, so a handle is only as
 * long as the exploration needed.
 */
export const WEB_LLM_TARGET_HANDLE_MAX_NUMBER = 999_999;
/**
 * Every handle this module can issue, and nothing else: `t` and a number from 1
 * to `WEB_LLM_TARGET_HANDLE_MAX_NUMBER`. The old spelling, `target.` and the same
 * number, is still accepted as input and names the same element
 * (`./handle-spelling/`); nothing issues it any more (t223).
 */
export const WEB_LLM_TARGET_HANDLE_PATTERN = "^(?:t|target\\.)[1-9][0-9]{0,5}$";
/** Flows remembered, as the packet store bounds them: a Flow the store still resolves still has its numbers. */
const RETAINED_FLOWS = 32;

export type WebLlmStableHandleScope = { projectId: string; flowId: string };

export type WebLlmStableTargetHandles = {
  /**
   * The same binding with each element's handle chosen so it keeps naming the
   * control it named, and names nothing else in this Flow. The binding passed
   * in is not changed.
   */
  restamp(scope: WebLlmStableHandleScope, binding: WebLlmSnapshotBinding): WebLlmSnapshotBinding;
  /**
   * What this Flow's numbering says of `numbers` -- each one's addresses and how its control last looked -- and the
   * highest number it has spent, so a restarted host numbers the same controls the same way
   * (`./node-run/printed-handles/`, t1122). Undefined for a Flow this process has numbered nothing for.
   */
  held(scope: WebLlmStableHandleScope, numbers: ReadonlySet<number>): WebLlmStableHandlesHeld | undefined;
  /**
   * A restarted host's numbering read back: seeded only into a Flow this process has numbered nothing for, and
   * otherwise only its spent count raised, so a number already given here is never moved and no number a restarted
   * host's model was shown is ever given to another control.
   */
  restore(scope: WebLlmStableHandleScope, held: WebLlmStableHandlesHeld): void;
};

/** One number as `held` gives it: the exact addresses filed under it and how its control last looked. */
export type WebLlmStableHandleEntry = { number: number; addresses: string[]; seen: WebLlmStableHandleSeen };
/** A Flow's numbering of some of its handles, and the highest number it has spent. */
export type WebLlmStableHandlesHeld = { spent: number; entries: WebLlmStableHandleEntry[] };
/** How a number's control last looked (`Seen`, below), as a restarted host reads it back. */
export type WebLlmStableHandleSeen = Seen;

/**
 * One Flow's assignments: which control has which number, and the last
 * number spent. Addresses are kept as digests, so a Flow's memory is at most
 * one short key per number whatever the page's selectors are.
 *
 * `seen` is what each number's control last looked like where positions do
 * not count -- its loose address and its words -- and `byLoose` the numbers
 * given under each loose address, so a recapture whose positional selectors
 * moved can find the control again (`rebound`).
 */
type FlowHandles = {
  byAddress: Map<string, number>;
  spent: number;
  seen: Map<number, Seen>;
  byLoose: Map<string, number[]>;
};

/**
 * What a number's control last looked like where neither positions nor the
 * selector count: `loose` is its address without positions, `words` its words,
 * and `place` its page, frame, shadow depth, record and tag -- the address a
 * reload that rewrites the selector leaves alone (`placesOf`). `document` is
 * which document it was last seen in (`navigation.timeOrigin`), where the
 * capture said: tier 4 never moves a number within one document.
 */
type Seen = {
  loose: string; words: string; place: string;
  /** The exact page address it was last seen at (a digest): tiers 2 to 4 match only there, tier 2b only elsewhere. */
  at: string;
  document?: number;
  /** A layer root's serial in its document (t897). */
  node?: number;
  /** Any top-frame element's serial in its document (tier 0, t1036). */
  identity?: number;
};

function emptyFlow(): FlowHandles {
  return { byAddress: new Map<string, number>(), spent: 0, seen: new Map(), byLoose: new Map() };
}

export function createWebLlmStableTargetHandles(): WebLlmStableTargetHandles {
  const flows = new Map<string, FlowHandles>();
  return {
    held(scope, numbers) {
      const flow = flows.get(`${scope.projectId}\0${scope.flowId}`);
      if (flow === undefined) return undefined;
      if (numbers.size === 0) return { spent: flow.spent, entries: [] };
      const addresses = new Map<number, string[]>();
      for (const [address, number] of flow.byAddress) if (numbers.has(number)) addresses.set(number, [...(addresses.get(number) ?? []), address]);
      const entries = [...numbers].flatMap((number) => {
        const seen = flow.seen.get(number);
        return seen === undefined ? [] : [{ number, addresses: addresses.get(number) ?? [], seen: { ...seen } }];
      });
      return { spent: flow.spent, entries };
    },
    restore(scope, held) {
      const flowKey = `${scope.projectId}\0${scope.flowId}`;
      const known = flows.get(flowKey);
      if (known !== undefined) {
        known.spent = Math.max(known.spent, held.spent);
        return;
      }
      const flow = emptyFlow();
      flow.spent = held.spent;
      for (const { number, addresses, seen } of held.entries) {
        if (!Number.isSafeInteger(number) || number < 1 || number > held.spent) continue;
        for (const address of addresses) flow.byAddress.set(address, number);
        flow.seen.set(number, { ...seen });
        flow.byLoose.set(seen.loose, [...(flow.byLoose.get(seen.loose) ?? []), number]);
      }
      flows.set(flowKey, flow);
    },
    restamp(scope, binding) {
      const flowKey = `${scope.projectId}\0${scope.flowId}`;
      let flow = flows.get(flowKey) ?? emptyFlow();
      flows.delete(flowKey);
      flows.set(flowKey, flow);
      for (const oldest of flows.keys()) {
        if (flows.size <= RETAINED_FLOWS) break;
        flows.delete(oldest);
      }

      const addresses = addressesOf(binding);
      // A Flow that has described more distinct controls than there are
      // numbers starts again rather than handing one control's number to
      // another. One exploration cannot get here (see the bound above); a Flow
      // authored over and over could, and starting again is what every page
      // did before this module. The plan resolver still refuses a bare handle
      // two remembered pages disagree on, so the worst it can do is refuse.
      const unseen = new Set(addresses.filter((address) => !flow.byAddress.has(address))).size;
      if (flow.spent + unseen > WEB_LLM_TARGET_HANDLE_MAX_NUMBER) {
        flow = emptyFlow();
        flows.set(flowKey, flow);
      }

      // Rendered elements are numbered before hidden ones, so a capture that
      // includes hidden elements spends no number a rendered element of the
      // same page would have been given first (t223).
      const order = renderedFirst(binding);
      const loose = looseAddressesOf(binding);
      const words = binding.evidence.elements.map(identityWords);
      const places = placesOf(binding);
      const documentOrigin = binding.evidence.navigation?.timeOrigin;
      // A layer root's serial in its document (header, t897); every other element is matched as before.
      const nodes = binding.evidence.elements.map((element) => (isLayer(element) ? binding.nodeTokens?.get(element.target) : undefined));
      // Every top-frame element's serial in its document, for tier 0 (header, t1036).
      const identities = binding.evidence.elements.map((element) => ((element.frameId ?? 0) === 0 ? binding.nodeTokens?.get(element.target) : undefined));
      const at = digest(binding.evidence.location);
      const hidden = binding.evidence.elements.map((element) => element.hidden === true);
      const numbers = rebound(flow, order, { addresses, loose, words, places, at, documentOrigin, nodes, identities, hidden });
      const assigned: string[] = [];
      for (const index of order) {
        let number = numbers[index];
        if (number === undefined) {
          flow.spent += 1;
          number = flow.spent;
        }
        // A number found again under a rewritten selector (tier 4) is filed
        // under its new loose address too, so the next capture of that shape
        // finds it by the tiers before.
        const given = flow.byLoose.get(loose[index] as string) ?? [];
        if (!given.includes(number)) given.push(number);
        flow.byLoose.set(loose[index] as string, given);
        flow.byAddress.set(addresses[index] as string, number);
        const seen: Seen = { loose: loose[index] as string, words: words[index] as string, place: places[index] as string, at };
        if (documentOrigin !== undefined) seen.document = documentOrigin;
        if (nodes[index] !== undefined) seen.node = nodes[index];
        if (identities[index] !== undefined) seen.identity = identities[index];
        flow.seen.set(number, seen);
        assigned[index] = `t${number}`;
      }
      return rewrite(binding, assigned);
    }
  };
}

/**
 * Each described element's address in this Flow: the page it is on, the frame
 * and selector that name it there, the record it sits in, and which occurrence
 * it is where a page gave one selector to several elements. A shared selector
 * is refused at resolution (`plan-resolution/target-packets.ts`), so the
 * occurrence exists to keep two such elements from claiming one number, not
 * to make either resolvable.
 *
 * The page is there because a handle is written bare into a plan, so it must
 * name one page's control: the header's search box on the results page is not
 * the one on the front page, however alike their selectors, and it is on the
 * results page that the step using it will run.
 *
 * The record is there because a row control's selector is positional. On the
 * social scheduler the first row's checkbox is
 * `[data-testid="queue-rows"] > tr:nth-of-type(1) > td:nth-of-type(1) > input`
 * whichever post is in row one, and filtering the queue changes which post
 * that is. Keyed by the selector alone, the checkbox the model was shown for
 * "Mon 21 Sep 2026, 09:00" kept its number after a filter and named
 * "Mon 21 Sep 2026, 06:00" instead -- a handle meaning two controls in two
 * captures, which this module exists to prevent. With the record beside the
 * selector, another post in the same row is another address, so it gets a
 * number of its own and the old number is left to resolve to nothing.
 */
function addressesOf(binding: WebLlmSnapshotBinding): string[] {
  const seen = new Map<string, number>();
  const location = binding.evidence.location;
  const elements = binding.evidence.elements;
  const addresses: string[] = [];
  // The occurrence of a shared selector is counted over the rendered elements
  // first, so a hidden element that shares one cannot take the occurrence, and
  // with it the address, a rendered element has in an ordinary capture.
  for (const index of renderedFirst(binding)) {
    const element = elements[index] as WebLlmEvidenceElement;
    const selector = binding.selectors.get(element.target) ?? "";
    const record = binding.records.get(element.target) ?? "";
    // A selector written inside a shadow root is only half an address, and two
    // widgets can give their controls the same one. The host chain joins the
    // key only where there is one, so no light-document handle changes.
    const hosts = binding.shadowHosts?.get(element.target);
    const parts = [location, String(element.frameId ?? 0), selector, record];
    if (hosts !== undefined) parts.push(hosts.join("\u001f"));
    const base = parts.join("\0");
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    addresses[index] = createHash("sha256").update(`${base}\0${occurrence}`).digest("base64url");
  }
  return addresses;
}

/**
 * The number each element already has in this Flow, where it has one, or
 * `undefined` for a control the Flow has not seen. Seven tiers, each over what
 * the ones before left unmatched, and no number is given to two elements:
 *
 * 0. Its own node, in the same document (top frame only): the number last seen
 *    with this element's serial in this document, where it is still the same
 *    kind of element at the same loose address (header, t1036). Its words may
 *    have changed and anything may have been inserted around it.
 * 1. Its exact address, where the control remembered under that address has
 *    the same loose address and the same words. A popup's button that now
 *    sits at the main column's old position is not the button that was there.
 * 2. Its loose address and its words: the selector with every `nth-of-type`
 *    and `nth-child` taken out, the tag, the record, the frame and the page's
 *    path, among numbers last seen at this same address. A popup inserted
 *    before the main column moves every position after it, and the controls
 *    behind it are found again here, in document order.
 * 3. Its loose address alone, among numbers last seen at this address, where
 *    one element is left and one number was given under it: a button whose
 *    label changed after a press ("Add to cart" to "Added") keeps its number. A
 *    list whose items changed is not paired up by count -- sixteen new results
 *    are not the sixteen old ones.
 * 4. Its place and its words, the selector left out entirely, among numbers
 *    last seen at this address, where exactly one element of this capture has
 *    them, exactly one unclaimed number was last seen with them, and that
 *    number's control is not standing at its own old address on some other
 *    element: a reload that rewrote the selector's shape (see the header).
 *    Words are required -- a wordless control is told apart only by where it
 *    is -- and two look-alikes are left unmatched. A number last seen in this
 *    very document is never taken here: without a load, a control that
 *    vanished is gone and one that appeared is new.
 * 2b. Its loose address and its words, among numbers last seen at another
 *    address of the same path (another query), where exactly one element of
 *    this capture has them and exactly one such number does: the same card
 *    after a filter (header, t1036). Never in order, never a guess.
 * 5. Nothing: a control the page added, or one this cannot tell apart.
 */
function rebound(flow: FlowHandles, order: readonly number[], capture: ReboundCapture): Array<number | undefined> {
  const { addresses, loose, words, at, documentOrigin, nodes } = capture;
  const numbers: Array<number | undefined> = [];
  const claimed = new Set<number>();
  // Within one document a layer's number is never given to another layer (header, t897).
  const another = (index: number, number: number): boolean => {
    const seen = flow.seen.get(number);
    return documentOrigin !== undefined && seen?.document === documentOrigin && seen.node !== undefined && nodes[index] !== undefined && seen.node !== nodes[index];
  };
  const take = (index: number, number: number): void => {
    if (another(index, number)) return;
    numbers[index] = number;
    claimed.add(number);
  };
  const seenHere = (number: number): boolean => flow.seen.get(number)?.at === at;
  reboundByNode(flow, order, capture, numbers, claimed, take);
  for (const index of order) {
    if (numbers[index] !== undefined) continue;
    const known = flow.byAddress.get(addresses[index] as string);
    const seen = known === undefined ? undefined : flow.seen.get(known);
    if (known !== undefined && !claimed.has(known) && seen !== undefined && seen.loose === loose[index] && seen.words === words[index]) take(index, known);
  }
  // Tier 2, in document order within each group of one loose address and words.
  pairInOrder(order.filter((index) => numbers[index] === undefined), (index) => `${loose[index]}\0${words[index]}`,
    (key) => (flow.byLoose.get(key.slice(0, key.indexOf("\0"))) ?? []).filter((number) => !claimed.has(number) && seenHere(number) && `${flow.seen.get(number)?.loose}\0${flow.seen.get(number)?.words}` === key),
    false, take);
  // Tier 3, only where one element and one number leave nothing to choose.
  pairInOrder(order.filter((index) => numbers[index] === undefined), (index) => loose[index] as string,
    (key) => (flow.byLoose.get(key) ?? []).filter((number) => !claimed.has(number) && seenHere(number)),
    true, take);
  reboundByPlace(flow, order, capture, numbers, claimed, take);
  reboundAcrossQueries(flow, order, capture, numbers, claimed, take);
  return numbers;
}

/** What `rebound` reads of one capture, index by index over its elements. */
type ReboundCapture = {
  addresses: readonly string[];
  loose: readonly string[];
  words: readonly string[];
  places: readonly string[];
  /** The capture's exact address, as `Seen.at` keeps it. */
  at: string;
  documentOrigin: number | undefined;
  /** A layer root's serial (t897). */
  nodes: ReadonlyArray<number | undefined>;
  /** A top-frame element's serial (tier 0). */
  identities: ReadonlyArray<number | undefined>;
  /** Whether each element is one a capture with hidden elements listed as not rendered. */
  hidden: readonly boolean[];
};

type Take = (index: number, number: number) => void;

/** Tier 0 of `rebound`: the number this very element was last seen with in this document, at its loose address (header, t1036). */
function reboundByNode(flow: FlowHandles, order: readonly number[], capture: ReboundCapture, numbers: ReadonlyArray<number | undefined>, claimed: ReadonlySet<number>, take: Take): void {
  const { documentOrigin, identities, loose } = capture;
  if (documentOrigin === undefined) return;
  const byIdentity = new Map<number, number[]>();
  for (const [number, seen] of flow.seen) {
    if (seen.document !== documentOrigin || seen.identity === undefined) continue;
    byIdentity.set(seen.identity, [...(byIdentity.get(seen.identity) ?? []), number]);
  }
  if (byIdentity.size === 0) return;
  for (const index of order) {
    const identity = identities[index];
    if (identity === undefined || numbers[index] !== undefined) continue;
    const candidates = (byIdentity.get(identity) ?? []).filter((number) => !claimed.has(number) && flow.seen.get(number)?.loose === loose[index]);
    if (candidates.length === 1) take(index, candidates[0] as number);
  }
}

/**
 * Tier 2b of `rebound`: the same element under another query of its page's
 * path, by its loose address and its words, only where one element of this
 * capture and one number last seen elsewhere have them (header, t1036).
 * Rendered elements only: a capture that also lists hidden ones must give a
 * visible element the handle an ordinary capture would (t223), so a hidden
 * look-alike neither takes a number here nor makes a visible one ambiguous.
 */
function reboundAcrossQueries(flow: FlowHandles, order: readonly number[], capture: ReboundCapture, numbers: ReadonlyArray<number | undefined>, claimed: ReadonlySet<number>, take: Take): void {
  const { loose, words, at, hidden } = capture;
  const keyOf = (index: number): string => `${loose[index]}\0${words[index]}`;
  const rendered = order.filter((index) => hidden[index] !== true);
  // Over the whole rendered capture, matched or not: a look-alike already matched still makes the key ambiguous.
  const inCapture = new Map<string, number>();
  for (const index of rendered) inCapture.set(keyOf(index), (inCapture.get(keyOf(index)) ?? 0) + 1);
  const unmatched = rendered.filter((index) => numbers[index] === undefined && inCapture.get(keyOf(index)) === 1);
  if (!unmatched.length) return;
  const elsewhere = new Map<string, number[]>();
  for (const [number, seen] of flow.seen) {
    if (claimed.has(number) || seen.at === at) continue;
    const key = `${seen.loose}\0${seen.words}`;
    elsewhere.set(key, [...(elsewhere.get(key) ?? []), number]);
  }
  for (const index of unmatched) {
    const candidates = (elsewhere.get(keyOf(index)) ?? []).filter((number) => !claimed.has(number));
    if (candidates.length === 1) take(index, candidates[0] as number);
  }
}

/**
 * Tier 4 of `rebound`: an element whose selector changed shape, found by its
 * place and words alone, only where nothing else could have them, only among
 * numbers last seen at this address, and only for a number last seen in
 * another document. Where either capture did not say which document it was, a
 * reload is not ruled out and the tier stands.
 */
function reboundByPlace(flow: FlowHandles, order: readonly number[], capture: ReboundCapture, numbers: ReadonlyArray<number | undefined>, claimed: ReadonlySet<number>, take: Take): void {
  const { addresses, words, places, at, documentOrigin } = capture;
  const keyOf = (index: number): string | undefined => (words[index] ? `${places[index]}\0${words[index]}` : undefined);
  // Over the whole capture, matched or not: a look-alike already matched still makes the key ambiguous.
  const inCapture = new Map<string, number>();
  for (const index of order) {
    const key = keyOf(index);
    if (key !== undefined) inCapture.set(key, (inCapture.get(key) ?? 0) + 1);
  }
  const unmatched = order.filter((index) => numbers[index] === undefined && inCapture.get(keyOf(index) ?? "") === 1);
  if (!unmatched.length) return;
  // Which element of this capture stands at each number's own old address.
  const standingAt = new Map<number, number>();
  for (const index of order) {
    const known = flow.byAddress.get(addresses[index] as string);
    if (known !== undefined) standingAt.set(known, index);
  }
  const lastSeen = new Map<string, number[]>();
  for (const [number, seen] of flow.seen) {
    if (claimed.has(number) || !seen.words || seen.at !== at) continue;
    if (documentOrigin !== undefined && seen.document === documentOrigin) continue;
    const key = `${seen.place}\0${seen.words}`;
    lastSeen.set(key, [...(lastSeen.get(key) ?? []), number]);
  }
  for (const index of unmatched) {
    const candidates = (lastSeen.get(keyOf(index) as string) ?? []).filter((number) => !claimed.has(number) && (standingAt.get(number) ?? index) === index);
    if (candidates.length === 1) take(index, candidates[0] as number);
  }
}

/** Pairs each group's elements with its candidate numbers, lowest first; with `single`, only a group of one element and one number. */
function pairInOrder(
  unmatched: readonly number[],
  keyOf: (index: number) => string,
  candidatesOf: (key: string) => number[],
  single: boolean,
  take: (index: number, number: number) => void
): void {
  const groups = new Map<string, number[]>();
  for (const index of unmatched) {
    const key = keyOf(index);
    groups.set(key, [...(groups.get(key) ?? []), index]);
  }
  for (const [key, indexes] of groups) {
    const candidates = candidatesOf(key).sort((left, right) => left - right);
    if (candidates.length === 0 || (single && (candidates.length !== 1 || indexes.length !== 1))) continue;
    indexes.forEach((index, position) => {
      const number = candidates[position];
      if (number !== undefined) take(index, number);
    });
  }
}

/**
 * Each element's address with positions taken out: the page, the frame, the
 * selector and shadow-host chain with every `:nth-of-type(n)` and
 * `:nth-child(n)` removed, the record and the tag. Two controls that differ
 * only by position share it; a layer inserted beside the page does not change
 * it.
 */
function looseAddressesOf(binding: WebLlmSnapshotBinding): string[] {
  // The page by its path, not its whole address: the same card under another query is the same loose address (tier 2b).
  const location = documentPathOf(binding.evidence.location);
  return binding.evidence.elements.map((element) => {
    const selector = unpositioned(binding.selectors.get(element.target) ?? "");
    const hosts = binding.shadowHosts?.get(element.target)?.map(unpositioned).join("\u001f") ?? "";
    const record = binding.records.get(element.target) ?? "";
    const base = [location, String(element.frameId ?? 0), selector, hosts, record, element.tag].join("\0");
    return createHash("sha256").update(base).digest("base64url");
  });
}

/**
 * Each element's place: the page, the frame, how many shadow roots deep it
 * sits, the record it sits in and its tag -- its address with the selector left
 * out, which a reload that rewrites the selector does not touch. The depth, not
 * the host chain: a reload may rewrite a host's selector as it does any other
 * (a minted id), but it never moves a control between the light document and a
 * widget's shadow root. Matched only together with its words (tier 4).
 */
function placesOf(binding: WebLlmSnapshotBinding): string[] {
  const location = documentPathOf(binding.evidence.location);
  return binding.evidence.elements.map((element) => {
    const record = binding.records.get(element.target) ?? "";
    const depth = String(binding.shadowHosts?.get(element.target)?.length ?? 0);
    return createHash("sha256").update([location, String(element.frameId ?? 0), depth, record, element.tag].join("\0")).digest("base64url");
  });
}

function unpositioned(selector: string): string {
  return selector.replace(/:nth-(?:of-type|child)\(\d+\)/gu, "");
}

/** Whether an element is a layer over the page: a dialog, or something that covers the page (`./page-view/element/kind.ts`). */
function isLayer(element: WebLlmEvidenceElement): boolean {
  return element.isDialog !== undefined || element.covers !== undefined || element.coversCount !== undefined;
}

/** The words an element is known by: its name, else its text, label or link, whitespace collapsed. */
function identityWords(element: WebLlmEvidenceElement): string {
  const words = [element.name, element.text, element.label, element.href].find((value) => value !== undefined && value.trim() !== "");
  return (words ?? "").replace(/\s+/gu, " ").trim();
}

/** The packet's element indexes: the rendered elements in document order, then the hidden ones in document order. */
function renderedFirst(binding: WebLlmSnapshotBinding): number[] {
  const rendered: number[] = [];
  const hidden: number[] = [];
  binding.evidence.elements.forEach((element, index) => (element.hidden === true ? hidden : rendered).push(index));
  return [...rendered, ...hidden];
}

/**
 * The binding with each element's handle replaced, element and every
 * handle-keyed map together, and every handle one element names of another
 * (`covers`, `coveredBy`, `inDialog`, `parent`, a dialog's or blocker's `target`) with
 * it -- and the failed target with it, where the packet
 * marks one, so a failure packet cannot end up naming a handle its own
 * elements no longer carry. Authoring captures never mark one; the line is
 * here so that a caller that does cannot be broken silently by this module.
 */
function rewrite(binding: WebLlmSnapshotBinding, assigned: readonly string[]): WebLlmSnapshotBinding {
  const selectors = new Map<string, string>();
  const records = new Map<string, string>();
  const recordIdentities: WebLlmSnapshotBinding["recordIdentities"] = binding.recordIdentities === undefined ? undefined : new Map();
  const shadowHosts = new Map<string, readonly string[]>();
  const dialogNames = new Map<string, string>();
  const drawings = new Map<string, string>();
  const subjects = new Map<string, string>();
  const cardWords = new Map<string, string>();
  const nodeTokens = new Map<string, number>();
  const renamed = new Map<string, string>();
  const elements = binding.evidence.elements.map((element, index) => {
    const target = assigned[index] ?? element.target;
    renamed.set(element.target, target);
    const selector = binding.selectors.get(element.target);
    if (selector !== undefined) selectors.set(target, selector);
    const record = binding.records.get(element.target);
    if (record !== undefined) records.set(target, record);
    const recordIdentity = binding.recordIdentities?.get(element.target);
    if (recordIdentity !== undefined) recordIdentities?.set(target, structuredClone(recordIdentity));
    const hosts = binding.shadowHosts?.get(element.target);
    if (hosts !== undefined) shadowHosts.set(target, hosts);
    const dialog = binding.dialogNames?.get(element.target);
    if (dialog !== undefined) dialogNames.set(target, dialog);
    const drawing = binding.drawings?.get(element.target);
    if (drawing !== undefined) drawings.set(target, drawing);
    const subject = binding.subjects?.get(element.target);
    if (subject !== undefined) subjects.set(target, subject);
    const card = binding.cardWords?.get(element.target);
    if (card !== undefined) cardWords.set(target, card);
    const token = binding.nodeTokens?.get(element.target);
    if (token !== undefined) nodeTokens.set(target, token);
    return { ...element, target };
  });
  const rename = (handle: string): string => renamed.get(handle) ?? handle;
  // The layer marks name other elements by handle (`layers.ts`), so they are
  // renamed with them: a cover must still name what it covers.
  for (const element of elements) {
    if (element.covers !== undefined) element.covers = element.covers.map(rename);
    if (element.coveredBy !== undefined) element.coveredBy = element.coveredBy.map(rename);
    if (element.inDialog !== undefined) element.inDialog = rename(element.inDialog);
    // The structure the page view folds by (t223): a parent must still name
    // the element's ancestor after renumbering.
    if (element.parent !== undefined) element.parent = rename(element.parent);
  }
  const evidence: WebLlmPageEvidence = { ...binding.evidence, elements };
  if (evidence.failedTarget !== undefined) evidence.failedTarget = renamed.get(evidence.failedTarget) ?? evidence.failedTarget;
  if (evidence.dialogs !== undefined) {
    evidence.dialogs = evidence.dialogs.map((dialog) => present<WebLlmEvidenceDialog>({ role: dialog.role, name: dialog.name, modal: dialog.modal, target: dialog.target === undefined ? undefined : rename(dialog.target), kind: dialog.kind }));
  }
  if (evidence.blockedBy !== undefined) {
    evidence.blockedBy = evidence.blockedBy.map((blocker) => present<WebLlmEvidenceBlocker>({ role: blocker.role, name: blocker.name, blocks: blocker.blocks, target: blocker.target === undefined ? undefined : rename(blocker.target), kind: blocker.kind }));
  }
  // The digest and the route state are of the page, and renumbering does not
  // touch the page (`state-digest/state-digest.ts` leaves `target` out, and the route state
  // reads no handle), so both travel as they were taken, and so does the query.
  return present<WebLlmSnapshotBinding>({ evidence, selectors, records, recordIdentities, captureProvenance: binding.captureProvenance === undefined ? undefined : structuredClone(binding.captureProvenance), shadowHosts, dialogNames, drawings, subjects, pageSubject: binding.pageSubject, cardWords, resetResource: binding.resetResource, stateDigest: binding.stateDigest, routeState: binding.routeState, pageQuery: binding.pageQuery, nodeTokens: binding.nodeTokens === undefined ? undefined : nodeTokens });
}

/** A short digest of a string, as the Flow's memory keeps addresses. */
function digest(value: string): string {
  return createHash("sha256").update(value).digest("base64url");
}

/**
 * The page a location is on, for the loose address and the place: its origin
 * and path, and a fragment only where it is a route (`#/...`, `#!...`), as the
 * page key keeps one (`./page-view/location-key.ts`) -- the query left out, so the
 * same card under another filter is at the same loose address (tier 2b). A
 * location that is not a URL is its own page.
 */
function documentPathOf(location: string): string {
  try {
    const url = new URL(location);
    return `${url.origin}${url.pathname}${/^#[/!]/u.test(url.hash) ? url.hash : ""}`;
  } catch {
    return location;
  }
}
