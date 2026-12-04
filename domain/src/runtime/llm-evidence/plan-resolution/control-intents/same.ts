import type { WebPlanControlIntent } from "./intent";

/** Missing and classified are different observations; a known disagreement cannot fall back to omission. */
export function sameWebPlanControlIntent(left: WebPlanControlIntent | undefined, right: WebPlanControlIntent | undefined): boolean {
  return left?.intent === right?.intent
    && (left?.intent === "accept" && left.responseOnly === true) === (right?.intent === "accept" && right.responseOnly === true);
}
