// The sample notifier's behaviour, with the browser calls passed in so it can run anywhere. It says
// hello, shows a notification for every offer, and replies `declined: relayed`: the person was told
// elsewhere and still answers in FluxIQ, so the chain moves on to them.

import { ADD_ON_API_VERSION } from "../api-version";
import { ADD_ON_MESSAGES } from "../messages";
import { ADD_ON_CAPABILITIES } from "../capability";

export type SampleAddOnOptions = {
  /** Shows a desktop notification (`chrome.notifications.create`). */
  notify: (title: string, message: string) => void;
  /** How long the add-on needs to answer an offer. */
  deadlineMs: number;
};

export function createSampleAddOn(options: SampleAddOnOptions) {
  return {
    /** Send this to FluxIQ's extension id when the add-on starts. */
    hello() {
      return {
        fluxiqAddOn: ADD_ON_API_VERSION,
        type: ADD_ON_MESSAGES.hello,
        apiVersion: ADD_ON_API_VERSION,
        name: "FluxIQ Need Notifier",
        version: "1.0.0",
        publisher: "FluxIQ",
        capabilities: [...ADD_ON_CAPABILITIES],
        deadlineMs: options.deadlineMs
      };
    },
    /** Return this as the reply to an offer. */
    onMessage(message: { type?: unknown; offerId?: unknown; need?: { kind?: unknown; where?: unknown } }) {
      if (message.type !== ADD_ON_MESSAGES.needOffer || typeof message.offerId !== "string") return undefined;
      const where = typeof message.need?.where === "string" ? ` on ${message.need.where}` : "";
      options.notify("FluxIQ needs you", `FluxIQ is waiting for you${where}. Open FluxIQ to continue.`);
      return { fluxiqAddOn: ADD_ON_API_VERSION, type: ADD_ON_MESSAGES.needOutcome, offerId: message.offerId, outcome: "declined", reason: "relayed" };
    }
  };
}
