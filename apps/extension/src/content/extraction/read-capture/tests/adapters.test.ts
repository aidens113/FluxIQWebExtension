import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationReadSample } from "@fluxiq-web-extension/domain/client";
import type { BrowserActionCommand, BrowserActionResult } from "../../../types";
import type { ContentActionDependencies } from "../../../actions";
import { extractListAction } from "../../../actions/extract";
import { extractHierarchyAction } from "../../../actions/extract";
import { extractAction } from "../../../actions/extract";
import { executeContentAction } from "../../../actions";
import { extractElement } from "../../../action-runtime";
import { extractList } from "../..";
import { createWebReadCapture } from "../create";
import { ReadCaptureWriter } from "./writer";
import { capturedListFixture } from "./fixture";

const action: BrowserActionCommand = { commandId: "command.read", actionType: "web.dom.extract_list" };
function dependencies(writer: ReadCaptureWriter, target?: Element): ContentActionDependencies {
  const unused = (): never => { throw new Error("fixture capability was not supplied"); };
  return {
    readCapture: createWebReadCapture({ writer, begin: { datasetId: "dataset.fixture", sourceKey: "source.fixture", mediaType: "application/json" }, provenance: { readId: "command.read", sourceId: "source.fixture", capturedAt: 1 }, chunkBytes: 4_096 }),
    extractList,
    captureSnapshot: () => ({ url: "https://example.test", title: "Fixture", viewport: { width: 1_280, height: 720, scrollX: 0, scrollY: 0 }, interactiveElements: [] }),
    resolveTarget: () => {
      if (target === undefined) throw new Error("fixture target was not supplied");
      return { element: target, resolution: { strategy: "selector", candidateCount: 1 } };
    },
    describeElement: () => ({ tagName: "section", selector: ".synthetic" }),
    extractElement: () => ({ ok: true, value: "value" }),
    scrollElementIntoView: unused,
    setElementValue: unused,
    dispatchInputEvents: unused,
    checkActionability: unused,
    keyboard: { typeText: unused, pressKey: unused },
    setCheckedState: unused,
    detectStructure: unused,
    nextPage: unused,
    setInputFiles: unused,
    dialogControl: { arm: unused, observed: unused },
    evaluateAssertion: unused,
    waitForCondition: unused,
    sightText: unused,
    watchInPlaceEffect: unused,
    watchRateLimitNotice: unused,
    watchRobotCheck: unused,
    watchIgnoredPress: unused,
    rejected: unused,
    rateLimited: unused,
    refusedByPage: unused,
    needsPerson: unused,
    timedOut: unused,
    notImplemented: unused,
    success: (command, startedAt, message, validation, evidence) => ({ commandId: command.commandId, actionType: command.actionType, status: validation.status === "failed" ? "failed" : "succeeded", startedAt, finishedAt: 1, message, validation, ...evidence }),
    failure: (command, error, _startedAt, evidence) => ({ commandId: command.commandId, actionType: command.actionType, status: "failed", startedAt: 1, finishedAt: 1, validation: { status: "none", reason: "not-yet-validated" }, message: error instanceof Error ? error.stack ?? error.message : "failed", ...evidence })
  };
}

test("all loaded originals precede hidden/where/dedupe/answer selection, with no default1000", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    for (let ordinal = 0; ordinal < 1_205; ordinal += 1) fixture.element("article", { class: "row", "data-name": ordinal === 1_204 ? "late-only-match" : "duplicate", ...(ordinal === 1_203 ? { hidden: "" } : {}) });
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" } } }, dependencies(writer), 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.equal(result.extracted, undefined);
    assert.equal(result.datasetCaptures?.[0]?.recordCount, 1_205);
    assert.equal(result.datasetCaptures?.[1]?.recordCount, 1_204);
    const rows = writer.records(result.recordsCapture!.captureId) as Array<{ name: string }>;
    assert.equal(rows.length, 1_204);
    assert.equal(rows.at(-1)?.name, "late-only-match");
    assert.equal(rows.filter((row) => row.name === "duplicate").length, 1_203);
    assert.equal(webAutomationReadSample(rows, "logical_rows").sampledCount, 0);
    assert.equal(result.readPreview?.totalCount, 1_204);
    assert.deepEqual(result.readPreview?.values, []);
    assert.equal(rows.at(-1)?.name, "late-only-match", "presentation allowance never changes private computation input");
  } finally { fixture.restore(); }
});

