// What mapping a long recording costs, and that an entry is mapped the same
// wherever it stands in one (t1131, B-1).
//
// Core calls the mapper once for each entry and shows it every entry after
// that one, the same objects through the whole recording, each call's list the
// rest of the one list. The rows hand the mapper its entries the same way, each
// list a view that counts what is read through it, so the cost asserted is a
// count of reads and never a clock.

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioRecordingMapperObservation } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_DOMAIN_ID } from "..";
import { createWebAutomationRecordingEvent } from "../client";
import { WEB_AUTOMATION_INPUT_IDS } from "../io/input-model";
import { webAutomationOutputPayload } from "../output-nodes";
import { mapWebRecordingObservation } from "../web-panel-host";

type Observation = AutomationStudioRecordingMapperObservation;
type RecordingEvent = ReturnType<typeof createWebAutomationRecordingEvent>;
type Reads = { entries: number; metadata: number };

const SHOP = "https://example.test/shop/";
const BASKET = "https://example.test/shop/basket";
const HELP = "https://example.test/help/";

function entry(index: number, type: string, payload: JsonObject, metadata: JsonObject): Observation {
  return { observationId: `entry.${index}`, recordingId: "recording.long", domainId: WEB_AUTOMATION_DOMAIN_ID, type, timestamp: 1_000 + index, payload, metadata };
}

/** A mutation batch as Core shows the mapper recording evidence. */
function mutation(index: number, added: number, url = SHOP): Observation {
  const latestEvidence = { kind: "dom.mutation", url, title: "Shop", sequence: index, timestamp: 1_000 + index, mutation: { added, removed: 0, attributes: 0, text: 0 } };
  return entry(index, "observation", { type: "observation", observationType: "input.event", payload: { latestEvidence } }, { domainId: WEB_AUTOMATION_DOMAIN_ID, inputId: WEB_AUTOMATION_INPUT_IDS.recordingEvidence, inputRole: "event", policyEligible: false });
}

/** The click the entry at `index` records; its sequence is the entry's own unless the row gives one. */
function clickWire(index: number, url = SHOP, sequence = index): RecordingEvent {
  return createWebAutomationRecordingEvent({ kind: "dom.click", sequence, url, title: "Shop", eventTimestampMs: 1_000 + index, element: { selector: `#buy-${index % 7}`, tagName: "button", text: "Buy" } });
}

/** A recorded event as the observation the web recording domain extracts from it. */
function extracted(index: number, wire: RecordingEvent, metadata: JsonObject = {}): Observation {
  return entry(index, "observation", { type: "observation", observationType: wire.eventType, payload: wire.payload ?? {} }, { ...(wire.metadata ?? {}), ...metadata });
}

/** A click recorded through its action input, as Core's `action` entry, the event id it was sent under on its metadata. */
function clickEntry(index: number, wire: RecordingEvent): Observation {
  const parameters = webAutomationOutputPayload("web.dom.click", wire.payload ?? {});
  return entry(index, "action", { type: "action", actionType: "web.dom.click", outputId: "web.dom.click", confirmationInputId: WEB_AUTOMATION_INPUT_IDS.elementClicked, confirmationTimeoutMs: 5_000, parameters, origin: "operator" }, { domainId: WEB_AUTOMATION_DOMAIN_ID, inputId: WEB_AUTOMATION_INPUT_IDS.elementClicked, inputRole: "action", policyEligible: true, eventId: wire.eventId ?? "", sourceId: "tab:7:frame:0" });
}

function landingWire(index: number, url: string, metadata: JsonObject): RecordingEvent {
  return createWebAutomationRecordingEvent({ kind: "browser.navigation", sequence: index, url, title: "", eventTimestampMs: 1_000 + index, metadata: { transition: "explained", ...metadata } });
}

/** A landing as Core's own entry for a domain event, its payload inside `{ payload }`. */
function landingEntry(index: number, wire: RecordingEvent): Observation {
  return entry(index, "domain_event", { type: "domain_event", eventType: wire.eventType, payload: { payload: wire.payload ?? {} } }, { domainId: WEB_AUTOMATION_DOMAIN_ID, ...(wire.metadata ?? {}) });
}

