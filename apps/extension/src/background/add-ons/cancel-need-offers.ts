import { inFlightOffers } from "./in-flight-offers";

/** The need was answered elsewhere (usually by the person) or cancelled: end every offer for it. */
export function cancelNeedOffers(needId: string, why: "answered_elsewhere" | "cancelled"): void {
  inFlightOffers.cancelWhere((offer) => offer.needId === needId, why, why);
}