test("intentional where/sort/limit affects logical answer, while rejected and duplicate originals survive", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    for (const name of ["keep-3", "reject", "keep-1", "keep-1", "keep-2"]) fixture.element("article", { class: "row", "data-name": name });
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" }, where: [{ field: "name", contains: "keep" }], dedupe: { by: ["name"] }, sort: [{ field: "name", order: "asc", as: "text" }], maxItems: 2 } }, dependencies(writer), 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.equal(result.datasetCaptures?.[0]?.recordCount, 5);
    assert.deepEqual(writer.records(result.recordsCapture!.captureId), [{ name: "keep-3" }, { name: "keep-1" }, { name: "keep-1" }, { name: "keep-2" }]);
    assert.equal(result.readPreview?.totalCount, 4);
    assert.equal(result.readPreview?.selectedCount, 2);
    assert.equal(result.extraction?.truncated, false, "intentional selection does not label complete source as truncated");
  } finally { fixture.restore(); }
});

test("missing capture capability fails scalar/list/hierarchy before any source read", async () => {
  const deps = dependencies(new ReadCaptureWriter());
  delete deps.readCapture;
  const list = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" } } }, deps, 1);
  assert.equal(list.status, "failed");
  assert.match(list.message!, /source.capture_required/u);
  await assert.rejects(extractAction({ ...action, actionType: "web.dom.extract" }, deps, 1), /source.capture_required/u);
  await assert.rejects(extractHierarchyAction({ ...action, actionType: "web.dom.extract_hierarchy" }, deps, 1), /source.capture_required/u);
});

test("ambiguous saved1000 refuses selection after retaining all originals; versioned1000 retains all logical source rows", async () => {
  const fixture = capturedListFixture();
  try {
    for (let ordinal = 0; ordinal < 1_002; ordinal += 1) fixture.element("article", { class: "row", "data-name": `row ${ordinal}` });
    const request = { item: ".row", fields: { name: "@data-name" } };
    const legacy = new ReadCaptureWriter();
    const refused = await extractListAction({ ...action, extractList: { ...request, maxItems: 1_000 } }, dependencies(legacy), 1);
    assert.equal(refused.status, "failed");
    if (refused.validation.status === "none") assert.fail("compatibility refusal needs a validation reason");
    assert.match(refused.validation.actual!, /selection_rebuild_required/u);
    assert.equal(refused.datasetCaptures?.[0]?.recordCount, 1_002);
    assert.equal(legacy.captures.size, 1);
    const current = new ReadCaptureWriter();
    const result = await extractListAction({ ...action, extractList: { ...request, selection: { version: 1, limit: 1_000 } } }, dependencies(current), 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.equal(result.datasetCaptures?.[0]?.recordCount, 1_002);
    assert.equal(result.datasetCaptures?.[1]?.recordCount, 1_002);
    assert.equal(result.readPreview?.totalCount, 1_002);
    assert.equal(result.readPreview?.selectedCount, 1_000);
    assert.deepEqual((current.records(result.recordsCapture!.captureId) as Array<{ name: string }>).at(-1), { name: "row 1001" });
  } finally { fixture.restore(); }
});

test("an already-readable saved discloseText true and omitted option never click implicitly", async () => {
  const fixture = capturedListFixture();
  try {
    const row = fixture.element("article", { class: "row" });
    fixture.text("Already complete", row);
    let clicks = 0;
    Object.assign(row, { click: () => {
      clicks += 1;
      throw new Error("implicit click");
    } });
    for (const option of [{}, { discloseText: true }]) {
      const writer = new ReadCaptureWriter();
      const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { text: ":scope" }, ...option } }, dependencies(writer), 1);
      assert.equal(result.status, "succeeded", result.message);
      assert.deepEqual(writer.records(result.recordsCapture!.captureId), [{ text: "Already complete" }]);
    }
    assert.equal(clicks, 0);
  } finally { fixture.restore(); }
});

