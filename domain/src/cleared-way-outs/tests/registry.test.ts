// t470: the ways out a client pressed are kept on this domain's server half under a random reference, one registry
// per FluxIQ instance. t1124: every one of them, whole, for as long as its Flow, and a failure to keep one is recorded.

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioDomainBuildState } from "fluxiq/automation";
import { createWebAutomationClearedWayOuts, webAutomationClearedWayOutsOf } from "..";
import { coreBuildStateOwner, coreBuildStateStore, countingBuildStateStore } from "../../runtime/llm-evidence/node-run/build-state/tests/core-store";

const wayOut = (n: number) => ({ url: `https://shop.test/${n}`, element: { tagName: "button", visibleText: "OK" } });

test("a kept way out is found by its reference, as a copy, and an unknown reference finds nothing", () => {
  const registry = createWebAutomationClearedWayOuts();
  const reference = registry.keep(wayOut(1));
  assert.match(reference, /^way-out\.[0-9a-f]{32}$/u);
  const found = registry.get(reference)!;
  assert.deepEqual(found, wayOut(1));
  found.element.visibleText = "changed";
  assert.deepEqual(registry.get(reference), wayOut(1));
  assert.equal(registry.get("way-out.unknown"), undefined);
  assert.notEqual(registry.keep(wayOut(1)), reference);
});

test("every way out this process kept is found, however many (t1124)", () => {
  const registry = createWebAutomationClearedWayOuts();
  const references = Array.from({ length: 600 }, (_, n) => registry.keep(wayOut(n)));
  assert.deepEqual(registry.get(references[0]!), wayOut(0));
  assert.deepEqual(registry.get(references[599]!), wayOut(599));
});

test("each owner has a registry of its own, the same one every time", () => {
  const one = {}, two = {};
  const reference = webAutomationClearedWayOutsOf(one).keep(wayOut(1));
  assert.deepEqual(webAutomationClearedWayOutsOf(one).get(reference), wayOut(1));
  assert.equal(webAutomationClearedWayOutsOf(two).get(reference), undefined);
});

// t728: a way out pressed for a Flow is kept with that Flow in Core's durable build state, so a restarted host still
// finds it for the Flow's trials and later runs.
const FLOW = { projectId: "project.social", flowId: "flow.requests" };

test("a way out kept for a Flow is found after a restart, for that Flow only, and none without one", async () => {
  const store = coreBuildStateStore();
  const before = createWebAutomationClearedWayOuts(() => store);
  const reference = before.keep(wayOut(1), FLOW);
  const unscoped = before.keep(wayOut(2));
  await before.settled();

  const after = createWebAutomationClearedWayOuts(() => store);
  assert.equal(after.get(reference), undefined);
  assert.deepEqual(await after.find(reference, FLOW), wayOut(1));
  assert.equal(await after.find(reference, { ...FLOW, flowId: "flow.other" }), undefined);
  assert.equal(await after.find(reference), undefined);
  assert.equal(await after.find(unscoped, FLOW), undefined);
});

test("a host restarted twice keeps every way out each host kept for the Flow, the first as well as the last (t1124)", async () => {
  const store = coreBuildStateStore();
  const first = createWebAutomationClearedWayOuts(() => store);
  const references = Array.from({ length: 200 }, (_, n) => first.keep(wayOut(n), FLOW));
  await first.settled();
  const second = createWebAutomationClearedWayOuts(() => store);
  references.push(...Array.from({ length: 200 }, (_, n) => second.keep(wayOut(200 + n), FLOW)));
  await second.settled();

  const third = createWebAutomationClearedWayOuts(() => store);
  for (const n of [0, 1, 150, 299, 399]) assert.deepEqual(await third.find(references[n]!, FLOW), wayOut(n), `way out ${n}`);
  assert.deepEqual(first.failed(FLOW), []);
  assert.deepEqual(second.failed(FLOW), []);
});

test("a way out of 1 MiB is kept whole for the Flow and found after a restart (t1124)", async () => {
  const store = coreBuildStateStore();
  const registry = createWebAutomationClearedWayOuts(() => store);
  const large = { url: "https://shop.test/large", element: { tagName: "button", visibleText: "x".repeat(1024 * 1024) } };
  const reference = registry.keep(large, FLOW);
  await registry.settled();
  assert.deepEqual(registry.failed(FLOW), []);
  assert.deepEqual(await createWebAutomationClearedWayOuts(() => store).find(reference, FLOW), large);
});

