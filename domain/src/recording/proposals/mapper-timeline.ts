// One recording as its mapper reads it: each entry converted once, and what the
// entries after an entry say about it read in one walk of the list.
//
// Core calls a recording mapper once for each entry, handing it the entry and,
// as `following`, every entry after it. Through one mapper's calls the entries
// are the same objects, and each call's `following` is the rest of the one list
// (Core's `service/recordings/proposal-candidates.ts`, held by its
// `mapper-following` test). So the first call reads the list, and each call
// after it finds its entry's place in what was read: a recording of any length
// is read once.
//
// A call is answered from an earlier reading only when its `following` is the
// rest of that reading: as long, and beginning and ending with the same
// entries. Any other call (an observation mapped by itself, a caller's own
// list) is read from its own observation on, as a recording of its own.

import type { AutomationStudioRecordingMapperCandidate, AutomationStudioRecordingMapperObservation } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { webAutomationClickLandings } from "../../runtime/expectation";
import { webAutomationLateTargetWaits } from "./late-target-wait";

type Observation = AutomationStudioRecordingMapperObservation;

/** An observation as the recorded event it carries: its event type, its own payload, and its metadata over the payload's. */
type RecordedStep = { eventType: string; timestamp: number; payload: JsonObject; metadata: JsonObject };

/** An entry's place in the recording its mapper is reading, and what the entries after it say about it. */
export type WebAutomationMapperPlace = {
  /** The entry as the recorded event it carries. */
  readonly step: RecordedStep;
  /** The wait this entry proposes as a recorded DOM addition (`./late-target-wait.ts`). */
  lateTargetWait(): AutomationStudioRecordingMapperCandidate | undefined;
  /** The landing this entry claims as a click recorded as an event (`runtime/expectation/click-landing.ts`). */
  clickLanding(): JsonObject | undefined;
  /** The landing this entry claims as a click's `action` entry, the entries after it read as Core stores them. */
  storedClickLanding(): JsonObject | undefined;
};

/** One reading of a recording: its entries, and each thing read from them once it has been asked for. */
type Reading = {
  readonly observations: readonly Observation[];
  readonly recorded: (RecordedStep | undefined)[];
  lateTargetWaits?: ReturnType<typeof webAutomationLateTargetWaits>;
  clickLandings?: ReturnType<typeof webAutomationClickLandings>;
  storedClickLandings?: ReturnType<typeof webAutomationClickLandings>;
};

// Where each entry stands in the reading that holds it. An entry is held here only as long as Core holds it.
const placeOf = new WeakMap<Observation, { reading: Reading; place: number }>();

/**
 * The place of `observation` in the recording being mapped, with `following`
 * the entries Core shows after it. An observation mapped with none stands in a
 * recording of one entry.
 */
export function webAutomationMapperPlace(observation: Observation, following: readonly Observation[]): WebAutomationMapperPlace {
  const known = placeOf.get(observation);
  const { reading, place } = known !== undefined && isRestOf(known.reading, known.place, following) ? known : read(observation, following);
  return {
    step: recordedAt(reading, place),
    lateTargetWait: () => (reading.lateTargetWaits ??= webAutomationLateTargetWaits(everyRecorded(reading)))(place),
    clickLanding: () => (reading.clickLandings ??= webAutomationClickLandings(everyRecorded(reading)))(place),
    storedClickLanding: () => (reading.storedClickLandings ??= webAutomationClickLandings(everyStored(reading)))(place)
  };
}

/** Reads `following` once, in place, into a reading that begins at `observation`. */
function read(observation: Observation, following: readonly Observation[]): { reading: Reading; place: number } {
  const observations: Observation[] = [observation];
  const count = following.length;
  for (let index = 0; index < count; index += 1) observations.push(following[index]!);
  const reading: Reading = { observations, recorded: [] };
  // From the last to the first, so an entry the list holds twice stands at its first place.
  for (let place = observations.length - 1; place >= 0; place -= 1) placeOf.set(observations[place]!, { reading, place });
  return { reading, place: 0 };
}

/** Whether `following` is what `reading` holds after `place`: as long, and beginning and ending with the same entries. */
function isRestOf(reading: Reading, place: number, following: readonly Observation[]): boolean {
  const { observations } = reading;
  const rest = observations.length - place - 1;
  if (following.length !== rest) return false;
  return rest === 0 || (following[0] === observations[place + 1] && following[rest - 1] === observations[observations.length - 1]);
}

function recordedAt(reading: Reading, place: number): RecordedStep {
  return reading.recorded[place] ??= recordedStep(reading.observations[place]!);
}

/** Every entry as the recorded event it carries, each converted the first time it is asked for and never again. */
function everyRecorded(reading: Reading): readonly RecordedStep[] {
  return reading.observations.map((_, place) => recordedAt(reading, place));
}

/**
 * Every entry as Core hands it over after an `action` entry. Core records a
 * domain event's own payload inside its `{ target?, payload }`, one level below
 * where `recordedStep` looks, so a landing's URL is read from there. Every
 * other entry is the recorded event it carries.
 */
function everyStored(reading: Reading): readonly RecordedStep[] {
  return reading.observations.map((observation, place) => observation.type === "domain_event" ? storedDomainEvent(observation) : recordedAt(reading, place));
}

function recordedStep(observation: Observation): RecordedStep {
  const payload = recordedEventPayload(observation);
  const metadata = { ...(readObject(payload.metadata) ?? {}), ...observation.metadata } as JsonObject;
  return { eventType: recordedEventType(observation), timestamp: observation.timestamp, payload, metadata };
}

function storedDomainEvent(observation: Observation): RecordedStep {
  const payload = (readObject(readObject(observation.payload.payload)?.payload) ?? {}) as JsonObject;
  return { eventType: recordedEventType(observation), timestamp: observation.timestamp, payload, metadata: { ...(readObject(payload.metadata) ?? {}), ...observation.metadata } as JsonObject };
}

/** Timeline mapper observations retain the entry kind, with domain events nested in their payload. */
function recordedEventType(observation: Observation): string {
  if (observation.type === "domain_event") return readString(observation.payload.eventType) ?? "";
  if (observation.type === "observation") return readString(observation.payload.observationType) ?? "";
  return observation.type;
}

function recordedEventPayload(observation: Observation): JsonObject {
  if (observation.type === "domain_event" || observation.type === "observation") {
    return (readObject(observation.payload.payload) ?? observation.payload) as JsonObject;
  }
  return observation.payload;
}

function readObject(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