test("a required collapsed field refuses before clicking and directs an explicit disclosure action", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const row = fixture.element("article", { class: "row" });
    fixture.text("Partial text", row);
    const button = fixture.element("button", {}, row);
    fixture.text("Read more", button);
    let clicks = 0;
    Object.assign(button, { click: () => { clicks += 1; } });
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { text: ":scope" }, discloseText: true } }, dependencies(writer), 1);
    assert.equal(result.status, "failed");
    assert.match(result.message!, /explicit disclosure Flow action/u);
    assert.equal(clicks, 0);
    assert.equal(writer.captures.get("capture.0")?.receipt?.state, "complete");
  } finally { fixture.restore(); }
});

test("conditions that reject every row retain originals while the qualified row stream is empty", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    for (const name of ["first", "second"]) fixture.element("article", { class: "row", "data-name": name });
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" }, where: [{ field: "name", contains: "unmatched" }], minItems: 0 } }, dependencies(writer), 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.equal(result.datasetCaptures?.[0]?.recordCount, 2);
    assert.equal(result.datasetCaptures?.[1]?.recordCount, 0);
    assert.deepEqual(writer.records(result.recordsCapture!.captureId), []);
  } finally { fixture.restore(); }
});

test("mutation between original and derived begins fails instead of binding different source states", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const row = fixture.element("article", { class: "row", "data-name": "before" });
    writer.onBegin = (input) => { if (input.schemaKey === "web.records.v1") row.setAttribute("data-name", "after"); };
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" } } }, dependencies(writer), 1);
    assert.equal(result.status, "failed");
    assert.equal(result.datasetCaptures?.[0]?.state, "complete");
    assert.equal(result.datasetCaptures?.[1]?.state, "failed");
    assert.deepEqual(writer.records("capture.1"), []);
  } finally { fixture.restore(); }
});

test("explicit privacy masks also prevent included whole-item text aliases from retaining excluded values", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const row = fixture.element("article", { class: "row" });
    fixture.text("public ", row);
    const secret = fixture.element("span", { class: "secret" }, row);
    fixture.text("private-policy-sentinel", secret);
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { text: ":scope", secret: { kind: "text", selector: ".secret", handling: "exclude" } } } }, dependencies(writer), 1);
    assert.equal(result.status, "succeeded", result.message);
    for (const capture of writer.captures.values()) assert.doesNotMatch(capture.writer.bytes().toString("utf8"), /private-policy-sentinel/u);
    assert.deepEqual(writer.records(result.recordsCapture!.captureId), [{ text: "public" }]);
  } finally { fixture.restore(); }
});

test("unresolved privacy masks fail closed before any writer begin", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    fixture.element("article", { class: "row", "data-name": "safe" });
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name", secret: { kind: "text", selector: ".missing", handling: "exclude" } } } }, dependencies(writer), 1);
    assert.equal(result.status, "failed");
    assert.match(result.message!, /source.policy_unenforceable/u);
    assert.equal(writer.captures.size, 0);
  } finally { fixture.restore(); }
});

test("new hierarchy read exposes the complete container graph reference and labels root counts", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const container = fixture.element("section");
    for (let ordinal = 0; ordinal < 1_005; ordinal += 1) {
      const row = fixture.element("article", { ...(ordinal === 1_004 ? { hidden: "" } : {}) }, container);
      fixture.text(ordinal === 1_004 ? "only-matching-collapsed-tail" : "ordinary", row);
    }
    const result = await extractHierarchyAction({ ...action, actionType: "web.dom.extract_hierarchy" }, dependencies(writer, container), 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.equal(writer.captures.size, 1);
    assert.equal(result.recordsCapture?.captureId, result.datasetCaptures?.[0]?.captureId);
    const graphs = writer.records(result.recordsCapture!.captureId) as Array<{ nodes: unknown[] }>;
    assert.equal(graphs[0]!.nodes.length, 2_011);
    assert.match(JSON.stringify(graphs), /only-matching-collapsed-tail/u);
    assert.equal(result.readPreview?.countKind, "root_occurrences");
    assert.equal(result.readPreview.totalCount, 1);
    assert.equal(result.extracted, undefined);
  } finally { fixture.restore(); }
});

