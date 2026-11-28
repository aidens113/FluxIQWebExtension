import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationHierarchyMetadataValue, webAutomationHierarchyNodeValue, type WebAutomationHierarchyNode } from "@fluxiq-web-extension/domain/client";
import { captureWebElementHierarchy } from "../index";
import { hierarchyDom } from "./dom";
import { captureOptions } from "./options";
import { CaptureWriter } from "./writer";

test("retains original attributes, hidden loaded content, mixed text order and safe live state", async () => {
  const dom = hierarchyDom();
  const url = `https://example.invalid/${"long-path/".repeat(1_000)}?tracking=kept`;
  const root = dom.element("section", { class: " state-a   hashed-B ", style: "display:none", "data-original": "unchanged" });
  const first = dom.text(" before \n", root);
  const bold = dom.element("b", { title: "Every field" }, root);
  dom.text("bold", bold);
  dom.text(" after ", root);
  dom.element("a", { href: url }, root);
  const input = dom.element("input", { value: "default", type: "text" }, root);
  input.value = "live value";
  input.checked = true;
  dom.comment("original comment", root);
  const writer = new CaptureWriter();
  const receipt = await captureWebElementHierarchy(captureOptions([dom.root(root)], writer));
  assert.equal(receipt.state, "complete");
  const record = writer.recordsValue()[0]!;
  const element = record.nodes[0] as Extract<WebAutomationHierarchyNode, { kind: "element" }>;
  assert.deepEqual(element.attributes.map((attribute) => [attribute.name, attribute.value]), [["class", " state-a   hashed-B "], ["style", "display:none"], ["data-original", "unchanged"]]);
  const children = element.children.map((id) => record.nodes.find((node) => node.id === id)!);
  assert.deepEqual(children.map((node) => node.kind), ["text", "element", "text", "element", "element", "comment"]);
  assert.equal((children[0] as { value: string }).value, first.nodeValue);
  assert.equal((children[2] as { value: string }).value, " after ");
  assert.equal((children[3] as Extract<WebAutomationHierarchyNode, { kind: "element" }>).attributes[0]?.value, url);
  assert.deepEqual((children[4] as Extract<WebAutomationHierarchyNode, { kind: "element" }>).state, { value: "live value", checked: true, indeterminate: false });
  const { nodes, ...metadata } = record;
  assert.deepEqual(webAutomationHierarchyMetadataValue(metadata), metadata);
  for (const node of nodes) assert.deepEqual(webAutomationHierarchyNodeValue(node), node);
  assert.equal(record.coverage.closedShadow, "not_observable");
  assert.deepEqual(record.coverage.issues, []);
});

test("captures more than 1000 roots, preserving duplicate occurrences and acknowledged framing", async () => {
  const dom = hierarchyDom();
  const roots = Array.from({ length: 1_002 }, () => { const root = dom.element("article"); dom.text("Same value", root); return dom.root(root); });
  roots.push(roots[0]!);
  const writer = new CaptureWriter();
  writer.duplicates = true;
  const receipt = await captureWebElementHierarchy(captureOptions(roots, writer));
  assert.equal(receipt.state, "complete");
  assert.equal(receipt.recordCount, 1_003);
  const records = writer.recordsValue();
  assert.equal(records.length, roots.length);
  assert.equal(new Set(records.map((record) => record.occurrence.id)).size, roots.length);
  assert.deepEqual(records[0]!.nodes, records.at(-1)!.nodes);
  assert.equal(writer.failures.length, 0);
});

