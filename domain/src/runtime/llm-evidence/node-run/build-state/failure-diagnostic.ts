// The build memories a call's writes failed to keep, said on that call's
// diagnostic (t1124), which Core records on the call's row of the run
// (`fluxiq` `runtime/llm/evidence-loop/call-record.ts`). Never shown to the
// model: it is the run's record, for whoever reads the run.
//
// Core takes a diagnostic of at most 16 members, each a code or a list of
// codes (`[A-Za-z0-9_.:-]`, 1 to 128 characters), and drops one that is not --
// the call's own refusal diagnostic with it. So the two members here are lists
// of codes, a name spelled outside that alphabet is spelled inside it, and a
// call whose writes were all kept gets no member at all.

import type { JsonObject } from "fluxiq/core";
import type { WebNodeBuildStateFailure } from "./persistence";

const CODE = /^[A-Za-z0-9_.:-]{1,128}$/u;

/** `diagnostic` with `failures` said on it: which memories were not kept (`buildStateUnsaved`) and why (`buildStateReasons`, the same order). */
export function webNodeBuildStateDiagnostic(diagnostic: JsonObject | undefined, failures: readonly WebNodeBuildStateFailure[]): JsonObject | undefined {
  if (failures.length === 0) return diagnostic;
  return {
    ...diagnostic,
    buildStateUnsaved: failures.map((failure) => spelled(failure.name)),
    buildStateReasons: failures.map((failure) => spelled(failure.reason))
  };
}

function spelled(text: string): string {
  if (CODE.test(text)) return text;
  const inside = text.replace(/[^A-Za-z0-9_.:-]/gu, "_").slice(0, 128);
  return inside.length > 0 ? inside : "unspelled";
}
