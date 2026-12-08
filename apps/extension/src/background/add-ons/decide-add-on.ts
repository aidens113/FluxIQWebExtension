// The person's decision on an add-on. Accepted only from the extension's own control page, so no web
// page and no add-on can approve itself.

import { ADD_ON_CAPABILITIES, type AddOnCapability } from "./capability";
import { capabilityForNeed } from "./capability-for-need";
import { isControlPage } from "../control-page";
import { addOnStorage } from "./storage";
import { inFlightOffers } from "./in-flight-offers";
import { refuse, type AddOnRefusal } from "./refusal";
import type { AddOnRecord } from "./record";

export type AddOnDecision =
  | { action: "grant"; addOnId: string; capabilities: AddOnCapability[] }
  | { action: "revoke"; addOnId: string };

export async function decideAddOn(sender: chrome.runtime.MessageSender, decision: AddOnDecision): Promise<{ ok: true; record: AddOnRecord } | AddOnRefusal> {
  if (!isControlPage(sender)) return refuse("not_control_page");
  const outcome = await addOnStorage.update((records) => {
    const record = records.find((r) => r.addOnId === decision.addOnId);
    if (!record) return refuse("invalid_decision");
    if (decision.action === "revoke") {
      record.status = "revoked";
      record.granted = [];
    } else {
      const wanted = decision.capabilities;
      const valid = wanted.length > 0 && wanted.every((c) => (ADD_ON_CAPABILITIES as readonly unknown[]).includes(c) && record.requested.includes(c));
      if (!valid) return refuse("invalid_decision");
      record.status = "active";
      record.granted = [...new Set(wanted)];
    }
    record.decidedAt = Date.now();
    return { ok: true as const, record: { ...record } };
  });
  if (outcome.ok) {
    // Offers that rest on a capability the add-on no longer holds end now, and the add-on is told.
    const { addOnId, granted } = outcome.record;
    inFlightOffers.cancelWhere(
      (offer) => offer.addOnId === addOnId && !granted.includes(capabilityForNeed(offer.kind)),
      "cancelled",
      "revoked"
    );
  }
  return outcome;
}
