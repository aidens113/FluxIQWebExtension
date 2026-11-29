import assert from "node:assert/strict";
import test from "node:test";
import { watchWebHierarchySource, captureWebElementHierarchy } from "../index";
import { hierarchyDom } from "./dom";
import { captureOptions } from "./options";
import { CaptureWriter } from "./writer";

test("synchronous source checks coalesce global control scans, while turns and write/phase boundaries force them", async () => {
  const dom = hierarchyDom(), root = dom.element("section"), input = dom.element("input", {}, root);
  let valueReads = 0;
  Object.defineProperty(input, "value", { get: () => {
    valueReads += 1;
    return "initial";
  } });
  const source = watchWebHierarchySource([dom.root(root)]);
  try {
    valueReads = 0;
    source.check();
    const oneScan = valueReads;
    assert.ok(oneScan > 0);
    for (let index = 0; index < 128; index += 1) source.check();
    assert.equal(valueReads, oneScan);
    await Promise.resolve();
    source.check();
    assert.equal(valueReads, 2 * oneScan, "the reset precedes the post-yield continuation");
    source.check("write");
    source.check("phase");
    assert.equal(valueReads, 4 * oneScan);
  } finally { source.close(); }
});

test("a silent cross-control change inside one turn refuses at the forced write before later bytes", () => {
  const dom = hierarchyDom(), root = dom.element("section"), first = dom.element("input", {}, root), later = dom.element("input", {}, root);
  first.value = "first";
  later.value = "before";
  const source = watchWebHierarchySource([dom.root(root)]);
  try {
    source.check();
    Object.defineProperty(first, "value", { get: () => {
      later.value = "after";
      return "first";
    } });
    void first.value;
    source.check();
    assert.throws(() => source.check("write"), /source.changed/u);
  } finally { source.close(); }
});

test("local protection checks notice an associated-label transition without scanning or reading another value", () => {
  const dom = hierarchyDom(), label = dom.element("label"), words = dom.text("Ordinary entry", label), input = dom.element("input");
  input.labels = [label];
  let valueReads = 0;
  Object.defineProperty(input, "value", { get: () => {
    valueReads += 1;
    return "initial";
  } });
  const source = watchWebHierarchySource([dom.root(input)]);
  try {
    source.check();
    const before = valueReads;
    words.setText("Security code");
    assert.throws(() => source.excluded(dom.root(input)), /source.changed/u);
    assert.equal(valueReads, before);
  } finally { source.close(); }
});

test("a silent frame document swap refuses at a write even when synchronous checks were cached", () => {
  const dom = hierarchyDom(), first = hierarchyDom(), next = hierarchyDom(), frame = dom.element("iframe");
  frame.attachFrame(first.document);
  const source = watchWebHierarchySource([dom.root(frame)]);
  try {
    source.check();
    frame.attachFrame(next.document);
    assert.throws(() => source.check("write"), /source.changed/u);
  } finally { source.close(); }
});

test("source change during finish fails the read without rewriting an immutable completed hierarchy receipt", async () => {
  const dom = hierarchyDom(), input = dom.element("input"), writer = new CaptureWriter();
  input.value = "initial";
  const finish = writer.finish.bind(writer);
  writer.finish = async (value) => {
    const receipt = await finish(value);
    input.value = "after finish";
    return receipt;
  };
  await assert.rejects(captureWebElementHierarchy(captureOptions([dom.root(input)], writer)), /source.changed/u);
  assert.equal(writer.finishes, 1);
  assert.deepEqual(writer.failures, []);
  assert.equal(writer.recordsValue().length, 1);
});
