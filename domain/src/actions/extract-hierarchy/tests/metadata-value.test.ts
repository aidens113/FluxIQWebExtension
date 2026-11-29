import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationHierarchyMetadataValue } from "../index";

test("unreadable metadata fails explicitly without exposing its error text", () => {
  const unreadable = Object.defineProperty({}, "format", { get: () => { throw new Error("private metadata sentinel"); } });
  assert.throws(() => webAutomationHierarchyMetadataValue(unreadable), { message: "source.hierarchy_metadata_unreadable" });
});

test("coverage explicitly separates loaded roots, closed-shadow uncertainty and known gaps", () => {
  const value = { format: "web.hierarchy.v1", rootId: 0, occurrence: { id: "read:0", ordinal: 0, readId: "read", sourceId: "source", capturedAt: 1 }, coverage: { scope: "loaded_roots", closedShadow: "not_observable", issues: ["source.frame_unavailable"], exclusions: { count: 1, reasons: ["source.policy_excluded"] } } };
  assert.deepEqual(webAutomationHierarchyMetadataValue(value), value);
  for (const invalid of [{ ...value, format: "unknown" }, { ...value, rootId: 1 }, { ...value, coverage: { ...value.coverage, scope: "all_site_pages" } }, { ...value, coverage: { ...value.coverage, issues: new Array(2) } }, { ...value, occurrence: { ...value.occurrence, capturedAt: Number.NaN } }]) assert.equal(webAutomationHierarchyMetadataValue(invalid), undefined);
});
