import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { environmentDataResultSchema } from "@fluxiq/contracts/environment-nodes";
import { captureEnvironmentView, describeElementAsEnvironmentNode } from "../../../environment-view";
import { resolveTargetByRef, type ActionResultEvidence } from "../../../action-runtime";
import type { ListExtractionOutcome } from "../../../extraction";
import { el, installStubDocument, stubDocument, type StubElement } from "../../../tests/stub-dom";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../../types";
import type { ContentActionDependencies } from "../../types";
import { extractListAction } from "../list";
import { actionReadCapture } from "./read-capture";

function wireStubDom(t: TestContext, doc: ReturnType<typeof stubDocument>): void {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevNode = scope.Node;
  scope.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  t.after(() => {
    if (prevNode === undefined) delete scope.Node;
    else scope.Node = prevNode;
  });
  const original = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = ((selector: string) =>
    selector.includes("*=") ? [] : original(selector)) as typeof doc.querySelectorAll;
  const attach = (node: StubElement): void => {
    Object.defineProperty(node, "ownerDocument", { value: doc, configurable: true });
    for (const child of node.children) attach(child);
  };
  for (const child of doc.children) attach(child);
}

type Recorded = { builder: "success" | "timedOut"; validation: BrowserActionValidation; evidence: ActionResultEvidence | undefined };

function createDeps(outcome: ListExtractionOutcome, withCapture: boolean): { deps: ContentActionDependencies; calls: Recorded[] } {
  const capture = actionReadCapture();
  const calls: Recorded[] = [];
  const built = (status: BrowserActionResult["status"]): BrowserActionResult => ({
    commandId: "cmd-env-read-list",
    actionType: "web-automation.read_list",
    status,
    validation: { status: "none", reason: "evidence-only" },
    startedAt: 1,
    finishedAt: 2
  });
  const provided: Partial<ContentActionDependencies> = {
    ...(withCapture ? { readCapture: capture.port } : {}),
    resolveRef: (ref, frameId) => resolveTargetByRef(ref, frameId),
    extractList: async () => ({
      ...outcome,
      sourceRecords: outcome.sourceRecords ?? outcome.records,
      ...(withCapture ? { sourceWatch: capture.port.watch([]), datasetCaptures: [capture.original] } : {})
    }),
    captureSnapshot: () => ({
      url: "https://example.test/",
      title: "Example",
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
      interactiveElements: []
    }),
    success: (_action, _startedAt, _message, validation, evidence) => {
      calls.push({ builder: "success", validation, evidence });
      return built("succeeded");
    },
    timedOut: (_action, _startedAt, _message, validation, evidence) => {
      calls.push({ builder: "timedOut", validation, evidence });
      return built("timed_out");
    }
  };
  const deps = new Proxy(provided as ContentActionDependencies, {
    get(target, property: string | symbol) {
      const found = (target as unknown as Record<string | symbol, unknown>)[property];
      if (found !== undefined || typeof property === "symbol" || property === "readCapture" || property === "resolveRef") return found;
      return () => {
        throw new Error(`unexpected dependency ${String(property)}`);
      };
    }
  });
  return { deps, calls };
}

test("web-automation.read_list resolves parameters.list ref without readCapture and returns whole EnvironmentDataResult rows", async (t) => {
  const doc = stubDocument();
  const list = el(
    "ul",
    { id: "catalog" },
    el("li", {}, el("span", { class: "title" }, "Widget"), el("span", { class: "cost" }, "$10")),
    el("li", {}, el("span", { class: "title" }, "Gadget"), el("span", { class: "cost" }, "$20")),
    el("li", {}, el("span", { class: "title" }, "Sprocket"), el("span", { class: "cost" }, "$30"))
  );
  doc.append(el("html", {}, el("body", {}, list)));
  wireStubDom(t, doc);
  installStubDocument(t, doc);
  captureEnvironmentView({ frameId: 0 });
  const listNode = describeElementAsEnvironmentNode(list as unknown as Element, { frameId: 0 });

  const outcome: ListExtractionOutcome = {
    records: [{ text: "Widget $10" }, { text: "Gadget $20" }],
    pagesRead: 1,
    truncated: false,
    timedOut: false,
    missingFields: [],
    filtered: 0
  };
  const { deps, calls } = createDeps(outcome, false);
  const result = await extractListAction(
    {
      commandId: "cmd-env-read-list",
      actionType: "web-automation.read_list",
      parameters: { list: listNode.ref },
      frameId: 0
    } as unknown as BrowserActionCommand,
    deps,
    1
  );
  assert.equal(result.status, "succeeded");
  const [call] = calls;
  assert.equal(call?.builder, "success");
  const parsed = environmentDataResultSchema.safeParse(call?.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;
  assert.ok(parsed.data.columns.length > 0);
  const keys = new Set(parsed.data.columns.map((column) => column.key));
  for (const row of parsed.data.rows ?? []) {
    for (const key of Object.keys(row)) {
      assert.equal(keys.has(key), true, `undeclared bare key ${key}`);
    }
  }
  assert.equal(parsed.data.coverage.complete, true);
  assert.ok(parsed.data.list?.key);
});

test("web-automation.read_list with readCapture emits recordsCapture and datasetCaptures without inline rows", async (t) => {
  const doc = stubDocument();
  const list = el("ul", { id: "orders" }, el("li", {}, "Order #1"), el("li", {}, "Order #2"));
  doc.append(el("html", {}, el("body", {}, list)));
  wireStubDom(t, doc);
  installStubDocument(t, doc);
  captureEnvironmentView({ frameId: 0 });
  const listNode = describeElementAsEnvironmentNode(list as unknown as Element, { frameId: 0 });

  const outcome: ListExtractionOutcome = {
    records: [{ text: "Order #1" }, { text: "Order #2" }],
    pagesRead: 1,
    truncated: true,
    timedOut: false,
    missingFields: [],
    filtered: 0,
    paginationStop: "page_limit",
    place: { kind: "page", value: 1 }
  };
  const { deps, calls } = createDeps(outcome, true);
  const result = await extractListAction(
    {
      commandId: "cmd-env-read-list",
      actionType: "web-automation.read_list",
      parameters: { list: listNode.ref },
      frameId: 0
    } as unknown as BrowserActionCommand,
    deps,
    1
  );
  assert.equal(result.status, "succeeded");
  const [call] = calls;
  const parsed = environmentDataResultSchema.safeParse(call?.evidence?.data);
  assert.equal(parsed.success, true, parsed.success ? undefined : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;
  assert.equal(parsed.data.rows, undefined);
  assert.equal(parsed.data.recordsCapture?.captureId, "capture.rows.1");
  assert.equal(parsed.data.coverage.complete, false);
  assert.equal(parsed.data.coverage.more, true);
  assert.equal(parsed.data.coverage.reason, "page_limit");
  assert.equal(parsed.data.list?.place, "page=1");
  assert.equal((call?.evidence?.datasetCaptures?.length ?? 0) >= 2, true);
});
