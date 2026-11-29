import assert from "node:assert/strict";
import test from "node:test";
import { captureWebElementHierarchy } from "../index";
import { hierarchyDom } from "./dom";
import { captureOptions } from "./options";
import { CaptureWriter } from "./writer";

test("a DOM mutation across acknowledgements fails the capture and retains explicitly failed parts", async () => {
  const dom = hierarchyDom();
  const root = dom.element("section");
  dom.text("long value ".repeat(1_000), root);
  const writer = new CaptureWriter();
  writer.onAppend = (chunk) => { if (chunk.sequence === 0) root.setAttribute("data-changed", "new source"); };
  const receipt = await captureWebElementHierarchy({ ...captureOptions([dom.root(root)], writer), chunkBytes: 256 });
  assert.equal(receipt.state, "failed");
  assert.deepEqual(receipt.issues, ["source.changed"]);
  assert.equal(writer.finishes, 0);
  assert.equal(writer.chunks.length, 1);
});

test("property-only live-state mutation is detected by final readback without retaining control values", async () => {
  const dom = hierarchyDom();
  const root = dom.element("section");
  const input = dom.element("input", {}, root);
  input.value = "before";
  dom.text("large tail ".repeat(1_000), root);
  const writer = new CaptureWriter();
  writer.onAppend = (chunk) => { if (chunk.sequence === 1) input.value = "after"; };
  const receipt = await captureWebElementHierarchy({ ...captureOptions([dom.root(root)], writer), chunkBytes: 512 });
  assert.equal(receipt.state, "failed");
  assert.deepEqual(receipt.issues, ["source.changed"]);
  assert.equal(writer.finishes, 0);
});

test("assigned nodes are observed before an async begin and unrelated outside mutations do not poison a root", async () => {
  const dom = hierarchyDom();
  const outside = dom.element("div");
  const light = dom.element("span", {}, outside);
  const text = dom.text("assigned", light);
  const host = dom.element("custom-host");
  const shadow = host.attachShadow();
  const slot = dom.element("slot", {}, shadow);
  slot.assign(light);
  const changed = new CaptureWriter();
  const begin = changed.begin.bind(changed);
  changed.begin = async () => { const ref = await begin();
    text.setText("changed during begin");
    return ref; };
  const refused = await captureWebElementHierarchy(captureOptions([dom.root(slot)], changed));
  assert.equal(refused.state, "failed");
  assert.deepEqual(refused.issues, ["source.changed"]);
  assert.equal(changed.chunks.length, 0);
  const root = dom.element("section");
  dom.text("safe ".repeat(500), root);
  const writer = new CaptureWriter();
  writer.onAppend = (chunk) => { if (chunk.sequence === 0) dom.text("outside update", outside); };
  assert.equal((await captureWebElementHierarchy(captureOptions([dom.root(root)], writer))).state, "complete");
});

test("root detachment cannot publish a stitched complete capture", async () => {
  const dom = hierarchyDom();
  const root = dom.element("section");
  dom.text("data ".repeat(500), root);
  const writer = new CaptureWriter();
  writer.onAppend = (chunk) => { if (chunk.sequence === 0) root.parentNode!.remove(root); };
  assert.equal((await captureWebElementHierarchy(captureOptions([dom.root(root)], writer))).state, "failed");
  assert.deepEqual(writer.failures, ["source.changed"]);
});

test("ancestor policy attribute changes across root, shadow and frame boundaries stop before later protected parts", async () => {
  for (const boundary of ["parent", "shadow", "frame"] as const) {
    const dom = hierarchyDom(), inner = hierarchyDom();
    const owner = dom.element(boundary === "frame" ? "iframe" : "section");
    let root;
    if (boundary === "frame") { owner.attachFrame(inner.document);
      root = inner.element("span");
      inner.text("large field ".repeat(1_000), root); }
    else { root = dom.element("span", {}, boundary === "shadow" ? owner.attachShadow() : owner);
      dom.text("large field ".repeat(1_000), root); }
    const writer = new CaptureWriter();
    writer.onAppend = (chunk) => { if (chunk.sequence === 0) owner.setAttribute("data-sensitive", "true"); };
    const receipt = await captureWebElementHierarchy({ ...captureOptions([dom.root(root)], writer), chunkBytes: 256 });
    assert.equal(receipt.state, "failed", boundary);
    assert.deepEqual(receipt.issues, ["source.changed"], boundary);
    assert.equal(writer.chunks.length, 1, boundary);
    assert.equal(writer.finishes, 0, boundary);
  }
});

