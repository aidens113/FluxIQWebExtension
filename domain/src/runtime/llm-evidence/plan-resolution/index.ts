// Resolving the opaque handles a model wrote into a plan node: the target
// handles its packets showed it (`target-packets.ts` remembers them per Flow
// and page) and the extraction handles the detection tool issued, into the
// selectors and `extractList` requests the node runs with
// (`resolve-plan-node.ts`, with the extraction node's list in
// `extraction/slot.ts`, its columns in `extraction/columns.ts` and the
// conditions that say which items are records in `extraction/conditions.ts`),
// and the Next page step's `nextPage` naming that list (`next-page-slot.ts`).

export {
  resolveWebPlanNode,
  resolveWebPlanNodeParameters,
  WEB_PLAN_HANDLE_ISSUE_CODES,
  type WebPlanHandleIssue,
  type WebPlanHandleIssueCode,
  type WebPlanHandleStores,
  type WebPlanHandleView,
  type WebPlanNodeOutcome,
  type WebPlanNodeResolution,
  type WebPlanNodeResolutionInput
} from "./resolve-plan-node";
// How an extraction step's `where` clause is read into the conditions it runs.
export { keptWebExtractionConditions, type WebExtractionConditionColumns, type WebExtractionConditions } from "./extraction";
// What a saved read holds of its list, so it needs no handle in memory (t869).
export { webPlanWithExtractionBinding } from "./extraction";
// Whether a saved read's list stands on the page it read (t1022).
export { webPlanListReadElsewhere, type WebPlanListReadElsewhere } from "./extraction";
// The first target handle a node call's parameters name: the control the call acts on.
export { webPlanFirstTargetHandle } from "./first-target-handle";
// The key a step's argument carries its row under, declared to Core (`rowContextKeys`).
export { WEB_LLM_ROW_CONTEXT_KEYS } from "./row-context-keys";
// What a step says its own action would lastingly do, and Core's answer.
export {
  WEB_PLAN_STEP_ISSUE_CODES,
  webPlanStepMustDeclare,
  webPlanStepPermission,
  type WebPlanStepIssueCode,
  type WebPlanStepPermission
} from "./step-permission";
// A bound value Core's executor resolves when the Flow runs, passed untouched.
export { isWebPlanStateBinding } from "./state-binding";
export {
  createWebLlmTargetPackets,
  type WebLlmTargetPackets,
  type WebLlmTargetReach,
  type WebLlmTargetResolution,
  type WebLlmTargetScope
} from "./target-packets";
// One packet's handles alone, for a step a repair wrote from it (t429).
export { webLlmPacketTargets } from "./packet-targets";
// The handles a result printed, and whether it carries the page view whose element lines alone print them (t1120).
export { webLlmPrintedTargetHandles, webLlmResultCarriesPageView } from "./printed";
// What one Flow's exploration was shown, kept after it moved on, for a candidate submission (t358).
export { createWebLlmViewHistory, type WebLlmTargetView, type WebLlmViewHistory } from "./view-history";
