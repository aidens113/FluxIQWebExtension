import type { AutomationNodePort } from "fluxiq/components/automation";

/** The verified private scalar row is hydrated before Core resolves this stable value port. */
export const WEB_AUTOMATION_EXTRACT_VALUE_PATH = "records.0.value";

/**
 * The output the single-value read hands its value on through (t646), so a
 * later step, or a part handing a value back, reads it as `$step.<label>.value`.
 *
 * Core copies the value at `resultPath` in the dispatched answer to
 * `outputs.value` after a successful dispatch (Core
 * `runtime/executor/node-execution/result-path-outputs.ts`), which is where the
 * run keeps it for `$node.<key>.value`. Before t646 the read declared only its
 * success and failure ports, so one value read off the page could not be handed
 * on at all: Core refused every binding to it (t594, t639).
 */
export const WEB_AUTOMATION_EXTRACT_VALUE_PORT: AutomationNodePort = {
  id: "value",
  label: "Value",
  valueType: "any",
  role: "data",
  resultPath: WEB_AUTOMATION_EXTRACT_VALUE_PATH
};