test("external label changes that make a captured input protected stop the next part", async () => {
  const dom = hierarchyDom();
  const label = dom.element("label");
  const words = dom.text("Ordinary entry", label);
  const input = dom.element("input");
  input.labels = [label];
  input.value = "safe at initial read ".repeat(1_000);
  const writer = new CaptureWriter();
  writer.onAppend = (chunk) => { if (chunk.sequence === 0) words.setText("Security code"); };
  const receipt = await captureWebElementHierarchy({ ...captureOptions([dom.root(input)], writer), chunkBytes: 256 });
  assert.equal(receipt.state, "failed");
  assert.deepEqual(receipt.issues, ["source.changed"]);
  assert.equal(writer.chunks.length, 1);
});

test("safe controls are baselined before begin and a later record cannot overwrite an earlier baseline", async () => {
  const dom = hierarchyDom();
  const input = dom.element("input");
  input.value = "initial";
  const duringBegin = new CaptureWriter();
  const begin = duringBegin.begin.bind(duringBegin);
  duringBegin.begin = async () => { const ref = await begin();
    input.value = "changed on begin";
    return ref; };
  const first = await captureWebElementHierarchy(captureOptions([dom.root(input)], duringBegin));
  assert.equal(first.state, "failed");
  assert.deepEqual(first.issues, ["source.changed"]);
  assert.equal(duringBegin.chunks.length, 0);
  input.value = "initial again";
  const earlier = dom.element("section");
  dom.text("large first record ".repeat(1_000), earlier);
  const later = new CaptureWriter();
  later.onAppend = (chunk) => { if (chunk.sequence === 0) input.value = "changed before later record"; };
  const second = await captureWebElementHierarchy(captureOptions([dom.root(earlier), dom.root(input)], later));
  assert.equal(second.state, "failed");
  assert.deepEqual(second.issues, ["source.changed"]);
  assert.equal(later.finishes, 0);
});

test("silent frame document replacement is checked even when a load event has not arrived", async () => {
  const dom = hierarchyDom(), original = hierarchyDom(), replacement = hierarchyDom();
  const frame = dom.element("iframe");
  frame.attachFrame(original.document);
  original.text("original content ".repeat(1_000), original.document.body);
  const writer = new CaptureWriter();
  writer.onAppend = (chunk) => { if (chunk.sequence === 1) frame.attachFrame(replacement.document); };
  const receipt = await captureWebElementHierarchy(captureOptions([dom.root(frame)], writer));
  assert.equal(receipt.state, "failed");
  assert.deepEqual(receipt.issues, ["source.changed"]);
  assert.equal(writer.finishes, 0);
});

test("writer failures and invalid acknowledgements remain generic explicit failures", async () => {
  const dom = hierarchyDom(), root = dom.element("p");
  dom.text("safe", root);
  const failed = new CaptureWriter();
  failed.append = async () => { throw new Error("private transport detail"); };
  const receipt = await captureWebElementHierarchy(captureOptions([dom.root(root)], failed));
  assert.equal(receipt.state, "failed");
  assert.deepEqual(receipt.issues, ["source.capture_failed"]);
  const invalid = new CaptureWriter();
  invalid.append = async () => ({ nextSequence: 42 });
  assert.deepEqual((await captureWebElementHierarchy(captureOptions([dom.root(root)], invalid))).issues, ["source.invalid_acknowledgement"]);
  const unavailable = new CaptureWriter();
  unavailable.begin = async () => { throw new Error("private storage detail"); };
  await assert.rejects(captureWebElementHierarchy(captureOptions([dom.root(root)], unavailable)), /^Error: source\.storage_unavailable$/u);
  const lost = new CaptureWriter();
  lost.append = async () => { throw new Error("private transport detail"); };
  lost.fail = async () => { throw new Error("private failure detail"); };
  await assert.rejects(captureWebElementHierarchy(captureOptions([dom.root(root)], lost)), /^Error: source\.storage_failed$/u);
});
