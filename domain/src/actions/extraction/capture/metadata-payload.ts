import type { JsonObject } from "fluxiq/core";

/** Preserve captured metadata and private descriptors while removing obsolete raw row/value hints. */
export function webAutomationReadMetadataPayload(payload: JsonObject): JsonObject {
  const descriptors = Object.getOwnPropertyDescriptors(payload);
  const extraction = descriptors.extraction?.value;
  if (record(extraction)) {
    const summary = Object.getOwnPropertyDescriptors(extraction);
    for (const key of ["rejectedSamples", "rejectedSamplesAlone", "rejectedMarks", "rejectedObservations"]) delete summary[key];
    const conditions = summary.conditions?.value;
    if (record(conditions)) {
      const counts = Object.getOwnPropertyDescriptors(conditions);
      delete counts.keptValues;
      summary.conditions = valueDescriptor(summary.conditions!, Object.defineProperties({}, counts));
    }
    descriptors.extraction = valueDescriptor(descriptors.extraction!, Object.defineProperties({}, summary));
  }
  return Object.defineProperties({}, descriptors) as JsonObject;
}

function valueDescriptor(original: PropertyDescriptor, value: object): PropertyDescriptor {
  return { value, enumerable: original.enumerable ?? false, configurable: original.configurable ?? false, writable: original.writable ?? false };
}

function record(value: unknown): value is JsonObject { return typeof value === "object" && value !== null && !Array.isArray(value); }
