import assert from "node:assert/strict";
import test from "node:test";
import type { ActionabilityReport } from "../../action-runtime";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../types";
import { hoverAction } from "../hover";
import type { ContentActionDependencies } from "../types";

function makeHoverFixture() {
  const events: string[] = [];
  const html = { tagName: "HTML", children: [] as Element[], parentElement: null, dispatchEvent: () => true } as unknown as Element;
  const body = { tagName: "BODY", children: [] as Element[], parentElement: html, dispatchEvent: () => true } as unknown as Element;
  const doc = {
    defaultView: null,
    styleSheets: [],
    documentElement: html,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {}
  } as unknown as Document;

  const element = {
    tagName: "BUTTON",
    ownerDocument: doc,
    parentElement: body,
    contains: () => false,
    getRootNode: () => doc,
    dispatchEvent: (ev: Event) => {
      events.push(ev.type);
      return true;
    },
    checkVisibility: () => true,
    getClientRects: () => [{ width: 40, height: 24 }]
  } as unknown as Element;
  (body.children as unknown as Element[]).push(element);
  (html.children as unknown as Element[]).push(body);

  const report: ActionabilityReport = {
    actionable: true,
    point: { x: 20, y: 12 },
    detail: "the point 20,12 landed on button"
  };

  const deps: ContentActionDependencies = {
    resolveTarget: () => ({ element, resolution: { strategy: "ref", candidateCount: 1 } }),
    checkActionability: () => report,
    describeElement: () => ({ tagName: "button", selector: "button" }),
    captureSnapshot: () => ({ url: "https://example.test/", title: "Test", viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 }, interactiveElements: [] }),
    watchRobotCheck: () => ({ settle: async () => undefined, stop: () => {} }),
    success: (action: BrowserActionCommand, _startedAt: number, message: string, validation?: BrowserActionValidation, evidence?: Record<string, unknown>): BrowserActionResult => ({
      commandId: action.commandId,
      actionType: action.actionType,
      status: validation?.status === "failed" ? "failed" : "succeeded",
      message,
      validation,
      durationMs: 1,
      ...evidence
    }),
    rejected: (action: BrowserActionCommand, _startedAt: number, code: string, expected: string, actual: string): BrowserActionResult => ({
      commandId: action.commandId,
      actionType: action.actionType,
      status: "failed",
      message: `${code}: ${actual}`,
      validation: { status: "failed", expected, actual },
      durationMs: 1
    }),
    needsPerson: () => { throw new Error("unexpected needsPerson"); }
  } as unknown as ContentActionDependencies;

  return { deps, events };
}

test("hover returning no newly revealed elements succeeds as a non-fatal observation", async (t) => {
  const prevMouseEvent = (globalThis as { MouseEvent?: unknown }).MouseEvent;
  (globalThis as { MouseEvent?: unknown }).MouseEvent = class FakeMouseEvent {
    readonly type: string;
    constructor(type: string) {
      this.type = type;
    }
  };
  t.after(() => {
    if (prevMouseEvent === undefined) delete (globalThis as { MouseEvent?: unknown }).MouseEvent;
    else (globalThis as { MouseEvent?: unknown }).MouseEvent = prevMouseEvent;
  });

  const { deps, events } = makeHoverFixture();
  const action: BrowserActionCommand = {
    commandId: "hover-1",
    actionType: "web-automation.hover",
    target: { ref: "0:1" },
    timeoutMs: 20
  };
  const result = await hoverAction(action, deps, Date.now());
  assert.equal(result.status, "succeeded");
  assert.equal(result.validation?.status, "passed");
  assert.equal(result.message, "Element hovered; nothing new was shown.");
  assert.match(result.validation?.actual ?? "", /nothing that was not shown before the hover/u);
  assert.equal(events.includes("mouseover"), true);
});
