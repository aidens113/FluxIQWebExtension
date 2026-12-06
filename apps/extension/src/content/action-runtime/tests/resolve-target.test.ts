// Target resolution tests: actions act strictly by EnvironmentView `ref`
// with zero on-page selector or candidate scoring, refusing missing, stale,
// cross-frame, or disconnected refs with TARGET_NOT_FOUND and effect "unacted".

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { captureEnvironmentView, describeElementAsEnvironmentNode } from "../../environment-view";
import { el, installStubDocument, stubDocument, type StubElement } from "../../tests/stub-dom";
import type { BrowserActionCommand } from "../../types";
import { actionRefOf, resolveTarget, resolveTargetByRef, TargetResolutionError } from "../resolve-target";

function installPage(t: TestContext): { save: Element; list: Element; pager: Element } {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevNode = scope.Node;
  scope.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  t.after(() => {
    if (prevNode === undefined) delete scope.Node;
    else scope.Node = prevNode;
  });
  const doc = stubDocument();
  const rawQuerySelectorAll = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = ((selector: string) =>
    selector.includes("*=") ? [] : rawQuerySelectorAll(selector)) as typeof doc.querySelectorAll;
  const save = el("button", { id: "save-btn", type: "button" }, "Save changes");
  const pager = el("button", { type: "button" }, "Next");
  const list = el("ul", { id: "items" }, el("li", {}, "Alpha"), el("li", {}, "Beta"));
  doc.append(el("html", {}, el("body", {}, save, list, pager)));
  const attach = (node: StubElement): void => {
    Object.defineProperty(node, "ownerDocument", { value: doc, configurable: true });
    for (const child of node.children) attach(child);
  };
  for (const child of doc.children) attach(child);
  installStubDocument(t, doc);
  captureEnvironmentView({ frameId: 0, includeHidden: true });
  return {
    save: save as unknown as Element,
    list: list as unknown as Element,
    pager: pager as unknown as Element
  };
}

test("actionRefOf extracts target.ref and parameter refs in priority order", () => {
  assert.equal(actionRefOf({ commandId: "c", actionType: "web-automation.click", target: { ref: "0:a" } } as unknown as BrowserActionCommand), "0:a");
  assert.equal(actionRefOf({ commandId: "c", actionType: "web-automation.click", parameters: { target: "0:b" } } as unknown as BrowserActionCommand), "0:b");
  assert.equal(actionRefOf({ commandId: "c", actionType: "web-automation.read_list", parameters: { list: "0:l", control: "0:c" } } as unknown as BrowserActionCommand, "list"), "0:l");
  assert.equal(actionRefOf({ commandId: "c", actionType: "web-automation.next_page", parameters: { list: "0:l", control: "0:c" } } as unknown as BrowserActionCommand, "control"), "0:c");
});

test("resolveTarget resolves live environment refs directly without scoring", (t) => {
  const { save, list, pager } = installPage(t);
  const saveNode = describeElementAsEnvironmentNode(save, { frameId: 0 });
  const listNode = describeElementAsEnvironmentNode(list, { frameId: 0 });
  const pagerNode = describeElementAsEnvironmentNode(pager, { frameId: 0 });

  const resolvedSave = resolveTarget({
    commandId: "c1",
    actionType: "web-automation.click",
    target: { ref: saveNode.ref },
    frameId: 0
  } as unknown as BrowserActionCommand);
  assert.equal(resolvedSave.element, save);
  assert.equal(resolvedSave.resolution.strategy, "ref");
  assert.equal(resolvedSave.resolution.candidateCount, 1);

  const resolvedList = resolveTarget({
    commandId: "c2",
    actionType: "web-automation.read_list",
    parameters: { list: listNode.ref }
  } as unknown as BrowserActionCommand);
  assert.equal(resolvedList.element, list);

  const resolvedControl = resolveTarget({
    commandId: "c3",
    actionType: "web-automation.next_page",
    parameters: { control: pagerNode.ref }
  } as unknown as BrowserActionCommand);
  assert.equal(resolvedControl.element, pager);
});

test("missing, unknown, or legacy selector-only targets refuse with TARGET_NOT_FOUND and effect unacted", (t) => {
  installPage(t);
  const missingCases: BrowserActionCommand[] = [
    { commandId: "c1", actionType: "web-automation.click" } as unknown as BrowserActionCommand,
    { commandId: "c2", actionType: "web-automation.click", target: { ref: "0:does-not-exist" } } as unknown as BrowserActionCommand,
    { commandId: "c3", actionType: "web.dom.click", selector: "#save-btn" } as unknown as BrowserActionCommand
  ];
  for (const command of missingCases) {
    assert.throws(
      () => resolveTarget(command),
      (error: unknown) => {
        assert.ok(error instanceof TargetResolutionError);
        assert.equal(error.failure.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
        assert.equal(error.failure.effect, "unacted");
        return true;
      }
    );
  }
});

test("cross-frame ref mismatch refuses with TARGET_NOT_FOUND and effect unacted", (t) => {
  const { save } = installPage(t);
  const node = describeElementAsEnvironmentNode(save, { frameId: 0 });
  assert.throws(
    () => resolveTargetByRef(node.ref, 2),
    (error: unknown) => {
      assert.ok(error instanceof TargetResolutionError);
      assert.equal(error.failure.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
      assert.equal(error.failure.effect, "unacted");
      return true;
    }
  );
});

test("disconnected element for a previously minted ref refuses with TARGET_NOT_FOUND and effect unacted", (t) => {
  const { save } = installPage(t);
  const node = describeElementAsEnvironmentNode(save, { frameId: 0 });
  Object.defineProperty(save, "isConnected", { value: false, configurable: true });
  assert.throws(
    () => resolveTargetByRef(node.ref, 0),
    (error: unknown) => {
      assert.ok(error instanceof TargetResolutionError);
      assert.equal(error.failure.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
      assert.equal(error.failure.effect, "unacted");
      return true;
    }
  );
});