/**
 * The entries of `list` from `start` on, read in place: an array to whatever reads one, as Core's own view is
 * (its `service/recordings/list-tail.ts`), with each entry read through it counted.
 */
function restOf(list: readonly Observation[], start: number, reads: Reads): readonly Observation[] {
  const length = Math.max(0, list.length - start);
  const placeOf = (key: string | symbol): number | undefined => typeof key === "string" && /^(?:0|[1-9]\d*)$/u.test(key) && Number(key) < length ? Number(key) : undefined;
  return new Proxy<Observation[]>([], {
    get(target, key, receiver) {
      if (key === "length") return length;
      const place = placeOf(key);
      if (place === undefined) return Reflect.get(target, key, receiver) as unknown;
      reads.entries += 1;
      return list[start + place];
    },
    has: (target, key) => placeOf(key) !== undefined || Reflect.has(target, key),
    set: () => false,
    defineProperty: () => false,
    deleteProperty: () => false
  });
}

/** Maps every entry of `list` the way one of Core's passes does, counting the reads of the entries and of their metadata. */
function mapRecording(list: readonly Observation[]) {
  const reads: Reads = { entries: 0, metadata: 0 };
  const counted = list.map((observation) => {
    const { metadata } = observation;
    const read = (): JsonObject => {
      reads.metadata += 1;
      return metadata;
    };
    return Object.defineProperty({ ...observation }, "metadata", { enumerable: true, get: read });
  });
  const mapped = counted.map((observation, index) => mapWebRecordingObservation(observation, { following: restOf(counted, index + 1, reads) }));
  return { mapped, reads };
}

const RECORDINGS: Array<[string, (index: number) => Observation]> = [
  ["of page evidence alone", (index) => mutation(index, 0)],
  ["of DOM additions with no click after them", (index) => mutation(index, 1)],
  ["of clicks that led nowhere, recorded both ways", (index) => index % 2 === 0 ? extracted(index, clickWire(index)) : clickEntry(index, clickWire(index))],
  ["of additions, clicks and landings in turn", (index) => {
    const turn = index % 4;
    if (turn === 0) return mutation(index, 1);
    if (turn === 1) return clickEntry(index, clickWire(index));
    if (turn === 2) return landingEntry(index, landingWire(index, BASKET, { explainedBy: index - 1, explainedByEventId: clickWire(index - 1).eventId ?? "" }));
    return extracted(index, clickWire(index));
  }]
];

for (const [what, entryAt] of RECORDINGS) {
  test(`t1131 B-1: a recording ${what} is read once, however long it is`, () => {
    for (const length of [4_000, 16_000]) {
      const { reads } = mapRecording(Array.from({ length }, (_, index) => entryAt(index)));
      // One reading of the list, and the two ends of each later call's list to find its place in it.
      assert.ok(reads.entries <= 4 * length, `${length} entries: ${reads.entries} reads of the entries after an observation, ${(reads.entries / length).toFixed(1)} for each entry`);
      // An entry is converted once for each way Core stores it, and its own call reads what it proposes from.
      assert.ok(reads.metadata <= 8 * length, `${length} entries: ${reads.metadata} reads of an entry's metadata, ${(reads.metadata / length).toFixed(1)} for each entry`);
    }
  });
}

/**
 * A recording that holds every kind of entry the mapper reads a later entry for, in an order no row above has, and
 * the event id each of its clicks was sent under.
 */
