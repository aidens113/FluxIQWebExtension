// Regression coverage for loading-tab wait dispatch and non-sticky unsettled snapshots
// (`action-runner.ts`, `kept-look.ts`). Uses `runner-chrome-stub.ts` without direct
// chrome tab/scripting stubs so the runtime stays isolated behind one fake browser.

import assert from "node:assert/strict";
import { test } from "node:test";
import type { BrowserActionCommand, BrowserActionResult } from "../../../shared/protocol";
import { runBrowserActionCommand } from "../../action-runner";
import { forgetAutomationTab } from "../../automation-tab";
import type { ListedFrame } from "../../frame-address";
import { installChromeStub, TAB_ID } from "../../tests/runner-chrome-stub";

function withStub<T>(callsFn: () => T, runFn: () => Promise<void>): Promise<void> {
  callsFn();
  return runFn().finally(() => {
    delete (globalThis as { chrome?: unknown }).chrome;
    forgetAutomationTab(TAB_ID);
  });
}

test("wait_for_text and wait_for_selector bypass waitForTabReady while the tab reports loading", async () => {
  for (const action of [
    { commandId: "w-1", actionType: "web.dom.wait_for_text", parameters: { text: "Ready" }, tabId: TAB_ID },
    { commandId: "w-2", actionType: "web-automation.wait_for_text", parameters: { text: "Ready" }, tabId: TAB_ID },
    { commandId: "w-3", actionType: "web.dom.wait_for_selector", selector: "#ready", tabId: TAB_ID }
  ] satisfies BrowserActionCommand[]) {
    let timeline: Array<"wait" | "send"> = [];
    let sentCount = 0;
    await withStub(
      () => {
        const calls = installChromeStub([0], [], [], [], undefined, [{ challenge: null }], undefined, "loading");
        timeline = calls.timeline;
        sentCount = 0;
        return calls;
      },
      async () => {
        const calls = await runBrowserActionCommand({ action, attachTabForRecording: () => Promise.resolve() });
        assert.equal(calls.result.status, "succeeded", action.actionType);
        sentCount = calls.tabId === TAB_ID ? 1 : 0;
      }
    );
    assert.deepEqual(timeline, ["send"], `${action.actionType} must dispatch directly on a loading tab`);
    assert.equal(sentCount, 1);
  }
});

test("an unsettled capture_snapshot does not cache in keptLooks or mark snapshot readiness", async () => {
  const unsettledReply: BrowserActionResult = {
    commandId: "snap-u",
    actionType: "web.dom.capture_snapshot",
    status: "succeeded",
    message: "Snapshot captured while loading.",
    validation: { status: "passed", expected: "snapshot captured", actual: "loading snapshot captured" },
    view: { settled: false, nodes: [] },
    snapshot: {
      url: "https://en.wikipedia.org/wiki/Main_Page",
      evidence: {
        loading: {
          documentState: "loading",
          busy: true,
          busyRegions: [],
          indicators: [],
          pendingNavigation: false
        }
      }
    } as unknown as BrowserActionResult["snapshot"],
    startedAt: 1,
    finishedAt: 2
  };
  let calls!: ReturnType<typeof installChromeStub>;
  await withStub(
    () => {
      calls = installChromeStub([{ frameId: 0, documentId: "doc-unsettled" } as unknown as ListedFrame], [], [], [], undefined, [{ challenge: null }], unsettledReply, "complete");
      return calls;
    },
    async () => {
      const look1: BrowserActionCommand = { commandId: "snap-1", actionType: "web.dom.capture_snapshot", tabId: TAB_ID };
      const look2: BrowserActionCommand = { commandId: "snap-2", actionType: "web.dom.capture_snapshot", tabId: TAB_ID };
      const clickAfter: BrowserActionCommand = { commandId: "clk-1", actionType: "web.dom.click", selector: "#go", tabId: TAB_ID };
      await runBrowserActionCommand({ action: look1, attachTabForRecording: () => Promise.resolve() });
      await runBrowserActionCommand({ action: look2, attachTabForRecording: () => Promise.resolve() });
      await runBrowserActionCommand({ action: clickAfter, attachTabForRecording: () => Promise.resolve() });
    }
  );
  // All three commands had to wait for tab readiness and reach the page (neither look reused, nor snapshot readiness marked).
  assert.equal(calls.sent.length, 3);
  assert.deepEqual(calls.timeline, ["wait", "send", "wait", "send", "wait", "send"]);
});