test("streams large Unicode and escaped scalars with deep hierarchy and exact attribute namespaces", async () => {
  const dom = hierarchyDom();
  const root = dom.element("svg");
  root.namespaceURI = "http://www.w3.org/2000/svg";
  const large = "世🙂é\u0000\n\"\\\ud800".repeat(12_000);
  root.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", large);
  let last = root;
  for (let depth = 0; depth < 96; depth += 1) last = dom.element("g", {}, last);
  dom.text(large, last);
  const writer = new CaptureWriter();
  const receipt = await captureWebElementHierarchy({ ...captureOptions([dom.root(root)], writer), chunkBytes: 1_009 });
  assert.equal(receipt.state, "complete");
  assert.ok(receipt.byteCount > 64 * 1_024);
  assert.ok(receipt.chunkCount > 64);
  const record = writer.recordsValue()[0]!;
  const first = record.nodes[0] as Extract<WebAutomationHierarchyNode, { kind: "element" }>;
  assert.deepEqual(first.attributes[0], { namespace: "http://www.w3.org/1999/xlink", name: "xlink:href", value: large });
  let node: WebAutomationHierarchyNode = first;
  let depth = 0;
  while (node.kind === "element") { const child: number | undefined = node.children[0]; node = record.nodes.find((candidate) => candidate.id === child)!; depth += 1; }
  assert.equal(depth, 97);
  assert.deepEqual(node, { id: node.id, kind: "text", value: large });
});

test("separates light/open-shadow/template trees and represents slots as references without duplicate bodies", async () => {
  const dom = hierarchyDom();
  const host = dom.element("custom-host");
  const light = dom.element("span", { slot: "item" }, host);
  dom.text("slotted original", light);
  const shadow = host.attachShadow();
  const slot = dom.element("slot", { name: "item" }, shadow);
  dom.text("fallback", slot);
  slot.assign(light);
  const nested = dom.element("custom-nested", {}, shadow);
  const nestedRoot = nested.attachShadow();
  dom.text("nested shadow", nestedRoot);
  const template = dom.element("template", {}, host);
  template.content = dom.node(11);
  dom.text("template original", template.content);
  const writer = new CaptureWriter();
  const receipt = await captureWebElementHierarchy(captureOptions([dom.root(host)], writer));
  assert.equal(receipt.state, "complete");
  const nodes = writer.recordsValue()[0]!.nodes;
  assert.equal(nodes.filter((node) => node.kind === "text" && node.value === "slotted original").length, 1);
  assert.equal(nodes.filter((node) => node.kind === "shadow-root").length, 2);
  const slotNode = nodes.find((node) => node.kind === "element" && node.name === "SLOT") as Extract<WebAutomationHierarchyNode, { kind: "element" }>;
  assert.equal(slotNode.assigned?.length, 1);
  assert.equal(nodes.find((node) => node.id === slotNode.assigned![0])?.kind, "element");
  assert.ok(nodes.some((node) => node.kind === "text" && node.value === "template original"));
});

test("includes accessible frame records and reports actual unavailable frames without claiming full site coverage", async () => {
  const outer = hierarchyDom(), inner = hierarchyDom();
  const root = outer.element("section");
  const accessible = outer.element("iframe", {}, root);
  accessible.attachFrame(inner.document);
  const input = inner.element("input", { type: "password" });
  Object.defineProperty(input, "value", { get() { throw new Error("secret must not be read"); } });
  inner.text("frame content", inner.document.body);
  const unavailable = outer.element("iframe", { src: "https://other.invalid/frame" }, root);
  unavailable.frameUnavailable = true;
  const writer = new CaptureWriter();
  const receipt = await captureWebElementHierarchy(captureOptions([outer.root(root)], writer));
  assert.equal(receipt.state, "incomplete");
  assert.ok(receipt.issues.includes("source.frame_unavailable"));
  const nodes = writer.recordsValue()[0]!.nodes;
  assert.ok(nodes.some((node) => node.kind === "text" && node.value === "frame content"));
  assert.ok(nodes.some((node) => node.kind === "excluded" && node.reason === "sensitive"));
  assert.ok(nodes.some((node) => node.kind === "element" && node.frame?.status === "unavailable"));
});

test("a transport part size is never a record or total-data limit, including one-byte framing", async () => {
  const dom = hierarchyDom();
  const root = dom.element("p");
  dom.text("🙂 mixed", root);
  const normal = new CaptureWriter(), tiny = new CaptureWriter();
  await captureWebElementHierarchy(captureOptions([dom.root(root)], normal));
  const receipt = await captureWebElementHierarchy({ ...captureOptions([dom.root(root)], tiny), chunkBytes: 1 });
  assert.equal(receipt.state, "complete");
  assert.ok(tiny.chunks.every((chunk) => Buffer.from(chunk.bytesBase64, "base64").length === 1));
  assert.deepEqual(tiny.bytes(), normal.bytes());
});