function mixedRecording(length: number): { recording: Observation[]; clickEventIds: Map<Observation, string> } {
  let seed = 7;
  const pick = (among: number): number => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed % among;
  };
  const clicks: Array<{ index: number; wire: RecordingEvent }> = [];
  const clickEventIds = new Map<Observation, string>();
  const clicked = (wire: RecordingEvent, observation: Observation): Observation => {
    clickEventIds.set(observation, wire.eventId ?? "");
    return observation;
  };
  const recording = Array.from({ length }, (_, index) => {
    const kind = pick(9);
    const earlier = clicks.length ? clicks[clicks.length - 1 - pick(Math.min(3, clicks.length))]! : undefined;
    if (kind === 0) return mutation(index, 1);
    if (kind === 1) return mutation(index, pick(2), pick(4) === 0 ? HELP : SHOP);
    if (kind === 2 || kind === 3) {
      // A sequence the content script restarts in every document, so two clicks in one tab can share it.
      const wire = clickWire(index, pick(5) === 0 ? HELP : SHOP, kind === 2 ? index : index % 3);
      clicks.push({ index, wire });
      return clicked(wire, kind === 2 ? clickEntry(index, wire) : extracted(index, wire, pick(3) === 0 ? {} : { sourceId: `tab:${7 + pick(2)}:frame:0` }));
    }
    if (kind === 4 && earlier) return landingEntry(index, landingWire(index, pick(3) === 0 ? SHOP : BASKET, { explainedBy: 0, explainedByEventId: earlier.wire.eventId ?? "" }));
    if (kind === 5 && earlier) return extracted(index, landingWire(index, BASKET, { explainedBy: 0, explainedByEventId: earlier.wire.eventId ?? "" }));
    if (kind === 6) return extracted(index, landingWire(index, pick(3) === 0 ? "https://example.test/" : BASKET, { explainedBy: pick(3) }), { sourceId: `tab:${7 + pick(2)}` });
    if (kind === 7) return extracted(index, createWebAutomationRecordingEvent({ kind: "dom.input", sequence: index, url: SHOP, title: "Shop", eventTimestampMs: 1_000 + index, element: { selector: "input[name=q]", tagName: "input" }, inputValue: "ada" }));
    return mutation(index, 0);
  });
  return { recording, clickEventIds };
}

test("t1131 B-1: an entry is mapped the same from its place in a long recording as from a recording that begins at it", () => {
  const { recording, clickEventIds } = mixedRecording(400);
  const { mapped } = mapRecording(recording);
  for (const [index, proposed] of mapped.entries()) {
    // Copies the mapper has never met, so it reads them as a recording of their own: this entry and those after it.
    const [alone, ...after] = structuredClone(recording.slice(index));
    assert.deepEqual(proposed, mapWebRecordingObservation(alone!, { following: after }), `entry ${index}, a ${recording[index]!.type}`);
  }
  const claims = mapped.flatMap((proposed, index) => proposed?.expectedState === undefined ? [] : [recording[index]!]);
  assert.ok(mapped.some((proposed) => proposed?.outputId === "web.dom.wait_for_selector"), "an addition proposed a wait");
  assert.ok(claims.some((claimed) => claimed.type === "action"), "a click's action entry claimed its landing");
  const namedByEventId = new Set(recording.map((observation) => observation.metadata.explainedByEventId));
  assert.ok(claims.some((claimed) => claimed.type === "observation" && typeof claimed.metadata.sourceId !== "string"), "a click recorded as an event, its tab not shown, claimed the landing that names its event id");
  assert.ok(claims.some((claimed) => claimed.type === "observation" && !namedByEventId.has(clickEventIds.get(claimed))), "and one claimed a landing that names it by its tab and sequence alone");
  assert.ok(mapped.some((proposed, index) => proposed?.outputId === "web.dom.click" && proposed.expectedState === undefined && recording[index]!.type === "action"), "and a click that led nowhere claimed none");
});

test("t1131 B-1: an observation mapped again with other entries after it is read with those, not with the ones it was first shown", () => {
  const wire = clickWire(3);
  const click = extracted(3, wire);
  const landing = extracted(4, landingWire(4, BASKET, { explainedBy: 3, explainedByEventId: wire.eventId ?? "" }));
  const elsewhere = extracted(4, landingWire(4, "https://example.test/shop/orders", { explainedBy: 3, explainedByEventId: wire.eventId ?? "" }));
  const pathOf = (following?: readonly Observation[]) => JSON.stringify(mapWebRecordingObservation(click, following === undefined ? undefined : { following })?.expectedState ?? null);
  assert.match(pathOf([mutation(2, 0), landing]), /\/shop\/basket/u);
  assert.equal(pathOf(), "null", "mapped by itself, it claims nothing");
  assert.equal(pathOf([]), "null", "and with no entries after it");
  assert.match(pathOf([landing]), /\/shop\/basket/u, "a shorter list");
  assert.match(pathOf([elsewhere]), /\/shop\/orders/u, "a list as long, of other entries");
  assert.match(pathOf([landing]), /\/shop\/basket/u, "and the first again");
});
