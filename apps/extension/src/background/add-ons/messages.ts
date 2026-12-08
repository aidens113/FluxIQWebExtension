// Every message type of the add-on API. All carry `fluxiqAddOn: 1` (the envelope) and a `type`.

export const ADD_ON_MESSAGES = {
  /** add-on -> FluxIQ: introduce itself and ask for capabilities. */
  hello: "fluxiq.addon.hello",
  /** add-on -> FluxIQ: its outcome for an offer it holds. */
  needOutcome: "fluxiq.addon.need_outcome",
  /** FluxIQ -> add-on: a need to take. */
  needOffer: "fluxiq.addon.need_offer",
  /** FluxIQ -> add-on: an offer is over. */
  needCancel: "fluxiq.addon.need_cancel"
} as const;