test("long scalar value stays complete in its private value record and absent from visible result JSON", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const value = "long scalar ðŸ™‚ ".repeat(12_000), target = fixture.element("p");
    fixture.text(value, target);
    const deps = dependencies(writer, target);
    deps.extractElement = extractElement;
    const result = await extractAction({ ...action, actionType: "web.dom.extract", extract: { mode: "text" } }, deps, 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.deepEqual(writer.records(result.recordsCapture!.captureId), [{ value: value.trim() }]);
    assert.equal(result.readPreview?.countKind, "scalar_values");
    assert.equal(result.readPreview.sampledCount, 0);
    assert.equal(result.extracted, undefined);
    assert.ok(JSON.stringify(result).length < 4_096);
  } finally { fixture.restore(); }
});

test("a legacy list text field larger than one transport chunk stays exact in the logical capture", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const value = `complete-list-value-${"x".repeat(96 * 1_024)}`, row = fixture.element("article", { class: "row" });
    fixture.text(value, row);
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { text: ":scope" }, selection: { version: 1, limit: 1 } } }, dependencies(writer), 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.deepEqual(writer.records(result.recordsCapture!.captureId), [{ text: value }]);
    assert.ok(result.datasetCaptures![1]!.byteCount > 96 * 1_024);
    assert.equal(result.readPreview?.sampledCount, 0);
    assert.equal(result.readPreview?.selectedCount, 1);
    assert.doesNotMatch(JSON.stringify(result), /complete-list-value/u);
  } finally { fixture.restore(); }
});

test("external group context is retained as a source occurrence without becoming an extra logical row", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const group = fixture.element("section", { class: "group" });
    const heading = fixture.element("h2", { class: "heading" }, group);
    fixture.text("Shared heading", heading);
    fixture.element("article", { class: "row", "data-name": "first" }, group);
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name", heading: { kind: "text", group: ".group", selector: ".heading" } } } }, dependencies(writer), 1);
    assert.equal(result.status, "succeeded", result.message);
    assert.equal(result.datasetCaptures?.[0]?.recordCount, 2);
    assert.equal(result.datasetCaptures?.[1]?.recordCount, 1);
    assert.match(JSON.stringify(writer.records("capture.0")), /Shared heading/u);
    assert.deepEqual(writer.records(result.recordsCapture!.captureId), [{ name: "first", heading: "Shared heading" }]);
    assert.equal(result.readPreview?.totalCount, 1);
  } finally { fixture.restore(); }
});

test("an external group heading change between streams fails before derived bytes", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const group = fixture.element("section", { class: "group" });
    const heading = fixture.element("h2", { class: "heading" }, group), text = fixture.text("Before", heading);
    fixture.element("article", { class: "row", "data-name": "first" }, group);
    writer.onBegin = (input) => { if (input.schemaKey === "web.records.v1") text.setText("After"); };
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name", heading: { kind: "text", group: ".group", selector: ".heading" } } } }, dependencies(writer), 1);
    assert.equal(result.status, "failed");
    assert.equal(result.datasetCaptures?.[0]?.state, "complete");
    assert.equal(result.datasetCaptures?.[1]?.state, "failed");
    assert.deepEqual(writer.records("capture.1"), []);
  } finally { fixture.restore(); }
});

test("external exclusion masks also protect whole-group aliases before either stream is written", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const group = fixture.element("section", { class: "group" });
    const heading = fixture.element("h2", { class: "heading" }, group);
    fixture.text("external-private-heading-sentinel", heading);
    const row = fixture.element("article", { class: "row" }, group);
    fixture.text("Public row", row);
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { text: { kind: "text", group: ".group" }, hidden: { kind: "text", group: ".group", selector: ".heading", handling: "exclude" } } } }, dependencies(writer), 1);
    assert.equal(result.status, "succeeded", result.message);
    for (const capture of writer.captures.values()) assert.doesNotMatch(capture.writer.bytes().toString("utf8"), /external-private-heading-sentinel/u);
    assert.deepEqual(writer.records(result.recordsCapture!.captureId), [{ text: "Public row" }]);
  } finally { fixture.restore(); }
});

