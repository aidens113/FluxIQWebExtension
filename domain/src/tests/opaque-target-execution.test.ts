// What the web domain resolves a one-element repair to must stay a target Core carries and the domain can
// read back as an element. Core's runtime patch execution (the rerun that wrote the repaired target into
// a node) left with its recovery exploration in t1114, so the round trip through Core is no longer under
// test here; what the domain owns still is: the resolved target passes Core's own target-shape guard,
// normalizes to a real element, and identifies it by fingerprint.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAutomationStudioRuntimeTargetOverrideTarget } from "fluxiq/automation";
import { normalizeWebElementTarget, validateWebElementTarget } from "../target-normalization";
import { createWebElementMatcher } from "../element-fingerprint";

/** What the web domain resolves a one-element repair to, verbatim. */
const DOMAIN_RESOLVED_TARGET = {
    handles: { element: "target.3" },
    handleResolution: "named",
    tagName: "button",
    accessibleName: "Place order",
    visibleText: "Place order",
    selector: "#place-order-v2",
    metadata: { browserFrameId: 3, formId: "checkout" }
} as const;

describe("Automation Studio opaque repair target, as the domain resolves it", () => {
    it("is a target Core carries and the domain still reads as an element", () => {
        // Core will carry it: bounded handles, JSON, small.
        assert.equal(isAutomationStudioRuntimeTargetOverrideTarget(DOMAIN_RESOLVED_TARGET), true);
        const written: unknown = { ...DOMAIN_RESOLVED_TARGET, handles: { ...DOMAIN_RESOLVED_TARGET.handles }, metadata: { ...DOMAIN_RESOLVED_TARGET.metadata } };
        // And it is still a target, rather than only looking like one: the actual web normalizer reads it.
        const normalized = normalizeWebElementTarget(written, { source: "runtime" });
        assert.notEqual(normalized, null, "the resolved target is no longer readable as an element");
        assert.deepEqual(validateWebElementTarget(normalized!).issues.filter((issue) => issue.severity === "error"), []);
        assertTargetFields(normalized!.fingerprint, {
            tagName: "button",
            accessibleName: "Place order",
            visibleText: "Place order",
            selector: "#place-order-v2"
        });
        // The handles ride along without Core ascribing meaning to them, which is
        // the whole point: they are how the domain gets back to what it resolved.
        assert.deepEqual((written as Record<string, unknown>).handles, { element: "target.3" });
    });
    it("would have caught a repair that applied, reported success, and pointed at nothing", () => {
        // The negative that makes the row above worth having. A target carrying only
        // its handles is perfectly valid to Core -- it is carried -- and it identifies
        // no element at all. Nothing but this check stands between that and a green run.
        assert.equal(isAutomationStudioRuntimeTargetOverrideTarget({ handles: { element: "target.3" } }), true);
        assert.equal(normalizeWebElementTarget({ handles: { element: "target.3" } }, { source: "runtime" }), null);
    });
    it("identifies the repaired element by its fingerprint, with the selector as one signal among many", () => {
        const fingerprint = normalizeWebElementTarget({ ...DOMAIN_RESOLVED_TARGET }, { source: "runtime" })!.fingerprint;
        const matcher = createWebElementMatcher();
        const wanted = { candidateId: "wanted", tagName: "button", accessibleName: "Place order", visibleText: "Place order", selector: "#place-order-v2" };
        const decoy = { candidateId: "decoy", tagName: "button", accessibleName: "Cancel order", visibleText: "Cancel order", selector: "#cancel-order" };
        assert.equal(matcher.bestCandidate(fingerprint, [decoy, wanted])?.candidateId, "wanted");
        // The page renumbers its DOM and every selector changes. A repair whose
        // identity was the selector would now be pointing at nothing, or worse at
        // the decoy; this one still lands, because the name, the text and the tag
        // outweigh the selector in the actual web matcher's calibrated weights.
        const movedWanted = { ...wanted, selector: "#checkout-submit-7f31a" };
        const movedDecoy = { ...decoy, selector: "#place-order-v2" };
        assert.equal(matcher.bestCandidate(fingerprint, [movedDecoy, movedWanted])?.candidateId, "wanted");
    });
});

function assertTargetFields(actual: unknown, expected: Record<string, unknown>): void {
  assert.notEqual(actual, null);
  assert.equal(typeof actual, "object");
  const values = Object.fromEntries(Object.keys(expected).map(key => [key, (actual as Record<string, unknown>)[key]]));
  assert.deepEqual(values, expected);
}
