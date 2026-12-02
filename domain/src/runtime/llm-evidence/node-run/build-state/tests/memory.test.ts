// A build memory held here and written through to Core's store (`../memory.ts`,
// `../persistence.ts`, t728), keyed by the build Core frames the call with
// (`../build-key.ts`).

import assert from "node:assert/strict";
import test from "node:test";
import { AutomationStudioDomainBuildStateRefusal, runWithAutomationStudioEvidenceBuildScope, type AutomationStudioDomainBuildState } from "fluxiq/automation";
import { createWebNodeBuildMemory, createWebNodeBuildStatePersistence, webNodeBuildOf, type WebNodeBuildKey } from "..";
import { coreBuildStateStore } from "./core-store";

const FLOW = { projectId: "project.one", flowId: "flow.one" };
const BUILD: WebNodeBuildKey = { ...FLOW, buildId: "build.one", callScope: undefined };

/** A memory of a list of words, as each build memory is made. */
function words(store: ReturnType<typeof coreBuildStateStore>) {
  const persistence = createWebNodeBuildStatePersistence(() => store);
  const memory = createWebNodeBuildMemory<string[]>({
    name: "test.words",
    bound: 2,
    encode: (held) => [...held],
    decode: (stored) => (Array.isArray(stored) ? stored.filter((word): word is string => typeof word === "string") : undefined),
    persistence
  });
  return { memory, persistence };
}

test("the build is the one Core frames the call with, its opening only where Core marks one, and none outside a frame", () => {
  assert.deepEqual(webNodeBuildOf(FLOW), { build: { ...FLOW, buildId: undefined, callScope: undefined }, opening: undefined, coreMove: false });
  const framed = runWithAutomationStudioEvidenceBuildScope({ ...FLOW, buildId: "build.one", callScope: "brief-3", opening: "fresh" }, () => webNodeBuildOf(FLOW));
  assert.deepEqual(framed, { build: { ...FLOW, buildId: "build.one", callScope: "brief-3" }, opening: "fresh", coreMove: false });
  // A move Core makes itself is framed so (t743), and only then.
  const moved = runWithAutomationStudioEvidenceBuildScope({ ...FLOW, buildId: "build.one", move: "core" }, () => webNodeBuildOf(FLOW));
  assert.deepEqual(moved, { build: { ...FLOW, buildId: "build.one", callScope: undefined }, opening: undefined, coreMove: true });
  // A frame for another Flow is not this call's.
  const other = runWithAutomationStudioEvidenceBuildScope({ ...FLOW, flowId: "flow.two", buildId: "build.two", move: "core" }, () => webNodeBuildOf(FLOW));
  assert.deepEqual(other.build.buildId, undefined);
  assert.equal(other.coreMove, false);
});

test("a memory written in one process is read back by the next over the same store, and a fresh forget drops it there too", async () => {
  const store = coreBuildStateStore();
  const first = words(store);
  first.memory.entry(BUILD, () => []).push("napkins");
  first.memory.saved(BUILD);
  await first.persistence.settled();

  // A restarted host: nothing held, until the build's first call restores it.
  const second = words(store);
  assert.equal(second.memory.get(BUILD), undefined);
  await second.memory.restore(BUILD);
  assert.deepEqual(second.memory.get(BUILD), ["napkins"]);

  second.memory.forget(BUILD);
  await second.persistence.settled();
  assert.equal(await store.get({ ...FLOW, buildId: "build.one" }, "test.words"), undefined);
  const third = words(store);
  await third.memory.restore(BUILD);
  assert.equal(third.memory.get(BUILD), undefined);
});

test("briefs run side by side keep apart, and a call outside every build keeps nothing durable", async () => {
  const store = coreBuildStateStore();
  const first = words(store);
  const brief: WebNodeBuildKey = { ...BUILD, callScope: "brief-6" };
  const unbuilt: WebNodeBuildKey = { ...BUILD, buildId: undefined };
  for (const [build, word] of [[BUILD, "build"], [brief, "brief"], [unbuilt, "unbuilt"]] as const) {
    first.memory.entry(build, () => []).push(word);
    first.memory.saved(build);
  }
  await first.persistence.settled();

  const second = words(store);
  for (const build of [BUILD, brief, unbuilt]) await second.memory.restore(build);
  assert.deepEqual(second.memory.get(BUILD), ["build"]);
  assert.deepEqual(second.memory.get(brief), ["brief"]);
  assert.equal(second.memory.get(unbuilt), undefined);
});