test("column header context outside the item is retained and observed through derived capture", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const table = fixture.element("table"), head = fixture.element("tr", {}, table), th = fixture.element("th", {}, head), header = fixture.text("Name", th);
    const row = fixture.element("tr", { class: "row" }, table), cell = fixture.element("td", {}, row);
    fixture.text("first", cell);
    Object.assign(head, { cells: [th] });
    Object.assign(row, { cells: [cell] });
    Object.assign(table, { tHead: { rows: [head] }, rows: [head, row] });
    writer.onBegin = (input) => { if (input.schemaKey === "web.records.v1") header.setText("Other"); };
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "column:Name" } } }, dependencies(writer), 1);
    assert.equal(result.status, "failed");
    assert.equal(result.datasetCaptures?.[0]?.recordCount, 2);
    assert.match(JSON.stringify(writer.records("capture.0")), /Name/u);
    assert.equal(result.datasetCaptures?.[1]?.state, "failed");
  } finally { fixture.restore(); }
});

test("the actual content dispatcher routes a hierarchy read to its command-bound capture", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const root = fixture.element("section");
    fixture.text("Hierarchy routing sentinel", root);
    const result = await executeContentAction({ ...action, actionType: "web.dom.extract_hierarchy" }, dependencies(writer, root));
    assert.equal(result.status, "succeeded", result.message);
    assert.equal(result.datasetCaptures?.[0]?.recordCount, 1);
    assert.equal(result.recordsCapture?.captureId, result.datasetCaptures?.[0]?.captureId);
    assert.match(JSON.stringify(writer.records(result.recordsCapture!.captureId)), /Hierarchy routing sentinel/u);
    assert.doesNotMatch(JSON.stringify(result), /Hierarchy routing sentinel/u);
  } finally { fixture.restore(); }
});

test("stable loaded list membership selector work stays bounded as retained rows grow", async () => {
  const queryCounts: number[] = [];
  for (const count of [32, 128]) {
    const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
    try {
      for (let index = 0; index < count; index += 1) fixture.element("article", { class: "row", "data-name": `row ${index}` });
      const query = document.querySelectorAll.bind(document);
      let queries = 0;
      Object.assign(document, { querySelectorAll: (selector: string) => {
        queries += 1;
        return query(selector);
      } });
      const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" } } }, dependencies(writer), 1);
      assert.equal(result.status, "succeeded", result.message);
      assert.equal(result.datasetCaptures?.[1]?.recordCount, count);
      assert.equal(writer.records(result.recordsCapture!.captureId).length, count);
      queryCounts.push(queries);
    } finally { fixture.restore(); }
  }
  assert.equal(queryCounts[0], queryCounts[1], "unchanged DOM membership must not be re-resolved per retained row or chunk");
  assert.ok(queryCounts[1]! < 32);
});

test("silent pseudo-selector membership changes outside captured roots fail after a writer yield", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const first = fixture.element("input", { class: "row", type: "checkbox", "data-name": "first" }) as HTMLInputElement;
    const later = fixture.element("input", { class: "row", type: "checkbox", "data-name": "later" }) as HTMLInputElement;
    first.checked = true;
    const query = document.querySelectorAll.bind(document);
    Object.assign(document, { querySelectorAll: (selector: string) => selector === ".row:checked" ? Array.from(query(".row")).filter((element) => (element as HTMLInputElement).checked) : query(selector) });
    writer.onBegin = (input) => { if (input.schemaKey === "web.records.v1") later.checked = true; };
    const result = await extractListAction({ ...action, extractList: { item: ".row:checked", fields: { name: "@data-name" } } }, dependencies(writer), 1);
    assert.equal(result.status, "failed");
    assert.equal(result.datasetCaptures?.[0]?.state, "complete");
    assert.equal(result.datasetCaptures?.[1]?.state, "failed");
    assert.deepEqual(writer.records("capture.1"), []);
  } finally { fixture.restore(); }
});

