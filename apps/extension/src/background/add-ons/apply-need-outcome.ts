// An add-on's outcome for an offer it holds, whether it came as the reply to the offer or later as
// its own message. The add-on must still be active and hold the capability for the need's kind.

import { capabilityForNeed } from "./capability-for-need";
import { inFlightOffers } from "./in-flight-offers";
import { refuse, type AddOnRefusal } from "./refusal";
import type { AddOnRecord } from "./record";
import type { AddOnNeedOutcome } from "./parse-add-on-message";

export function applyNeedOutcome(record: AddOnRecord, message: AddOnNeedOutcome): { ok: true } | AddOnRefusal {
  const offer = inFlightOffers.get(message.offerId);
  if (!offer || offer.addOnId !== record.addOnId) return refuse("unknown_offer");
  if (!record.granted.includes(capabilityForNeed(offer.kind))) return refuse("capability_not_granted");
  if (message.outcome === "resolved") {
    // A permission question is only ever answered by the person; an add-on is told, never asked.
    if (offer.kind === "permission") {
      inFlightOffers.settle(message.offerId, { outcome: "declined", reason: "refused_by_guard" });
      return refuse("resolved_not_allowed");
    }
    inFlightOffers.settle(message.offerId, { outcome: "resolved" });
  } else if (message.outcome === "declined") {
    inFlightOffers.settle(message.offerId, { outcome: "declined", reason: message.reason ?? "not_for_me" });
  } else if (message.untilMs !== undefined) {
    inFlightOffers.extend(message.offerId, message.untilMs);
  }
  return { ok: true };
}
