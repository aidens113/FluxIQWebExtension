// Offers sent to add-ons and not yet over. Each ends once: with an outcome, its deadline, a revoke,
// or the need being answered elsewhere. Ending one tells the add-on (`need_cancel`) when asked to.

import { ADD_ON_API_VERSION } from "./api-version";
import { ADD_ON_MESSAGES } from "./messages";
import { sendToAddOn } from "./send-to-add-on";
import type { NeedFinal, NeedKind } from "./need/index";

export type CancelWhy = "answered_elsewhere" | "deadline" | "cancelled" | "revoked";

type Offer = {
  offerId: string;
  needId: string;
  addOnId: string;
  kind: NeedKind;
  timer: ReturnType<typeof setTimeout>;
  done: (final: NeedFinal) => void;
};

const offers = new Map<string, Offer>();

function end(offer: Offer, final: NeedFinal, why?: CancelWhy): void {
  if (!offers.delete(offer.offerId)) return;
  clearTimeout(offer.timer);
  offer.done(final);
  if (why) {
    void sendToAddOn(offer.addOnId, { fluxiqAddOn: ADD_ON_API_VERSION, type: ADD_ON_MESSAGES.needCancel, offerId: offer.offerId, why });
  }
}

export const inFlightOffers = {
  /** Start tracking an offer; the promise settles when it ends. */
  track(init: { offerId: string; needId: string; addOnId: string; kind: NeedKind; deadlineMs: number }): Promise<NeedFinal> {
    return new Promise((done) => {
      const timer = setTimeout(() => {
        const offer = offers.get(init.offerId);
        if (offer) end(offer, { outcome: "declined", reason: "deadline" }, "deadline");
      }, init.deadlineMs);
      offers.set(init.offerId, { ...init, timer, done });
    });
  },
  get(offerId: string): { addOnId: string; kind: NeedKind } | undefined {
    const offer = offers.get(offerId);
    return offer ? { addOnId: offer.addOnId, kind: offer.kind } : undefined;
  },
  /** End one offer with an outcome the add-on reported. */
  settle(offerId: string, final: NeedFinal): void {
    const offer = offers.get(offerId);
    if (offer) end(offer, final);
  },
  /** A handed-off offer waits until the add-on's own time instead. */
  extend(offerId: string, untilMs: number): void {
    const offer = offers.get(offerId);
    if (!offer) return;
    clearTimeout(offer.timer);
    offer.timer = setTimeout(() => end(offer, { outcome: "declined", reason: "deadline" }, "deadline"), Math.max(0, untilMs - Date.now()));
  },
  /** End every offer the test selects, and tell its add-on why. */
  cancelWhere(selects: (offer: { addOnId: string; needId: string; kind: NeedKind }) => boolean, reason: "answered_elsewhere" | "cancelled" | "refused_by_guard", why: CancelWhy): void {
    for (const offer of [...offers.values()]) {
      if (selects(offer)) end(offer, { outcome: "declined", reason: why === "revoked" ? "cancelled" : reason }, why);
    }
  }
};
