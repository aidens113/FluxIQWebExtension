// Project captured reads to neutral receipts, labelled presentation metadata
// and the token-bounded preview of the rows they return (`./row-preview.ts`,
// t1122), then screen what is shown. Arbitrary private graph keys and complete
// computational records are never recursively inspected here.
import type { JsonValue } from "fluxiq/core";
import type { WebLlmViewProjectionOptions } from "../../page-view";
import { webNodeReadProjection } from "./projection";
import { webNodeScreenedReadValue } from "./screened";

/** One read's payload, screened, or nothing when there is nothing to show. `allowance` bounds the rows it shows. */
export function webNodeReadResult(payload: JsonValue | undefined, allowance?: WebLlmViewProjectionOptions): JsonValue | undefined {
  if (payload === undefined || payload === null) return undefined;
  return webNodeScreenedReadValue(webNodeReadProjection(payload, allowance));
}
