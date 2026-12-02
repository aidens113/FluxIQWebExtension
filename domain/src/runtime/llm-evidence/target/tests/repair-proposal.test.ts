// A repair of a web action, answered by this domain's validator for the failed action as Core reports it.
// Core's own proposal step (the one that kept or dropped a proposal around this answer, and refused
// failure classes a different target cannot fix before asking the domain) left with its recovery
// exploration in t1114; what stays here is what the domain answers: a refused repair carries a reason a
// reader can match on, and an accepted one resolves to the fingerprint the domain found. The recorded case
// is the live repair lane's: Core names the failed action by the output its policy node dispatches.

import assert from "node:assert/strict";
import test from "node:test";
import { validateWebRuntimeTargetOverrideEvidence } from "../..";
import { sanitizeWebLlmSnapshotWithBindings } from "../../sanitize";
import type { WebTargetCheckFailedAction } from "../../runtime-contract";
import type { AutomationStudioRuntimeTargetOverrideTarget } from "fluxiq/automation";

const target = (handles: Record<string, string>): AutomationStudioRuntimeTargetOverrideTarget => ({ handles });
const NOT_REPAIRABLE = { status: "absent", reason: "action_not_repairable" } as const;

/** A form: a text field, a dropdown and one button. */
const formBinding = (): ReturnType<typeof sanitizeWebLlmSnapshotWithBindings> => sanitizeWebLlmSnapshotWithBindings({
  url: "https://example.test/form",
  interactiveElements: [
    { tagName: "textarea", selector: "#name", name: "Name" },
    { tagName: "select", selector: "#plan", name: "Plan", options: [{ value: "team", label: "Team" }] },
    { tagName: "button", selector: "#unique", name: "Unique" },
  ],
});

/** A catalogue: a list row and a price inside it -- what a list extraction's repair used to name. */
const catalogueBinding = (): ReturnType<typeof sanitizeWebLlmSnapshotWithBindings> => sanitizeWebLlmSnapshotWithBindings({
  url: "https://example.test/catalogue",
  interactiveElements: [
    { tagName: "a", selector: ".row:nth-child(1)", name: "Widget", context: { listPosition: { index: 1, total: 2 } } },
    { tagName: "span", selector: ".row:nth-child(1) .price", name: "10.00" },
  ],
});

const UNIQUE_BUTTON = { tagName: "button", accessibleName: "Unique" };

// A recorded action as a recording writes it: Core's generic policy node, which names the web output it
// dispatches and holds what it addressed.
const recordedAction = (nodeId: string, outputId: string): WebTargetCheckFailedAction => ({
  nodeId, definitionId: "builtin.policy.action", outputId, recordedTarget: { element: UNIQUE_BUTTON }
});

/** A created node, which holds its target the way a bootstrap wrote it. */
const createdAction = (nodeId: string, definitionId: string): WebTargetCheckFailedAction => ({
  nodeId, definitionId, recordedTarget: { element: UNIQUE_BUTTON }
});

const answer = (binding: ReturnType<typeof sanitizeWebLlmSnapshotWithBindings>, failedAction: WebTargetCheckFailedAction, proposed: AutomationStudioRuntimeTargetOverrideTarget) =>
  validateWebRuntimeTargetOverrideEvidence(binding.evidence, proposed, failedAction, binding.selectors);

test("a list extraction repair is refused, with the reason a reader can match on", () => {
  const proposed = target({ item: "t1", "field.price": "t2" });
  assert.deepEqual(answer(catalogueBinding(), createdAction("rows", "web.output.dom-extract_list"), proposed), NOT_REPAIRABLE);
  // A recorded extraction, named only by the output Core reads off the node, the same.
  assert.deepEqual(answer(catalogueBinding(), recordedAction("rows", "web.dom.extract_list"), proposed), NOT_REPAIRABLE);
});

test("a recorded click repair resolves, from the output the recording dispatches", () => {
  const result = answer(formBinding(), recordedAction("save", "web.dom.click"), target({ element: "t3" }));
  assert.equal(result.status, "resolved");
  assert.deepEqual(result.status === "resolved" ? result.target : undefined, {
    handles: { element: "t3" },
    handleResolution: "named",
    tagName: "button",
    accessibleName: "Unique",
    selector: "#unique",
  });
});

test("a created click repair resolves, carrying the flat fingerprint the domain resolved", () => {
  const result = answer(formBinding(), createdAction("submit", "web.output.dom-click"), target({ element: "t3" }));
  assert.equal(result.status, "resolved");
  assert.deepEqual(result.status === "resolved" ? result.target : undefined, {
    handles: { element: "t3" },
    handleResolution: "named",
    tagName: "button",
    accessibleName: "Unique",
    selector: "#unique",
  });
});

// The domain's own refusal: a control the model was shown, that a click can use, and that is not the one
// the step acted on. Before this the proposal was saved and the run recorded a repair.
test("a repair naming another control is refused, and says which case it was", () => {
  assert.deepEqual(answer(formBinding(), recordedAction("save", "web.dom.click"), target({ element: "t1" })), { status: "absent", reason: "target_not_equivalent" });
});
