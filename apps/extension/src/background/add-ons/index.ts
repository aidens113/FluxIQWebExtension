// The published add-on messaging API's extension side. Companion extensions reach FluxIQ through
// `chrome.runtime.onMessageExternal` only; remote code loading is never part of it.
export { ADD_ON_API_VERSION } from "./api-version";
export { ADD_ON_CAPABILITIES, type AddOnCapability } from "./capability";
export { ADD_ON_MESSAGES } from "./messages";
export type { AddOnErrorCode } from "./error-code";
export type { AddOnRecord, AddOnStatus } from "./record";
export type { AddOnNeed, NeedDeclineReason, NeedFinal, NeedKind } from "./need/index";
export { addOnStorage } from "./storage";
export { handleAddOnMessage } from "./handle-add-on-message";
export { decideAddOn, type AddOnDecision } from "./decide-add-on";
export { offerNeed } from "./offer-need";
export { cancelNeedOffers } from "./cancel-need-offers";