test("actual synchronous field reading performs linear control verification while every row remains captured", async () => {
  for (const count of [32, 64]) {
    const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
    let fieldPhase = false, valueReads = 0;
    try {
      for (let index = 0; index < count; index += 1) {
        const input = fixture.element("input", { class: "row", type: "checkbox", "data-name": `row ${index}` });
        Object.defineProperty(input, "value", { get: () => {
          if (fieldPhase) valueReads += 1;
          return "on";
        } });
      }
      const finish = writer.finish.bind(writer);
      writer.finish = async (input) => {
        const receipt = await finish(input);
        if (writer.captures.get(input.captureId)!.begin.schemaKey === "web.hierarchy.v1") fieldPhase = true;
        return receipt;
      };
      writer.onBegin = (input) => { if (input.schemaKey === "web.records.v1") fieldPhase = false; };
      const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" } } }, dependencies(writer), 1);
      assert.equal(result.status, "succeeded", result.message);
      assert.equal(result.datasetCaptures?.[1]?.recordCount, count);
      assert.equal(writer.records(result.recordsCapture!.captureId).length, count);
      assert.ok(valueReads > 0 && valueReads <= 16 * count, `synchronous field phase rescanned controls: ${valueReads} for ${count} rows`);
    } finally { fixture.restore(); }
  }
});

test("a synchronous field getter changing another control refuses before any derived writer begin", async () => {
  const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
  try {
    const first = fixture.element("input", { class: "row", type: "checkbox", "data-name": "first" });
    const later = fixture.element("input", { class: "row", type: "checkbox", "data-name": "later" }) as HTMLInputElement;
    let originalFinished = false;
    const finish = writer.finish.bind(writer);
    writer.finish = async (input) => {
      const receipt = await finish(input);
      originalFinished = true;
      return receipt;
    };
    const attribute = first.getAttribute.bind(first);
    first.getAttribute = (name) => {
      if (originalFinished && name === "data-name") later.checked = true;
      return attribute(name);
    };
    const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" } } }, dependencies(writer), 1);
    assert.equal(result.status, "failed");
    assert.match(result.message!, /source.changed/u);
    assert.equal(writer.captures.size, 1);
    assert.equal(writer.captures.get("capture.0")?.receipt?.state, "complete");
  } finally { fixture.restore(); }
});

test("actual begin/append/finish yields detect silent control changes and preserve terminal receipt truth", async () => {
  for (const boundary of ["begin", "append", "finish"] as const) {
    const fixture = capturedListFixture(), writer = new ReadCaptureWriter();
    try {
      const input = fixture.element("input", { class: "row", type: "checkbox", "data-name": "initial" }) as HTMLInputElement;
      writer.onBegin = (begin) => {
        if (begin.schemaKey !== "web.records.v1") return;
        if (boundary === "begin") input.checked = true;
        if (boundary === "append") writer.captures.get("capture.1")!.writer.onAppend = () => { queueMicrotask(() => { input.checked = true; }); };
      };
      const finish = writer.finish.bind(writer);
      writer.finish = async (value) => {
        const receipt = await finish(value);
        if (boundary === "finish" && writer.captures.get(value.captureId)!.begin.schemaKey === "web.records.v1") input.checked = true;
        return receipt;
      };
      const result = await extractListAction({ ...action, extractList: { item: ".row", fields: { name: "@data-name" } } }, dependencies(writer), 1);
      assert.equal(result.status, "failed", boundary);
      assert.match(result.message!, /source.changed/u, boundary);
      assert.equal(writer.captures.get("capture.0")?.receipt?.state, "complete", boundary);
      const derived = writer.captures.get("capture.1")!;
      assert.equal(derived.receipt?.state, boundary === "finish" ? "complete" : "failed", boundary);
      if (boundary === "finish") assert.deepEqual(derived.writer.failures, [], "a committed receipt is never rewritten");
      if (boundary === "begin") assert.equal(derived.writer.chunks.length, 0);
    } finally { fixture.restore(); }
  }
});