test("a write the store fails is recorded for its Flow with its reason, once, and this process still names the way out (t1124)", async () => {
  const full = (): Error => Object.assign(new Error("no space left on the device"), { code: "ENOSPC" });
  const failing: AutomationStudioDomainBuildState = { domainId: "web-automation", get: async () => undefined, put: async () => { throw full(); }, drop: async () => { throw full(); } };
  const registry = createWebAutomationClearedWayOuts(() => failing);
  const one = registry.keep(wayOut(1), FLOW);
  registry.keep(wayOut(2), FLOW);
  await registry.settled();
  assert.deepEqual(registry.get(one), wayOut(1));
  assert.deepEqual(registry.failed({ ...FLOW, flowId: "flow.other" }), []);
  assert.deepEqual(registry.failed(FLOW), [{ name: "web.cleared-way-outs", reason: "ENOSPC" }]);
  // Taken once: the record is cleared by whoever reports it.
  assert.deepEqual(registry.failed(FLOW), []);
});

test("a stored way out Core refuses to read names none, and the refusal is recorded (t1124)", async () => {
  const { AutomationStudioDomainBuildStateRefusal } = await import("fluxiq/automation");
  const refusing: AutomationStudioDomainBuildState = {
    domainId: "web-automation",
    get: async () => { throw new AutomationStudioDomainBuildStateRefusal("domain_build_state.document_invalid", "record"); },
    put: async () => undefined,
    drop: async () => false
  };
  const registry = createWebAutomationClearedWayOuts(() => refusing);
  assert.equal(await registry.find("way-out.0123456789abcdef0123456789abcdef", FLOW), undefined);
  assert.deepEqual(registry.failed(FLOW), [{ name: "web.cleared-way-outs", reason: "domain_build_state.document_invalid" }]);
});

test("a Flow's ways out stored as one list before t1124 are still found by their references", async () => {
  const store = coreBuildStateStore();
  const reference = "way-out.0123456789abcdef0123456789abcdef";
  await store.put(FLOW, "web.cleared-way-outs", [[reference, wayOut(9)], ["not-an-entry"]]);
  assert.deepEqual(await createWebAutomationClearedWayOuts(() => store).find(reference, FLOW), wayOut(9));
});

test("an owner carrying Core's store keeps its ways out there, for another owner over the same storage to find", async () => {
  const storage = coreBuildStateOwner();
  const reference = webAutomationClearedWayOutsOf(storage).keep(wayOut(7), FLOW);
  await webAutomationClearedWayOutsOf(storage).settled();
  const restarted = coreBuildStateOwner(storage.programs.automationStudio.domainBuildState);
  assert.deepEqual(await webAutomationClearedWayOutsOf(restarted).find(reference, FLOW), wayOut(7));
});

// t1125: a way out belongs to its Flow, not to the build that pressed it, so it outlives the build; this process lets
// its own copy go when Core ends the build and reads the Flow's record again when the way out is next named.
test("a way out outlives the build that pressed it: Core's end of the build lets this process's copy go, and the Flow's next lookup reads it back (t1125)", async () => {
  const owner = coreBuildStateOwner();
  const { store, reads } = countingBuildStateStore(coreBuildStateStore(owner));
  const registry = createWebAutomationClearedWayOuts(() => store);
  const build = { ...FLOW, buildId: "build.requests" };
  await owner.programs.automationStudio.domainBuildState.startBuild(build);
  const reference = registry.keep(wayOut(3), FLOW);
  const unscoped = registry.keep(wayOut(4));
  const otherFlow = registry.keep(wayOut(5), { ...FLOW, flowId: "flow.other" });
  await registry.settled();

  await owner.programs.automationStudio.domainBuildState.endBuild(build);
  await registry.ended(build);
  assert.equal(registry.get(reference), undefined, "this process no longer holds the build's Flow's way out");
  assert.deepEqual(await registry.find(reference, FLOW), wayOut(3), "the Flow's record outlived the build");
  assert.equal(reads.count, 1);
  // A way out with no Flow has no record to come back from, and one of another Flow is not this build's: both stay.
  assert.deepEqual(registry.get(unscoped), wayOut(4));
  assert.deepEqual(registry.get(otherFlow), wayOut(5));
});

test("a way out the Flow's record failed to keep stays in this process after its build ends, since nothing else holds it (t1125)", async () => {
  const failing: AutomationStudioDomainBuildState = { domainId: "web-automation", get: async () => undefined, put: async () => { throw Object.assign(new Error("full"), { code: "ENOSPC" }); }, drop: async () => false };
  const registry = createWebAutomationClearedWayOuts(() => failing);
  const reference = registry.keep(wayOut(6), FLOW);
  await registry.ended({ ...FLOW, buildId: "build.requests" });
  assert.deepEqual(registry.get(reference), wayOut(6));
  assert.deepEqual(await registry.find(reference, FLOW), wayOut(6));
});
