// Offers a need to the person's active add-ons, in their order, and answers with how it ended. For the
// Core client level (not wired yet): Core's chain offers a need, this returns the handler's last word.

import { ADD_ON_API_VERSION } from "./api-version";
import { ADD_ON_MESSAGES } from "./messages";
import { addOnStorage } from "./storage";
import { applyNeedOutcome } from "./apply-need-outcome";
import { capabilityForNeed } from "./capability-for-need";
import { inFlightOffers } from "./in-flight-offers";
import { parseAddOnMessage } from "./parse-add-on-message";
import { sendToAddOn } from "./send-to-add-on";
import type { AddOnNeed, NeedFinal } from "./need/index";
import type { AddOnRecord } from "./record";

async function offerTo(record: AddOnRecord, need: AddOnNeed): Promise<NeedFinal> {
  const offerId = crypto.randomUUID();
  const ended = inFlightOffers.track({ offerId, needId: need.needId, addOnId: record.addOnId, kind: need.kind, deadlineMs: record.deadlineMs });
  void sendToAddOn(record.addOnId, {
    fluxiqAddOn: ADD_ON_API_VERSION,
    type: ADD_ON_MESSAGES.needOffer,
    offerId,
    untilMs: Date.now() + record.deadlineMs,
    tabId: need.tabId,
    need: { needId: need.needId, kind: need.kind, where: need.where, stepLabel: need.stepLabel }
  }).then((sent) => {
    if (!sent.delivered) {
      inFlightOffers.settle(offerId, { outcome: "declined", reason: "lost_reply" });
      return;
    }
    // The add-on may answer in the reply itself; otherwise it answers later with its own message.
    const reply = parseAddOnMessage(sent.reply);
    if ("ok" in reply || reply.type !== ADD_ON_MESSAGES.needOutcome) return;
    applyNeedOutcome(record, { ...reply, offerId });
  });
  return ended;
}

export async function offerNeed(need: AddOnNeed): Promise<NeedFinal> {
  const capability = capabilityForNeed(need.kind);
  const eligible = (await addOnStorage.read())
    .filter((r) => r.status === "active" && r.granted.includes(capability))
    .sort((a, b) => a.order - b.order || a.firstSeenAt - b.firstSeenAt);
  let last: NeedFinal = { outcome: "declined", reason: "not_for_me" };
  for (const record of eligible) {
    last = await offerTo(record, need);
    if (last.outcome === "resolved") return last;
  }
  return last;
}