test("writes go out in order and the last one stands, and a memory of 1 MiB is stored whole and read back after a restart (t1124)", async () => {
  const store = coreBuildStateStore();
  const first = words(store);
  const held = first.memory.entry(BUILD, () => []);
  for (const word of ["one", "two", "three"]) {
    held.push(word);
    first.memory.saved(BUILD);
  }
  await first.persistence.settled();
  assert.deepEqual(await store.get({ ...FLOW, buildId: "build.one" }, "test.words"), ["one", "two", "three"]);

  // Far past the 64 KiB Core refused before t1124.
  held.push("x".repeat(1024 * 1024));
  first.memory.saved(BUILD);
  await first.persistence.settled();
  assert.deepEqual(first.persistence.failed(BUILD), []);
  const restarted = words(store);
  await restarted.memory.restore(BUILD);
  assert.deepEqual(restarted.memory.get(BUILD), ["one", "two", "three", "x".repeat(1024 * 1024)]);
});

/** A store whose every write fails as `failure` does, and whose reads find nothing. */
function failingStore(failure: () => Error): AutomationStudioDomainBuildState {
  return { domainId: "web-automation", get: async () => undefined, put: async () => { throw failure(); }, drop: async () => { throw failure(); } };
}

test("a write that fails is recorded for its build with its reason, and this process's memory still answers (t1124)", async () => {
  const disk = Object.assign(new Error("the disk is full"), { code: "ENOSPC" });
  const first = words(failingStore(() => disk));
  first.memory.entry(BUILD, () => []).push("kept here");
  first.memory.saved(BUILD);
  await first.persistence.settled();
  assert.deepEqual(first.persistence.failed(BUILD), [{ name: "test.words", reason: "ENOSPC" }]);
  // Said once: the record is taken by whoever reports it.
  assert.deepEqual(first.persistence.failed(BUILD), []);
  assert.deepEqual(first.memory.get(BUILD), ["kept here"]);

  // A failure with no code of its own is named by its kind; a forget that fails is recorded as a write is.
  const plain = words(failingStore(() => new TypeError("no")));
  plain.memory.entry(BUILD, () => []).push("a");
  plain.memory.forget(BUILD);
  await plain.persistence.settled();
  assert.deepEqual(plain.persistence.failed(BUILD), [{ name: "test.words", reason: "TypeError" }]);
});

test("a key Core refuses is recorded with Core's code, for that build alone (t1124)", async () => {
  const store = coreBuildStateStore();
  const persistence = createWebNodeBuildStatePersistence(() => store);
  // A memory name Core's key format refuses.
  persistence.write(BUILD, "not a key", () => 1);
  persistence.write({ ...BUILD, buildId: "build.two" }, "test.fine", () => 2);
  await persistence.settled();
  assert.deepEqual(persistence.failed({ ...BUILD, buildId: "build.two" }), []);
  assert.deepEqual(persistence.failed({ ...BUILD, callScope: "brief-2" }), [{ name: "not a key", reason: "domain_build_state.key_invalid" }]);
  assert.equal(await store.get({ ...FLOW, buildId: "build.two" }, "test.fine"), 2);
});

test("a stored copy Core refuses to read is none to restore, and is recorded (t1124)", async () => {
  const refusing: AutomationStudioDomainBuildState = {
    domainId: "web-automation",
    get: async () => { throw new AutomationStudioDomainBuildStateRefusal("domain_build_state.document_invalid", "record"); },
    put: async () => undefined,
    drop: async () => false
  };
  const { memory, persistence } = words(refusing);
  await memory.restore(BUILD);
  assert.equal(memory.get(BUILD), undefined);
  assert.deepEqual(persistence.failed(BUILD), [{ name: "test.words", reason: "domain_build_state.document_invalid" }]);
});

test("a build let go past the bound in this process is read back from the store when it calls again", async () => {
  const store = coreBuildStateStore();
  const { memory, persistence } = words(store);
  const builds = ["build.a", "build.b", "build.c"].map((buildId): WebNodeBuildKey => ({ ...FLOW, buildId, callScope: undefined }));
  for (const build of builds) {
    memory.entry(build, () => []).push(build.buildId!);
    memory.saved(build);
  }
  await persistence.settled();
  // Bound 2: the first build is no longer held here.
  assert.equal(memory.get(builds[0]!), undefined);
  await memory.restore(builds[0]!);
  assert.deepEqual(memory.get(builds[0]!), ["build.a"]);
});
